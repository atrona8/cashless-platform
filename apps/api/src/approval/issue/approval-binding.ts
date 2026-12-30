// Liaison du jeton d'approbation à l'action, en base (mission E, ADR-362, OP-N335, interfaces.md §3, §4.3).
// Le jeton signé par Keycloak ne porte ni `act` ni `act_hash` : l'API les enregistre à l'émission dans
// `approval_token_grant` et les relit à l'usage (`approval_token_grant_check`).
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { TxClient } from '../../db/tenant-tx';

/**
 * Liste FERMÉE des opérations qui acceptent un jeton d'approbation sur terminal. En ajouter une demande un ADR
 * (OP-N335) : le test `approval-grant-bounds.spec.ts` compare cette liste à un instantané.
 */
export const APPROVAL_OPERATIONS = [
  'releaseMedia',
  'reversePayment',
  'unlockVendor',
  'unlockCashier',
  'createDeskTopup',
  // Mission RE : correction d'une recharge en espèces, jeton toujours exigé (ADR-475, SPEC §3.4).
  'correctDeskTopup',
] as const;
export type ApprovalOperation = (typeof APPROVAL_OPERATIONS)[number];

export function isApprovalOperation(value: unknown): value is ApprovalOperation {
  return typeof value === 'string' && (APPROVAL_OPERATIONS as readonly string[]).includes(value);
}

/** Refus unique : même code, même corps pour toute cause (NFR-001). */
export const approvalInvalid = (): ProblemException =>
  new ProblemException('APPROVAL_INVALID', { status: 403 });

/**
 * Relit la liaison APRÈS l'INSERT de `approval_token_use` : ligne présente, non expirée, `act` et `act_hash` égaux à
 * ceux de la requête reçue, même valideur, rôle `SUPERVISOR` encore actif. Tout écart : `CL091` → 403.
 * Un appelant terminal passe SON terminal : un jeton émis à un autre terminal est refusé. Rend le valideur inscrit dans la ligne (la seule source).
 */
export async function checkApprovalGrant(
  client: TxClient,
  jti: string,
  act: string,
  actHash: string,
  /** Terminal appelant ; `null` SEULEMENT pour un appelant personne (jamais pour un terminal : ADR-362). */
  deviceId: string | null,
): Promise<string> {
  try {
    const { rows } = await client.query<{ approver_id: string }>(
      'SELECT approval_token_grant_check($1, $2, $3, $4) AS approver_id',
      [jti, act, actHash, deviceId],
    );
    const approver = rows[0]?.approver_id;
    if (!approver) throw approvalInvalid();
    return approver;
  } catch (error) {
    if (isSqlError(error) && error.code === 'CL091') throw approvalInvalid();
    throw error;
  }
}

/** Valideur du royaume des terminaux : personne du compte miroir (`identify_staff_mirror`), jamais un compte `cashless`. */
export interface IdentifiedApprover {
  user_id: string;
  operator_id: string | null;
  status: 'ACTIVE' | 'DISABLED';
  assignments: Array<{ role: string; scope_type: string; scope_id: string | null }>;
}

export async function identifyStaffMirror(
  client: TxClient,
  issuer: string,
  subject: string,
): Promise<IdentifiedApprover | null> {
  const { rows } = await client.query<IdentifiedApprover>(
    'SELECT user_id, operator_id, status, assignments FROM identify_staff_mirror($1, $2)',
    [issuer, subject],
  );
  return rows[0] ?? null;
}
