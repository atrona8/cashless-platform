'use client';
// ORG-15 : tuile du compte d'attente d'un événement, sur l'écran des anomalies. Le solde et « à zéro » sont rendus tels
// que l'API les donne (`balance`, `is_zero`) ; rien n'est recalculé.
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { SUSPENSE_MESSAGES } from './messages';
import { useAccountLabel } from '@/features/accounts/account-label';

type Balance = Ok<'getEventSuspenseBalance'>;

export function SuspenseTile({ eventId }: { eventId: string }) {
  const { can } = useStaff();
  if (!can('getEventSuspenseBalance')) return null;
  return <Body eventId={eventId} />;
}

function Body({ eventId }: { eventId: string }) {
  const t = useT(SUSPENSE_MESSAGES);
  const accountLabel = useAccountLabel();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getEventSuspenseBalance', eventId],
    queryFn: () => bffGet<Balance>('getEventSuspenseBalance', { event_id: eventId }),
  });
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const b = q.data;
  return (
    <div
      className="mb-4 rounded-r2 border border-line bg-surface p-3 sm:max-w-md"
      data-testid="suspense-tile"
    >
      <div className="text-xs text-ink3">{t('title')}</div>
      <div className="mt-1 flex items-center gap-3">
        <span className="text-xl font-semibold text-ink" data-testid="suspense-balance">
          {b ? <Money minor={b.balance} currency={b.currency} /> : '—'}
        </span>
        {b ? (
          <Badge tone={b.is_zero ? 'ok' : 'warn'}>{b.is_zero ? t('zero') : t('nonzero')}</Badge>
        ) : null}
      </div>
      {b ? (
        <div className="mt-1 text-xs text-ink3">
          {t('hint', {
            account: accountLabel(b.account_code),
            date: formatDateTime(b.as_of, undefined, locale),
          })}
        </div>
      ) : null}
    </div>
  );
}
