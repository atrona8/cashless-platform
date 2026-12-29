'use client';
// Décision d'une demande à deux personnes : approuver (note facultative) ou refuser (note de 5 à 2000
// caractères). Les écritures passent par `WriteDialog`/`useWrite` ; ce module ne fait que construire l'appel
// et ranger le résultat. L'API reste seule juge (auteur, rôle, échéance).
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useT } from '@/lib/i18n';
import { APPROVALS_MESSAGES } from './messages';

export type ApprovalRequest = components['schemas']['ApprovalRequest'];
export const NOTE_MIN = 5;
export const NOTE_MAX = 2000;
export const NOTE_POINTER = '/note';

/** `stale` : la demande n'est plus décidable (409 APPROVAL_INVALID) ; on recharge et on affiche son état. */
export type DecisionOutcome = { kind: 'decided'; request: ApprovalRequest } | { kind: 'stale' };

/** Le contrat ne déclare que 409 ; un 410 éventuel est traité de la même façon. */
function isStale(err: unknown): boolean {
  return (
    err instanceof ApiFailure &&
    (err.status === 409 || err.status === 410) &&
    err.code === 'APPROVAL_INVALID'
  );
}

export function useDecision(approvalRequestId: string) {
  const t = useT(APPROVALS_MESSAGES);
  const qc = useQueryClient();

  const approve = useCallback(
    async (key: string, note: string): Promise<DecisionOutcome> => {
      try {
        const request = await bffPost<ApprovalRequest>(
          'approveApprovalRequest',
          { approval_request_id: approvalRequestId },
          note ? { note } : {},
          { idempotencyKey: key },
        );
        return { kind: 'decided', request };
      } catch (err) {
        if (isStale(err)) return { kind: 'stale' };
        throw err;
      }
    },
    [approvalRequestId],
  );

  const reject = useCallback(
    async (key: string, note: string): Promise<DecisionOutcome> => {
      if (note.length < NOTE_MIN || note.length > NOTE_MAX) {
        // Contrôle local : aucun appel, erreur affichée sous le champ (même forme qu'un refus de l'API).
        throw new ApiFailure({
          status: 400,
          code: 'VALIDATION_FAILED',
          fieldErrors: [{ pointer: NOTE_POINTER, message: t('decision.noteTooShort') }],
        });
      }
      try {
        const request = await bffPost<ApprovalRequest>(
          'rejectApprovalRequest',
          { approval_request_id: approvalRequestId },
          { note },
          { idempotencyKey: key },
        );
        return { kind: 'decided', request };
      } catch (err) {
        if (isStale(err)) return { kind: 'stale' };
        throw err;
      }
    },
    [approvalRequestId, t],
  );

  /** Réponse de l'API posée telle quelle sur la fiche ; la liste est relue ; `stale` : la fiche est relue. */
  const settle = useCallback(
    (outcome: DecisionOutcome): void => {
      if (outcome.kind === 'decided') {
        qc.setQueryData(['getApprovalRequest', approvalRequestId], outcome.request);
      } else {
        void qc.invalidateQueries({ queryKey: ['getApprovalRequest', approvalRequestId] });
      }
      void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
      // Une résolution validée change l'anomalie : au retour arrière, la fiche est relue.
      void qc.invalidateQueries({ queryKey: ['anomalyDetail'] });
      void qc.invalidateQueries({ queryKey: ['listAnomalies'] });
    },
    [qc, approvalRequestId],
  );

  return { approve, reject, settle };
}
