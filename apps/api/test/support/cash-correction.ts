// Correction ou annulation d'une recharge en espèces fabriquée par les fonctions de la base
// (mission RE, lots WP05 et WP08), sous `cashless_app`, dans une seule transaction et dans l'ordre
// d'interfaces.md §3 : jeton consommé, begin, bonne recharge, annulation, rattachements, finish.
// Ce n'est pas l'opération d'API (WP04) : ni PIN, ni frais, ni message, ni audit.
import { randomBytes, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { TenantTx, type TxClient } from '../../src/db/tenant-tx';

export interface CashCorrectionInput {
  operatorId: string;
  deviceId: string;
  sessionId: string;
  mediaId: string;
  cashierId: string;
  /** `SUPERVISOR` de l'événement, autre que le caissier. */
  supervisorId: string;
  wrongTxId: string;
  /** Nul : annulation totale. */
  correctedAmount: number | null;
}

export interface CashCorrection {
  correctionId: string;
  reversalTxId: string;
  correctedTxId: string | null;
}

/** Écrit une écriture de la correction et la rattache à la session de caisse. */
async function post(
  client: TxClient,
  input: CashCorrectionInput,
  correctionId: string,
  kind: 'topup' | 'reversal',
): Promise<string> {
  // Lignes de la recharge erronée : au bon montant, ou opposées.
  const amount =
    kind === 'topup' ? 'sign(p.amount)::bigint * $4::bigint' : '-p.amount + 0 * $4::bigint';
  const { rows } = await client.query<{ id: string }>(
    `SELECT post_transaction(t.ledger_id, $2, $3, clock_timestamp(), 'ONLINE',
              (SELECT jsonb_agg(jsonb_build_object('account_id', p.account_id, 'amount', ${amount})
                                ORDER BY p.line_no)
                 FROM posting p WHERE p.transaction_id = t.id),
              t.event_id, $5::uuid, NULL, NULL, NULL, $6::uuid, $7::uuid,
              jsonb_build_object('correction_id', $8::text, 'wrong_tx_id', t.id::text)) AS id
       FROM journal_transaction t WHERE t.id = $1`,
    [
      input.wrongTxId,
      kind === 'topup' ? 'TOPUP_CASH' : 'REVERSAL',
      `cash-topup-correction:${correctionId}:${kind}`,
      input.correctedAmount ?? 0,
      kind === 'topup' ? null : input.wrongTxId,
      input.deviceId,
      input.mediaId,
      correctionId,
    ],
  );
  const id = rows[0]!.id;
  await client.query('SELECT attach_cash_tx($1, $2)', [input.sessionId, id]);
  return id;
}

export async function correctCashTopup(
  app: INestApplication,
  input: CashCorrectionInput,
): Promise<CashCorrection> {
  const jti = randomUUID();
  const actHash = randomBytes(32).toString('hex');
  return app.get(TenantTx).run(input.operatorId, async (client) => {
    await client.query(
      `SELECT approval_token_grant_create($1, $2, $3, NULL, 'correctDeskTopup', $4,
                                          clock_timestamp() + interval '4 minutes')`,
      [jti, input.supervisorId, input.deviceId, actHash],
    );
    await client.query(
      `INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_id,
                                       expires_at)
       VALUES ($1, $2, 'correctDeskTopup', $3, $4, clock_timestamp() + interval '4 minutes')`,
      [jti, input.operatorId, input.supervisorId, input.cashierId],
    );
    const { rows } = await client.query<{ id: string }>(
      `SELECT begin_cash_topup_correction($1, $2, 'AMOUNT_ERROR', $3, $4, $5, $6, $7, $8) AS id`,
      [
        input.wrongTxId,
        input.correctedAmount,
        input.sessionId,
        input.deviceId,
        input.mediaId,
        input.cashierId,
        jti,
        actHash,
      ],
    );
    const correctionId = rows[0]!.id;
    const correctedTxId =
      input.correctedAmount === null ? null : await post(client, input, correctionId, 'topup');
    const reversalTxId = await post(client, input, correctionId, 'reversal');
    await client.query('SELECT finish_cash_topup_correction($1, $2, $3)', [
      correctionId,
      reversalTxId,
      correctedTxId,
    ]);
    return { correctionId, reversalTxId, correctedTxId };
  });
}
