'use client';
// Points de vente d'un commerçant, tous événements lisibles par la personne : le contrat n'a pas de liste directe,
// elle se compose de `listMerchantEvents` (responsable) ou `listEvents` (autres), puis `listParticipations` et
// `listPointsOfSale`. Lu à la demande seulement (dialogue, fiche, ligne à « certains »).
import { useQuery } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { BffOperationId, CursorPage } from '@/lib/api/types';
import { useStaff } from '@/lib/staff/staff-context';

export interface MerchantPos {
  pos_id: string;
  name: string;
  event_id: string;
  event_name: string;
}

interface EventRow {
  event_id: string;
  name: string;
}

async function fetchAll<T>(
  op: BffOperationId,
  params: Record<string, string | undefined>,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await bffGet<CursorPage<T>>(op, { ...params, cursor, limit: 100 });
    out.push(...page.data);
    cursor = page.has_more && page.next_cursor ? page.next_cursor : undefined;
  } while (cursor);
  return out;
}

export function useMerchantPos(merchantId: string, enabled: boolean) {
  const { profile, operatorId, can } = useStaff();
  const own =
    can('listMerchantEvents') &&
    profile.assignments.some((a) => a.scope_type === 'MERCHANT' && a.scope_id === merchantId);
  return useQuery<MerchantPos[]>({
    queryKey: ['merchantPos', operatorId, merchantId, own],
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const events = own
        ? await fetchAll<EventRow>('listMerchantEvents', { merchant_id: merchantId })
        : await fetchAll<EventRow>('listEvents', { operator_id: operatorId });
      const out: MerchantPos[] = [];
      for (const event of events) {
        const parts = await fetchAll<{ participation_id: string; merchant_id: string }>(
          'listParticipations',
          { operator_id: operatorId, event_id: event.event_id },
        );
        for (const part of parts.filter((p) => p.merchant_id === merchantId)) {
          const points = await fetchAll<{ pos_id: string; name: string }>('listPointsOfSale', {
            operator_id: operatorId,
            participation_id: part.participation_id,
          });
          out.push(
            ...points.map((p) => ({
              pos_id: p.pos_id,
              name: p.name,
              event_id: event.event_id,
              event_name: event.name,
            })),
          );
        }
      }
      return out;
    },
  });
}
