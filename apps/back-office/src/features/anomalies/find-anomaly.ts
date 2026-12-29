import { bffGet } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import type { Anomaly } from './kinds';

/** `listAnomalies` n'a pas de filtre par identifiant ni d'opération unitaire : recherche bornée. */
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

export async function findAnomaly(anomalyId: string, eventId?: string): Promise<Anomaly | null> {
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = await bffGet<CursorPage<Anomaly>>('listAnomalies', {
      event_id: eventId,
      limit: PAGE_SIZE,
      cursor,
    });
    const hit = page.data.find((a) => a.anomaly_id === anomalyId);
    if (hit) return hit;
    if (!page.has_more || !page.next_cursor) return null;
    cursor = page.next_cursor;
  }
  return null;
}
