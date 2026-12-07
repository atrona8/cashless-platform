'use client';
// ORG-05 : politique hors ligne de l'événement, puis d'un terminal de l'événement. Réservé à l'organisateur.
import { useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { OrganizerOnly } from '@/components/organizer-only';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { Label } from '@/components/ui/label';
import { Money } from '@/components/money';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { LevelPanel, useLevel } from './level-panel';
import { OFFLINE_POLICY_MESSAGES } from './messages';

type Device = components['schemas']['DeviceAdmin'];

export function OfflinePolicyScreen({ eventId }: { eventId: string }) {
  return (
    <OrganizerOnly>
      <RequireOperation op="getEventOfflinePolicy">
        <Screen eventId={eventId} />
      </RequireOperation>
    </OrganizerOnly>
  );
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(OFFLINE_POLICY_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const event = useLevel('event', eventId);
  const risk = event.data?.risk;
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
      />
      <div className="grid gap-6">
        <LevelPanel kind="event" id={eventId} canWrite={can('setEventOfflinePolicy')} />
        {risk ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('risk.title')}</CardTitle>
            </CardHeader>
            <CardContent>
              <KeyValueList
                items={[
                  {
                    label: t('risk.max'),
                    value: <Money minor={risk.max_total_risk} currency={risk.currency} />,
                  },
                  { label: t('risk.devices'), value: risk.offline_devices },
                ]}
              />
            </CardContent>
          </Card>
        ) : null}
        {can('listDevices') && can('getDeviceOfflinePolicy') ? (
          <DeviceSection
            eventId={eventId}
            currency={risk?.currency}
            canWrite={can('setDeviceOfflinePolicy')}
          />
        ) : null}
      </div>
    </>
  );
}

function DeviceSection({
  eventId,
  currency,
  canWrite,
}: {
  eventId: string;
  currency: string | undefined;
  canWrite: boolean;
}) {
  const t = useT(OFFLINE_POLICY_MESSAGES);
  const tc = useCommonT();
  const [deviceId, setDeviceId] = useState('');
  const list = useCursorList<Device>('listDevices', { event_id: eventId });
  // Garde locale : seuls les terminaux rattachés à CET événement sont proposés (l'API filtre aussi).
  const devices = list.items.filter((d) => d.event_id === eventId);
  return (
    <section aria-labelledby="device-policy-title" className="grid gap-4">
      <h2 id="device-policy-title" className="text-lg font-semibold">
        {t('device.title')}
      </h2>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && devices.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : null}
      {!list.loading && !list.error && devices.length === 0 ? (
        <p className="text-sm text-ink2">{t('device.none')}</p>
      ) : null}
      {devices.length > 0 ? (
        <div className="max-w-md">
          <Label htmlFor="offline-device">{t('device.select')}</Label>
          <select
            id="offline-device"
            className="h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm"
            value={deviceId}
            onChange={(e) => setDeviceId(e.target.value)}
          >
            <option value="">{t('device.choose')}</option>
            {devices.map((d) => (
              <option key={d.device_id} value={d.device_id}>
                {d.station_name || d.serial} · {d.device_id.slice(0, 8)}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {deviceId ? (
        <>
          <p className="text-sm">
            <ObjectLabel type="device" id={deviceId} />
          </p>
          <LevelPanel
            key={deviceId}
            kind="device"
            id={deviceId}
            currency={currency}
            canWrite={canWrite}
          />
        </>
      ) : null}
    </section>
  );
}
