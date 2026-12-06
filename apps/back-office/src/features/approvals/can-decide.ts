import type { OperationId } from '@/generated/operation-roles';
import type { ApprovalRequest } from './use-decision';

/**
 * Affichage seulement : demande en attente, non échue, d'une autre personne, et la personne a le
 * droit d'approuver ou de refuser. Mêmes conditions que le panneau de décision ; l'API juge seule.
 */
export function canDecide(
  request: Pick<ApprovalRequest, 'status' | 'expires_at' | 'requested_by'>,
  userId: string,
  can: (op: OperationId) => boolean,
  now: number,
): boolean {
  const expired = new Date(request.expires_at).getTime() <= now;
  const decidable = request.status === 'PENDING' && !expired;
  const mine = request.requested_by === userId;
  return decidable && !mine && (can('approveApprovalRequest') || can('rejectApprovalRequest'));
}
