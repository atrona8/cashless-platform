'use client';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

/** Étapes de clôture, dans l'ordre et avec l'état que rend l'API (jamais recalculés ici). */
export function useClosingSteps(eventId: string) {
  const { operatorId, can } = useStaff();
  return useQuery({
    queryKey: ['closing-steps', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'listEventClosingSteps'>>('listEventClosingSteps', {
        operator_id: operatorId,
        event_id: eventId,
      }),
    enabled: operatorId !== '' && can('listEventClosingSteps'),
  });
}

/** Conditions du passage au statut suivant (celles que l'API vérifie). */
export function useStatusConditions(eventId: string) {
  const { operatorId, can } = useStaff();
  return useQuery({
    queryKey: ['closing-conditions', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'getEventStatusConditions'>>('getEventStatusConditions', {
        operator_id: operatorId,
        event_id: eventId,
      }),
    enabled: operatorId !== '' && can('getEventStatusConditions'),
  });
}

/** Relit la piste, les conditions et l'événement après une écriture. */
export function useReloadClosing(): () => void {
  const qc = useQueryClient();
  return () => reloadClosing(qc);
}

export function reloadClosing(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: ['closing-steps'] });
  void qc.invalidateQueries({ queryKey: ['closing-conditions'] });
  void qc.invalidateQueries({ queryKey: ['event'] });
}

/** `202` : la demande à deux personnes est créée, rien n'est appliqué (reconnue à sa forme). */
export function approvalIdOf(data: unknown): string | undefined {
  if (data === null || typeof data !== 'object') return undefined;
  const o = data as { approval_request_id?: unknown; status?: unknown; step?: unknown };
  return typeof o.approval_request_id === 'string' && o.step === undefined
    ? o.approval_request_id
    : undefined;
}
