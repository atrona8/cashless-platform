// Règles pures et gardes des administrateurs du commerçant (MCH-08, mission AU, WP16, ADR-380). Une seule règle pour
// la liste (`can_resend_invitation`) et la relance (`sendInvitation`) ; une seule garde du dernier administrateur
// pour la liste (`can_remove`) et le retrait. Aucune règle de droit n'est recopiée : `can_disable` vient de `role-rules`.
import type { TxClient } from '../../db/tenant-tx';

export type InvitationBlock =
  | 'SELF'
  | 'HAS_OTHER_MANAGERS'
  | 'DISABLED'
  | 'FOREIGN_ISSUER'
  | 'NO_EMAIL';

/** Raison pour laquelle un lien d'invitation ne peut pas être renvoyé à cette personne ; `null` si c'est permis. */
export function invitationBlock(
  user: { id: string; status: string; issuer: string; email: string | null },
  dto: { can_disable?: boolean },
  ctx: { callerId: string; issuer: string },
): InvitationBlock | null {
  if (user.id === ctx.callerId) return 'SELF';
  if (dto.can_disable !== true) return 'HAS_OTHER_MANAGERS';
  if (user.status !== 'ACTIVE') return 'DISABLED';
  if (user.issuer !== ctx.issuer) return 'FOREIGN_ISSUER';
  if (user.email === null) return 'NO_EMAIL';
  return null;
}

/** Retirer est permis seulement s'il reste au moins un autre administrateur actif. */
export const canRemoveLastGuard = (othersActive: number): boolean => othersActive >= 1;

/** Verrou de transaction par commerçant : deux retraits simultanés se suivent (le décompte voit l'autre). */
export async function lockMerchantAdmins(client: TxClient, merchantId: string): Promise<void> {
  await client.query(
    `SELECT pg_advisory_xact_lock(hashtextextended('merchant-admins:' || $1::text, 0))`,
    [merchantId],
  );
}

/** Administrateurs actifs du commerçant (attribution non retirée, personne `ACTIVE`), hors l'attribution visée. */
export async function activeAdminsExcluding(
  client: TxClient,
  merchantId: string,
  assignmentId: string | null,
): Promise<number> {
  const { rows } = await client.query<{ n: string }>(
    `SELECT count(*) AS n
       FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
      WHERE ra.role = 'MERCHANT_ADMIN' AND ra.scope_type = 'MERCHANT' AND ra.scope_id = $1
        AND ra.revoked_at IS NULL AND u.status = 'ACTIVE'
        AND ($2::uuid IS NULL OR ra.id <> $2::uuid)`,
    [merchantId, assignmentId],
  );
  return Number(rows[0]!.n);
}
