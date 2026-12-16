'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ApiFailure } from '@/lib/api/bff-client';
import { Banner } from '@/components/ui/banner';
import { useStaff } from '@/lib/staff/staff-context';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { DEVICES_MESSAGES, enumLabel } from './messages';
import { DeviceActions } from './device-actions';
import { SupervisorActions } from './supervisor-actions';
import { NfcBadge } from './nfc-badge';
import { JournalImport } from './journal-import';
import { ObjectLabel } from '@/components/object-label';

const TONES: Record<string, BadgeTone> = { ACTIVE: 'ok', SUSPENDED: 'warn', REVOKED: 'danger' };

export function DeviceDetail({ deviceId }: { deviceId: string }) {
  return (
    <RequireOperation op="getDevice">
      <Detail deviceId={deviceId} />
    </RequireOperation>
  );
}

function Detail({ deviceId }: { deviceId: string }) {
  const t = useT(DEVICES_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const supervisor = !can('suspendDevice');
  const q = useQuery({
    queryKey: ['getDevice', deviceId],
    queryFn: () => bffGet<Ok<'getDevice'>>('getDevice', { device_id: deviceId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (supervisor && q.error instanceof ApiFailure && q.error.status === 404) {
    return <Banner tone="info">{t('detail.notInEvent')}</Banner>;
  }
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  const yn = (b: boolean) => (b ? t('yes') : t('no'));
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  return (
    <>
      <PageHeader
        title={`${t('detail.title')} ${d.serial}`}
        back={{
          href: `/${locale}/devices${supervisor && d.event_id ? `?eventId=${d.event_id}` : ''}`,
          label: t('detail.back'),
        }}
        actions={
          <Badge tone={TONES[d.status] ?? 'neutral'}>{enumLabel(t, 'status', d.status)}</Badge>
        }
      />
      <DeviceActions deviceId={deviceId} status={d.status} />
      <SupervisorActions deviceId={deviceId} status={d.status} />
      {d.status === 'REVOKED' ? <JournalImport deviceId={deviceId} /> : null}
      <Card className="mt-4">
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('f.statusReason'), value: d.status_reason ?? none },
              { label: t('f.kind'), value: d.kind },
              { label: t('f.mode'), value: d.app_mode },
              {
                label: t('f.model'),
                value: d.device_model
                  ? `${d.device_model.manufacturer} ${d.device_model.model}`
                  : none,
              },
              { label: t('col.nfc'), value: <NfcBadge level={d.nfc_level} /> },
              { label: t('f.nfcEnabled'), value: yn(d.nfc_enabled) },
              { label: t('f.os'), value: d.os },
              { label: t('f.personalPhone'), value: yn(d.personal_phone) },
              { label: t('f.providedBy'), value: d.provided_by ?? none },
              {
                label: t('f.event'),
                value: d.event_id ? <ObjectLabel type="event" id={d.event_id} /> : none,
              },
              { label: t('f.pos'), value: d.pos_id ?? none },
              { label: t('f.station'), value: d.station_name ?? none },
              { label: t('f.appVersion'), value: d.app_version ?? none },
              { label: t('f.attestation'), value: d.attestation_kind ?? none },
              { label: t('f.enrolledAt'), value: when(d.enrolled_at) },
              { label: t('f.lastSeenAt'), value: when(d.last_seen_at) },
              { label: t('f.certNotAfter'), value: when(d.cert_not_after) },
            ]}
          />
          <p className="mt-4 text-xs text-ink3">{t('nfc.hint')}</p>
          <h3 className="mt-4 text-sm font-semibold text-ink">{t('history')}</h3>
          {d.status_history.length === 0 ? (
            <p className="text-sm text-ink2">{t('h.empty')}</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm text-ink">
              {d.status_history.map((h, i) => (
                <li key={i}>
                  {h.from_status ? enumLabel(t, 'status', h.from_status) : none} →{' '}
                  {enumLabel(t, 'status', h.to_status)} · {when(h.at)}
                  {h.reason ? ` · ${h.reason}` : ''}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
