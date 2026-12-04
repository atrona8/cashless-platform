'use client';
// Enveloppe des quatre écritures sur un bracelet. Le dialogue (`WriteDialog`) porte `useWrite` : clé
// d'idempotence unique par ouverture. `recoverMedia` n'a aucun corps ; les autres envoient `{ reason }` seul.
import { useQueryClient } from '@tanstack/react-query';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

export type MediaActionOp =
  | 'blacklistMedia'
  | 'reportMediaLost'
  | 'recoverMedia'
  | 'requestMediaReinstatement';

export function useMediaAction(mediaId: string) {
  const { operatorId } = useStaff();
  const qc = useQueryClient();

  /** Recharge la fiche et la liste : l'état affiché est celui que l'API rend. */
  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: ['getMediaAdmin', mediaId] });
    void qc.invalidateQueries({ queryKey: ['listMedia'] });
  };

  const run =
    (op: MediaActionOp) =>
    async (idempotencyKey: string, reason: string): Promise<unknown> => {
      const params = { operator_id: operatorId, media_id: mediaId };
      try {
        if (op === 'recoverMedia') {
          return await bffPost<Ok<'recoverMedia'>>(op, params, undefined, { idempotencyKey });
        }
        return await bffPost<unknown>(op, params, { reason }, { idempotencyKey });
      } catch (err) {
        // Statut non permis : la fiche affichée est périmée, on la recharge (l'erreur reste affichée).
        if (err instanceof ApiFailure && err.status === 409) refresh();
        throw err;
      }
    };

  return { run, refresh };
}
