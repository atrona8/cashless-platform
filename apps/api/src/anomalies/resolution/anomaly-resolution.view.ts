// `Anomaly.resolvable` et `Anomaly.resolution` (mission AL, lot WP08 ; contrat, A2). Lectures seules,
// sous la RLS du prestataire ; la portée de la personne est déjà appliquée aux anomalies reçues.
import type { TxClient } from '../../db/tenant-tx';
import { isSqlError } from '../../errors/sqlstate-map';
import { readResolutionPlan } from '../../offline/anomalies/anomaly-resolution';
import type { AnomalyDto } from '../anomalies.dto';
import { RESOLUTION_ACTIONS } from './anomaly-resolution-action';
import { debitsOf, type ResolutionDebit } from './anomaly-resolution-debits';

export interface AnomalyResolutionDto {
  approval_request_id: string;
  amount: number;
  debits: ResolutionDebit[];
  requested_by: string;
  approved_by: string | null;
  transaction_id: string | null;
}

/** Refus « cette anomalie ne se résout pas » de la base ; toute autre erreur remonte. */
const NOT_RESOLVABLE = new Set(['CL001', 'CL003', 'CL066', 'CL068']);

/** La base admet-elle le calcul ? Plafond compris : la demande, elle, rend son motif. */
async function admits(client: TxClient, anomalyId: string): Promise<boolean> {
  await client.query('SAVEPOINT anomaly_resolvable');
  try {
    await readResolutionPlan(client, anomalyId);
    await client.query('RELEASE SAVEPOINT anomaly_resolvable');
    return true;
  } catch (error) {
    if (!isSqlError(error) || !NOT_RESOLVABLE.has(error.code)) throw error;
    await client.query('ROLLBACK TO SAVEPOINT anomaly_resolvable');
    return false;
  }
}

/** Écriture produite, sinon demande en cours (non échue). */
async function resolutionsOf(
  client: TxClient,
  operatorId: string,
  ids: string[],
): Promise<Map<string, AnomalyResolutionDto>> {
  const found = new Map<string, AnomalyResolutionDto>();
  const pending = await client.query<{
    id: string;
    target_id: string;
    requested_by: string;
    payload: { amount: number; debits: ResolutionDebit[] };
  }>(
    `SELECT id, target_id, requested_by, payload FROM approval_request
      WHERE operator_id = $1 AND target_id = ANY($2::uuid[]) AND action = ANY($3::text[])
        AND status = 'PENDING' AND expires_at >= clock_timestamp()`,
    [operatorId, ids, [...new Set(Object.values(RESOLUTION_ACTIONS))]],
  );
  for (const row of pending.rows)
    found.set(row.target_id, {
      approval_request_id: row.id,
      amount: row.payload.amount,
      debits: row.payload.debits,
      requested_by: row.requested_by,
      approved_by: null,
      transaction_id: null,
    });
  const written = await client.query<{
    anomaly_id: string;
    approval_request_id: string;
    form: 'SHORTFALL' | 'LATE_SALE' | 'INDEMNITY';
    debited_party: 'OPERATOR' | 'ORGANIZER' | 'MERCHANT';
    amount: string;
    wallet_debit: string;
    created_by: string;
    approved_by: string;
    transaction_id: string | null;
  }>(
    `SELECT anomaly_id, approval_request_id, form, debited_party, amount::text, wallet_debit::text,
            created_by, approved_by, transaction_id
       FROM anomaly_resolution WHERE anomaly_id = ANY($1::uuid[])`,
    [ids],
  );
  for (const row of written.rows)
    found.set(row.anomaly_id, {
      approval_request_id: row.approval_request_id,
      amount: Number(row.amount),
      debits: debitsOf(row.form, row.debited_party, BigInt(row.amount), BigInt(row.wallet_debit)),
      requested_by: row.created_by,
      approved_by: row.approved_by,
      transaction_id: row.transaction_id,
    });
  return found;
}

export async function withResolution(
  client: TxClient,
  operatorId: string,
  anomalies: AnomalyDto[],
): Promise<AnomalyDto[]> {
  if (anomalies.length === 0) return anomalies;
  const resolutions = await resolutionsOf(
    client,
    operatorId,
    anomalies.map((a) => a.anomaly_id),
  );
  const out: AnomalyDto[] = [];
  for (const anomaly of anomalies) {
    const resolvable =
      anomaly.status === 'OPEN' &&
      Object.hasOwn(RESOLUTION_ACTIONS, anomaly.kind) &&
      (await admits(client, anomaly.anomaly_id));
    const resolution = resolutions.get(anomaly.anomaly_id);
    out.push({ ...anomaly, resolvable, ...(resolution ? { resolution } : {}) });
  }
  return out;
}
