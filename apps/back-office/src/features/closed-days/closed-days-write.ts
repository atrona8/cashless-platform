// Écritures du calendrier des jours fermés : ajout (201) et retrait (204, relayé en DELETE).
import { bffPost } from '@/lib/api/bff-client';
import type { components } from '@cashless/contracts';

export type ClosedDay = components['schemas']['ClosedDay'];
export type ClosedDayCreate = components['schemas']['ClosedDayCreate'];
export type ClosedDayList = components['schemas']['ClosedDayList'];

export function addClosedDay(body: ClosedDayCreate, idempotencyKey: string): Promise<ClosedDay> {
  return bffPost<ClosedDay>('addClosedDay', {}, body, { idempotencyKey });
}

export function removeClosedDay(closedDayId: string, idempotencyKey: string): Promise<void> {
  return bffPost<void>('removeClosedDay', { closed_day_id: closedDayId }, undefined, {
    idempotencyKey,
  });
}
