'use client';
// Terminaux qui n'ont pas tout envoyé (`getEventDeviceSyncStatus`, audit UX-019) : à voir avant le règlement. L'écran
// affiche ce que l'API rend ; il ne juge pas.
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Banner } from '@/components/ui/banner';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CLOSING_MESSAGES, enumLabel } from './messages';

export function DeviceSync({ eventId }: { eventId: string }) {
  const t = useT(CLOSING_MESSAGES);
  const { can } = useStaff();
  const q = useQuery({
    queryKey: ['closing-device-sync', eventId],
    queryFn: () =>
      bffGet<Ok<'getEventDeviceSyncStatus'>>('getEventDeviceSyncStatus', { event_id: eventId }),
    enabled: can('getEventDeviceSyncStatus'),
  });
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  if (q.isPending && q.fetchStatus !== 'idle')
    return <p className="text-sm text-ink2">{t('sync.loading')}</p>;
  if (!q.data) return null;
  const late = q.data.devices.filter((d) => !d.caught_up);
  if (late.length === 0) return <p className="text-sm text-ink2">{t('sync.allSent')}</p>;
  return (
    <Banner tone="warn">
      <p className="font-semibold">{t('sync.pending', { count: late.length })}</p>
      <ul className="mt-1 list-disc pl-5">
        {late.map((d) => (
          <li key={d.device_id}>
            {d.serial}
            {d.reason ? ` : ${enumLabel(t, 'syncReason', d.reason)}` : ''}
          </li>
        ))}
      </ul>
      {q.data.sync_deadline ? (
        <p className="mt-1">
          {t('sync.deadline')} <DateTime iso={q.data.sync_deadline} />
        </p>
      ) : null}
    </Banner>
  );
}
