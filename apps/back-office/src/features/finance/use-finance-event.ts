'use client';
import { useQuery } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

export type FinanceEvent = Ok<'getEvent'>;

/** L'événement porte `ledger_id`, `organizer_id`, la devise et le fuseau utilisés par tous les onglets. */
export function useFinanceEvent(eventId: string) {
  const { operatorId } = useStaff();
  return useQuery({
    queryKey: ['getEvent', operatorId, eventId],
    queryFn: () => bffGet<FinanceEvent>('getEvent', { operator_id: operatorId, event_id: eventId }),
  });
}
