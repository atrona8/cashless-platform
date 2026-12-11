'use client';
import { useBackToEvent } from '@/components/back-to-event';
import Link from 'next/link';
import { Inject, MARK } from '@/features/coherence/inject';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { EnrollmentDialog } from '@/features/enrollment/enrollment-dialog';
import { ENROLLMENT_MESSAGES } from '@/features/enrollment/messages';
import { useStaff } from '@/lib/staff/staff-context';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { SUPERVISION_MESSAGES } from '@/features/supervision/messages';
import { DEVICES_MESSAGES, enumLabel } from './messages';
import { NfcBadge } from './nfc-badge';
import { ObjectLabel } from '@/components/object-label';
import { Banner } from '@/components/ui/banner';
import {
  pickSupervisorEvent,
  useSupervisorEvents,
} from '@/features/supervision/use-supervisor-event';

type Device = components['schemas']['DeviceAdmin'];
const STATUSES = ['ACTIVE', 'SUSPENDED', 'REVOKED'] as const;
const TONES: Record<string, BadgeTone> = { ACTIVE: 'ok', SUSPENDED: 'warn', REVOKED: 'danger' };

export function DevicesScreen() {
  return (
    <RequireOperation op="listDevices">
      <DevicesList />
    </RequireOperation>
  );
}

function DevicesList() {
  const requested = useSearchParams()?.get('eventId') ?? undefined;
  const { can } = useStaff();
  const { events, current } = useSupervisorEvents();
  // Superviseur (aucun droit d'écriture sur les terminaux) : l'événement est celui de son espace `SUP` ;
  // un `eventId` d'adresse hors de ses espaces est ignoré. Les autres profils gardent l'adresse telle quelle.
  const supervisor = !can('suspendDevice');
  const eventId = supervisor ? pickSupervisorEvent(events, current, requested) : requested;
  if (supervisor && eventId === undefined) return <NoSupervisorEvent />;
  return <DevicesBody eventId={eventId} supervisor={supervisor} />;
}

function NoSupervisorEvent() {
  const t = useT(SUPERVISION_MESSAGES);
  return <Banner tone="info">{t('noEvent')}</Banner>;
}

function DevicesBody({
  eventId,
  supervisor,
}: {
  eventId: string | undefined;
  supervisor: boolean;
}) {
  const t = useT(DEVICES_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const te = useT(ENROLLMENT_MESSAGES);
  const { can } = useStaff();
  const [enrolling, setEnrolling] = useState(false);
  const [status, setStatus] = useState('');
  const list = useCursorList<Device>('listDevices', {
    event_id: eventId,
    status: status || undefined,
  });
  const none = t('none');
  // Un superviseur n'a que ses événements : le retour ne sert qu'aux autres profils, venus d'un événement.
  const back = useBackToEvent(supervisor ? undefined : eventId);
  return (
    <>
      <PageHeader
        title={supervisor ? t('title.event') : t('title')}
        back={back}
        subtitle={
          eventId ? (
            <Inject
              text={t('filter.event', { id: MARK })}
              node={<ObjectLabel type="event" id={eventId} />}
            />
          ) : undefined
        }
        actions={
          <div className="flex gap-2">
            {can('listDeviceEnrollmentCodes') ? (
              <Link
                className="inline-flex h-9 items-center rounded-r border border-line2 bg-surface px-4 text-sm text-ink hover:bg-sunk"
                href={`/${locale}/devices/enrollment-codes`}
              >
                {te('list.link')}
              </Link>
            ) : null}
            {can('createDeviceEnrollmentCode') ? (
              <Button onClick={() => setEnrolling(true)}>{te('open')}</Button>
            ) : null}
          </div>
        }
      />
      {enrolling ? (
        <EnrollmentDialog initialEventId={eventId} onClose={() => setEnrolling(false)} />
      ) : null}
      <p className="mb-4 text-xs text-ink3">{t('nfc.hint')}</p>
      <div className="mb-4 flex items-center gap-2">
        <Label htmlFor="device-status">{t('filter.status')}</Label>
        <select
          id="device-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
        >
          <option value="">{t('filter.all')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {enumLabel(t, 'status', s)}
            </option>
          ))}
        </select>
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Device>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(d) => d.device_id}
          columns={[
            {
              key: 'serial',
              header: t('col.serial'),
              cell: (d) => (
                <Link
                  className="font-semibold text-ink underline"
                  href={`/${locale}/devices/${d.device_id}`}
                >
                  {d.serial}
                  {d.station_name ? ` (${d.station_name})` : ''}
                </Link>
              ),
            },
            {
              key: 'model',
              header: t('col.model'),
              cell: (d) =>
                d.device_model ? `${d.device_model.manufacturer} ${d.device_model.model}` : none,
            },
            { key: 'nfc', header: t('col.nfc'), cell: (d) => <NfcBadge level={d.nfc_level} /> },
            {
              key: 'seen',
              header: t('col.lastSeen'),
              cell: (d) => (d.last_seen_at ? <DateTime iso={d.last_seen_at} /> : none),
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (d) => (
                <Badge tone={TONES[d.status] ?? 'neutral'}>
                  {enumLabel(t, 'status', d.status)}
                </Badge>
              ),
            },
            {
              key: 'event',
              header: t('col.event'),
              cell: (d) => (d.event_id ? <ObjectLabel type="event" id={d.event_id} /> : none),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
