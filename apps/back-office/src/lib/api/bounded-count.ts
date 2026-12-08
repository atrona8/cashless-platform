'use client';
// Comptage borné d'une liste paginée par curseur, sans opération de comptage au contrat (NFR-001).
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { BffOperationId, CursorPage } from '@/lib/api/types';
import type { TFunction } from '@/lib/i18n';

export const PAGE = 50;
/** Plafond : 10 pages de 50, soit 500 éléments. */
export const MAX_PAGES = 10;

type Params = Record<string, string | number | undefined>;

export interface BoundedCount {
  count: number;
  capped: boolean;
}

export interface BoundedItems<T> {
  items: T[];
  capped: boolean;
}

/** Lectures séquentielles (le curseur l'impose), au plus `MAX_PAGES` ; une erreur de page fait tout échouer. */
export async function boundedItems<T>(
  op: BffOperationId,
  params: Params,
): Promise<BoundedItems<T>> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const res = await bffGet<CursorPage<T>>(op, { ...params, limit: PAGE, cursor });
    items.push(...res.data);
    const more = Boolean(res.has_more && res.next_cursor);
    if (!more) return { items, capped: false };
    if (page === MAX_PAGES) return { items, capped: true };
    cursor = res.next_cursor ?? undefined;
  }
  return { items, capped: false };
}

export async function boundedCount(op: BffOperationId, params: Params): Promise<BoundedCount> {
  const { items, capped } = await boundedItems<unknown>(op, params);
  return { count: items.length, capped };
}

interface HookOptions {
  enabled?: boolean;
}

export function useBoundedCount(
  op: BffOperationId,
  params: Params,
  { enabled = true }: HookOptions = {},
): UseQueryResult<BoundedCount> {
  return useQuery({
    queryKey: ['bounded', op, params, 'count'],
    queryFn: () => boundedCount(op, params),
    staleTime: 30_000,
    enabled,
  });
}

export function useBoundedItems<T>(
  op: BffOperationId,
  params: Params,
  { enabled = true }: HookOptions = {},
): UseQueryResult<BoundedItems<T>> {
  return useQuery({
    queryKey: ['bounded', op, params, 'items'],
    queryFn: () => boundedItems<T>(op, params),
    staleTime: 30_000,
    enabled,
  });
}

/** « 500 ou plus » quand le plafond est atteint, le nombre seul sinon. */
export function formatBounded({ count, capped }: BoundedCount, t: TFunction): string {
  return capped ? t('bounded.atLeast', { count }) : String(count);
}
