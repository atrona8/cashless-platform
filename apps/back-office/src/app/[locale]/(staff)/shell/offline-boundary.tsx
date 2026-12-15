'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { OfflineContext } from '@/components/ui/offline-context';
import { useCommonT, useLocale } from '@/lib/i18n';

/** Bandeau « Connexion perdue » et actions inactives (UX-011, décision Q6, guide des maquettes §5.7). */
export function OfflineBoundary({ children }: { children: ReactNode }) {
  const t = useCommonT();
  const locale = useLocale();
  const client = useQueryClient();
  /** `null` : en ligne. Sinon, heure de la dernière donnée reçue. */
  const [since, setSince] = useState<number | null>(null);

  useEffect(() => {
    const lost = () => {
      const times = client
        .getQueryCache()
        .getAll()
        .map((q) => q.state.dataUpdatedAt)
        .filter((v) => v > 0);
      setSince(times.length ? Math.max(...times) : Date.now());
    };
    const back = () => setSince(null);
    if (navigator.onLine === false) lost();
    window.addEventListener('offline', lost);
    window.addEventListener('online', back);
    return () => {
      window.removeEventListener('offline', lost);
      window.removeEventListener('online', back);
    };
  }, [client]);

  const time =
    since === null
      ? ''
      : new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(since);

  return (
    <OfflineContext.Provider value={since !== null}>
      {since === null ? null : (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 border-b border-red/30 bg-redbg px-7 py-2 text-sm text-red"
        >
          <span>{t('offline.banner', { time })}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (navigator.onLine !== false) {
                setSince(null);
                void client.refetchQueries({ type: 'active' });
              }
            }}
          >
            {t('actions.retry')}
          </Button>
        </div>
      )}
      {children}
    </OfflineContext.Provider>
  );
}
