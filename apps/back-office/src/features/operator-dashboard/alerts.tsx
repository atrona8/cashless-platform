'use client';
// Alertes du tableau de bord (OPE-01). Le contrat ne donne que `kind`, `count` et `event_id` : le nom et l'état de
// l'événement et le motif du blocage sont lus par les opérations existantes du rôle (`getEvent`, `listPayouts`).
// Sans ces lectures (en cours ou refusées), l'alerte reste affichée avec son lien, sans donnée supposée.
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { components } from '@cashless/contracts';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { eventsMessages } from '@/features/events/messages';
import { bffGet } from '@/lib/api/bff-client';
import type { CursorPage, Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OPERATOR_DASHBOARD_MESSAGES } from './messages';

type Alert = Ok<'getOperatorDashboard'>['alerts'][number];
type Payout = components['schemas']['Payout'];

/** Motifs de blocage distincts affichés ; au-delà, l'alerte renvoie vers la liste des versements. */
const MAX_REASONS = 3;

export function Alerts({ alerts }: { alerts: Alert[] }) {
  const t = useT(OPERATOR_DASHBOARD_MESSAGES);
  return (
    <section aria-label={t('alerts.title')} className="flex flex-col gap-2">
      {alerts.map((a) => (
        <AlertBanner key={`${a.kind}-${a.event_id ?? ''}`} alert={a} />
      ))}
    </section>
  );
}

function hrefOf(a: Alert, locale: string): string | null {
  switch (a.kind) {
    case 'APP_TOPUP_TO_REFUND':
      return `/${locale}/app-ledger`;
    case 'ENROLLMENT_FAILURES':
      return `/${locale}/devices`;
    case 'PAYOUT_BLOCKED':
      return a.event_id ? `/${locale}/finance/${a.event_id}?tab=payouts` : null;
    default:
      return a.event_id ? `/${locale}/events/${a.event_id}` : null;
  }
}

function AlertBanner({ alert: a }: { alert: Alert }) {
  const t = useT(OPERATOR_DASHBOARD_MESSAGES);
  const tc = useCommonT();
  const te = useT(eventsMessages);
  const locale = useLocale();
  const { operatorId, can } = useStaff();
  const eventId = a.event_id;
  const named = a.kind === 'CLOSING_LATE' || a.kind === 'PAYOUT_BLOCKED';
  const event = useQuery({
    queryKey: ['getEvent', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'getEvent'>>('getEvent', { operator_id: operatorId, event_id: eventId! }),
    enabled: named && !!eventId && can('getEvent'),
  });
  const ledgerId = event.data?.ledger_id;
  const blocked = useQuery({
    queryKey: ['listPayouts', ledgerId, 'BLOCKED'],
    queryFn: () =>
      bffGet<CursorPage<Payout>>('listPayouts', { ledger_id: ledgerId!, status: 'BLOCKED' }),
    enabled: a.kind === 'PAYOUT_BLOCKED' && !!ledgerId && can('listPayouts'),
  });

  const ev = event.data;
  const href = hrefOf(a, locale);
  const text =
    named && ev
      ? t(`alert.${a.kind}.named`, {
          count: a.count,
          name: ev.name,
          status: te(`status.${ev.status}`),
        })
      : t(`alert.${a.kind}`, { count: a.count });
  // `ends_at` est la fin prévue de l'événement, pas la date d'entrée dans l'étape en retard.
  const endsAt = a.kind === 'CLOSING_LATE' ? ev?.ends_at : null;
  const reasons = [...new Set((blocked.data?.data ?? []).flatMap((p) => p.blocked_reason || []))];
  const moreReasons = blocked.data?.has_more || reasons.length > MAX_REASONS;
  const failed = event.isError || blocked.isError;
  return (
    <Banner tone="warn">
      <div className="flex flex-col gap-1">
        <p>
          {text}{' '}
          {href ? (
            <Link href={href} className="underline">
              {t(`alert.${a.kind}.link`)}
            </Link>
          ) : null}
        </p>
        {endsAt ? (
          <p>
            {t(Date.parse(endsAt) > Date.now() ? 'alert.endsAt.planned' : 'alert.endsAt.ended', {
              date: formatDateTime(endsAt, ev?.timezone, locale),
            })}
          </p>
        ) : null}
        {reasons.slice(0, MAX_REASONS).map((reason) => (
          <p key={reason}>{t('alert.PAYOUT_BLOCKED.reason', { reason })}</p>
        ))}
        {moreReasons && href ? (
          <p>
            {t('alert.PAYOUT_BLOCKED.more')}{' '}
            <Link href={href} className="underline">
              {t('alert.PAYOUT_BLOCKED.more.link')}
            </Link>
          </p>
        ) : null}
        {failed ? (
          <p className="flex flex-wrap items-center gap-2">
            {t('alert.details.unavailable')}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void (event.isError ? event : blocked).refetch()}
            >
              {tc('actions.retry')}
            </Button>
          </p>
        ) : null}
      </div>
    </Banner>
  );
}
