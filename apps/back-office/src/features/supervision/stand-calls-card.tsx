'use client';
// SUP-01 : appels des stands en tête du poste. Appels en attente (le plus ancien d'abord, temps d'attente qui
// avance), puis appels pris en charge ; lecture toutes les 5 s, suspendue quand l'onglet est caché.
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { SUPERVISION_MESSAGES } from './messages';

export type StandCall = components['schemas']['StandCall'];

export const CALLS_REFRESH_MS = 5000;
const TICK_MS = 15000;
const OPEN_LINK =
  'inline-flex min-h-[44px] items-center rounded-r border border-line2 bg-surface px-4 text-[15px] text-ink hover:bg-sunk';

/** OPEN avant TAKEN ; le plus ancien en tête ; les appels clos ne figurent pas sur le poste. */
export function sortActiveCalls(calls: readonly StandCall[]): StandCall[] {
  const rank = (c: StandCall): number => (c.status === 'OPEN' ? 0 : 1);
  return calls
    .filter((c) => c.status !== 'CLOSED')
    .sort((a, b) => rank(a) - rank(b) || Date.parse(a.created_at) - Date.parse(b.created_at));
}

export function StandCallsCard({ eventId }: { eventId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['listEventStandCalls', eventId],
    queryFn: () =>
      bffGet<CursorPage<StandCall>>('listEventStandCalls', { event_id: eventId, limit: 50 }),
    refetchInterval: CALLS_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  const calls = sortActiveCalls(q.data?.data ?? []);
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('calls.title')}</CardTitle>
        <p className="text-[15px] text-ink2">{t('calls.live')}</p>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data ? (
          calls.length === 0 ? (
            <p className="text-[15px] text-ink2">{t('calls.empty')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {calls.map((c) => (
                <CallRow key={c.call_id} call={c} now={now} />
              ))}
            </ul>
          )
        ) : (
          <p className="text-[15px] text-ink2">{tc('loading')}</p>
        )}
        {q.data?.has_more ? <p className="mt-3 text-[15px] text-ink2">{t('calls.more')}</p> : null}
      </CardContent>
    </Card>
  );
}

function CallRow({ call, now }: { call: StandCall; now: number }) {
  const t = useT(SUPERVISION_MESSAGES);
  const locale = useLocale();
  const open = call.status === 'OPEN';
  const minutes = Math.max(0, Math.floor((now - Date.parse(call.created_at)) / 60000));
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="text-[15px] text-ink">
        <div className="font-semibold">
          {call.pos_name} · {t(`call.reason.${call.reason}`)}
        </div>
        <div className="text-ink2">
          <Badge tone={open ? 'danger' : 'info'} className="mr-2 text-[15px]">
            {t(`call.status.${call.status}`)}
          </Badge>
          {open
            ? minutes < 1
              ? t('calls.waitingNow')
              : t('calls.waiting', { min: minutes })
            : call.taken_by_name
              ? t('calls.takenBy', { name: call.taken_by_name })
              : null}
        </div>
      </div>
      <Link className={OPEN_LINK} href={`/${locale}/supervision/calls/${call.call_id}`}>
        {t('calls.open')}
      </Link>
    </li>
  );
}
