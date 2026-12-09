'use client';
// Liste des identifications. Les données de la pièce (type, pays, 4 derniers caractères, expiration) ne sont
// gardées que dans l'état du composant : jamais dans le cache des requêtes, l'adresse, la console ni un stockage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';

export type KycRow = Ok<'listKycVerifications'>['data'][number];

export interface KycList {
  items: KycRow[];
  hasMore: boolean;
  loading: boolean;
  error: unknown;
  loadMore: () => void;
  reload: () => void;
}

export interface KycListParams {
  event_id?: string;
  status?: string;
}

/** `params` nul : aucun appel (par exemple `event_id` obligatoire pas encore choisi). */
export function useKycList(params: KycListParams | null): KycList {
  const [items, setItems] = useState<KycRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [nonce, setNonce] = useState(0);
  const seq = useRef(0);
  const key = params ? JSON.stringify(params) : '';

  const fetchPage = useCallback(
    (after: string | null, append: boolean): void => {
      if (!key) return;
      const mine = ++seq.current;
      setLoading(true);
      setError(null);
      bffGet<Ok<'listKycVerifications'>>('listKycVerifications', {
        ...(JSON.parse(key) as KycListParams),
        cursor: after ?? undefined,
        limit: 50,
      })
        .then((page) => {
          if (mine !== seq.current) return;
          setItems((prev) => (append ? [...prev, ...page.data] : page.data));
          setCursor(page.next_cursor ?? null);
          setHasMore(Boolean(page.has_more && page.next_cursor));
          setLoading(false);
        })
        .catch((e: unknown) => {
          if (mine !== seq.current) return;
          setError(e);
          setLoading(false);
        });
    },
    [key],
  );

  useEffect(() => {
    setItems([]);
    setCursor(null);
    setHasMore(false);
    if (!key) {
      seq.current++;
      setLoading(false);
      setError(null);
      return;
    }
    fetchPage(null, false);
    return () => {
      seq.current++;
    };
  }, [key, nonce, fetchPage]);

  return {
    items,
    hasMore,
    loading,
    error,
    loadMore: () => {
      if (hasMore && !loading && cursor) fetchPage(cursor, true);
    },
    reload: () => setNonce((n) => n + 1),
  };
}
