import type { OperationId } from '@/generated/operation-roles';
import { holdsActionRole } from './action-roles';
import type { ApprovalRequest } from './use-decision';

/**
 * Affichage seulement : demande en attente, non échue, d'une autre personne, et la personne a le
 * droit d'approuver ou de refuser. Mêmes conditions que le panneau de décision ; l'API juge seule.
 */
export function canDecide(
  request: Pick<ApprovalRequest, 'status' | 'expires_at' | 'requested_by'> & { action?: string },
  userId: string,
  can: (op: OperationId) => boolean,
  now: number,
  roles?: ReadonlySet<string>,
): boolean {
  const expired = new Date(request.expires_at).getTime() <= now;
  const decidable = request.status === 'PENDING' && !expired;
  const mine = request.requested_by === userId;
  // Rôle exigé par l'action (SPEC §3.2) : sans lui l'API répond 403, donc aucune décision n'est offerte.
  const roleOk =
    roles === undefined || request.action === undefined || holdsActionRole(roles, request.action);
  return (
    decidable && !mine && roleOk && (can('approveApprovalRequest') || can('rejectApprovalRequest'))
  );
}
