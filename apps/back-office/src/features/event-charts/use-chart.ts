'use client';
import { useQuery } from '@tanstack/react-query';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

export type ChartOperation =
  | 'getEventActivityChart'
  | 'getEventRankingsChart'
  | 'getEventTopupsChart'
  | 'getEventFieldChart';

export interface PeriodParams {
  period: 'TODAY' | 'EVENT' | 'DATES';
  from?: string;
  to?: string;
}

/** Lecture d'un graphe, seulement si le rôle a l'opération. L'ancien dessin reste pendant un changement de période. */
export function useChart<O extends ChartOperation>(
  op: O,
  eventId: string,
  params: PeriodParams & { granularity?: string; merchant_id?: string },
) {
  const { operatorId, can } = useStaff();
  return useQuery({
    queryKey: ['event-chart', op, operatorId, eventId, params],
    queryFn: () => bffGet<Ok<O>>(op, { event_id: eventId, ...params }),
    enabled: can(op),
    // Totaux lourds sur un gros événement : revenir sur la fiche ne les recalcule pas avant une minute.
    staleTime: 60_000,
    placeholderData: (previous) => previous,
    retry: false,
  });
}

/** 404 : lecture hors de la portée de la personne sur CET événement (organisateur ailleurs, commerçant ici). */
export const outOfScope = (error: unknown): boolean =>
  error instanceof ApiFailure && error.status === 404;
