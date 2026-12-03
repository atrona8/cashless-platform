'use client';
import { useQuery } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

/** Événement (fuseau, devise) pour les écrans qui n'en reçoivent que l'identifiant. */
export function useEvent(eventId: string | undefined) {
  const { operatorId, can } = useStaff();
  return useQuery({
    queryKey: ['event', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'getEvent'>>('getEvent', { operator_id: operatorId, event_id: eventId }),
    enabled: Boolean(eventId) && operatorId !== '' && can('getEvent'),
    staleTime: 60_000,
  });
}
