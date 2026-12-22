'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { bffGet } from '@/lib/api/bff-client';
import type { BffOperationId, CursorPage } from '@/lib/api/types';

export interface CursorList<T> {
  items: T[];
  /** Nombre de pages lues (borne des lectures complètes). */
  pageCount: number;
  hasMore: boolean;
  loadMore: () => void;
  loading: boolean;
  error: unknown;
  reload: () => void;
}

/** Pagination par curseur : `next_cursor` rendu tel quel ; un changement de `params` repart de zéro. */
export function useCursorList<T>(
  op: BffOperationId,
  params: Record<string, string | number | undefined>,
  { limit = 50 }: { limit?: number } = {},
): CursorList<T> {
  const q = useInfiniteQuery({
    queryKey: [op, params, limit],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => bffGet<CursorPage<T>>(op, { ...params, cursor: pageParam, limit }),
    getNextPageParam: (last) => (last.has_more && last.next_cursor ? last.next_cursor : undefined),
  });
  return {
    items: q.data?.pages.flatMap((p) => p.data) ?? [],
    pageCount: q.data?.pages.length ?? 0,
    hasMore: q.hasNextPage,
    loadMore: () => {
      if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
    },
    loading: q.isPending || q.isFetchingNextPage,
    error: q.error,
    reload: () => void q.refetch(),
  };
}
