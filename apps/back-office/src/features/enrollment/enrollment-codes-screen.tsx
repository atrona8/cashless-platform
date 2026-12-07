'use client';
// ORG-09 : codes d'enrôlement en cours. Résumés sans code (le code n'est jamais renvoyé par la liste).
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Button } from '@/components/ui/button';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EnrollmentDialog } from './enrollment-dialog';
import { ENROLLMENT_MESSAGES } from './messages';

type Summary = components['schemas']['DeviceEnrollmentCodeSummary'];

export function EnrollmentCodesScreen() {
  return (
    <RequireOperation op="listDeviceEnrollmentCodes">
      <CodesList />
    </RequireOperation>
  );
}

function CodesList() {
  const t = useT(ENROLLMENT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const eventId = useSearchParams()?.get('eventId') ?? undefined;
  const [open, setOpen] = useState(false);
  const list = useCursorList<Summary>('listDeviceEnrollmentCodes', { event_id: eventId });
  const none = t('none');
  const label = (prefix: string, value: string | null): string => {
    if (!value) return none;
    const text = t(`${prefix}.${value}`);
    return text === `${prefix}.${value}` ? value : text;
  };
  return (
    <>
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        back={{ href: `/${locale}/devices`, label: t('list.back') }}
        actions={
          can('createDeviceEnrollmentCode') ? (
            <Button onClick={() => setOpen(true)}>{t('open')}</Button>
          ) : undefined
        }
      />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Summary>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(c) => c.enrollment_code_id}
          columns={[
            { key: 'station', header: t('col.station'), cell: (c) => c.station_name ?? none },
            {
              key: 'event',
              header: t('col.event'),
              cell: (c) => (c.event_id ? <ObjectLabel type="event" id={c.event_id} /> : none),
            },
            {
              key: 'pos',
              header: t('col.pos'),
              cell: (c) => (c.pos_id ? <span title={c.pos_id}>{c.pos_id.slice(0, 8)}</span> : none),
            },
            { key: 'mode', header: t('col.mode'), cell: (c) => label('mode', c.app_mode) },
            { key: 'kind', header: t('col.kind'), cell: (c) => label('kind', c.kind) },
            {
              key: 'phone',
              header: t('col.phone'),
              cell: (c) => (c.personal_phone ? t('yes') : t('no')),
            },
            {
              key: 'created',
              header: t('col.createdAt'),
              cell: (c) => <DateTime iso={c.created_at} />,
            },
            {
              key: 'expires',
              header: t('col.expiresAt'),
              cell: (c) => <DateTime iso={c.expires_at} />,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {open ? <EnrollmentDialog initialEventId={eventId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
