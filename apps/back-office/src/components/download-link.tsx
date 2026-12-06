import type { ReactNode } from 'react';
import { bffDownloadHref } from '@/lib/api/bff-client';
import type { BffOperationId } from '@/lib/api/types';

/** Lien GET direct vers le relais : le cookie suit, aucun jeton dans l'adresse. */
export function DownloadLink({
  op,
  params,
  children,
}: {
  op: BffOperationId;
  params: Record<string, string>;
  children: ReactNode;
}) {
  return (
    <a
      href={bffDownloadHref(op, params)}
      download
      className="inline-flex h-9 items-center rounded-r border border-line2 bg-surface px-4 text-sm font-medium text-ink hover:bg-sunk"
    >
      {children}
    </a>
  );
}
