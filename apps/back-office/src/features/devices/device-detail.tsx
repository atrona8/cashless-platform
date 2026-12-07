'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { DEVICES_MESSAGES, enumLabel } from './messages';
import { DeviceActions } from './device-actions';
import { NfcBadge } from './nfc-badge';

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
  const q = useQuery({
    queryKey: ['getDevice', deviceId],
    queryFn: () => bffGet<Ok<'getDevice'>>('getDevice', { device_id: deviceId }),
  });
  if (q.isPending) return <p className="text-sm text-slate-600">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  const yn = (b: boolean) => (b ? t('yes') : t('no'));
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  return (
    <>
      <PageHeader title={`${t('detail.title')} ${d.serial}`} />
      <DeviceActions deviceId={deviceId} status={d.status} />
      <Card>
        <CardContent className="pt-6">
          <dl className="grid gap-3 sm:grid-cols-2">
            <F label={t('col.status')}>
              <Badge tone={TONES[d.status] ?? 'neutral'}>{enumLabel(t, 'status', d.status)}</Badge>
            </F>
            <F label={t('f.statusReason')}>{d.status_reason ?? none}</F>
            <F label={t('f.kind')}>{d.kind}</F>
            <F label={t('f.mode')}>{d.app_mode}</F>
            <F label={t('f.model')}>
              {d.device_model ? `${d.device_model.manufacturer} ${d.device_model.model}` : none}
            </F>
            <F label={t('col.nfc')}>
              <NfcBadge level={d.nfc_level} />
            </F>
            <F label={t('f.nfcEnabled')}>{yn(d.nfc_enabled)}</F>
            <F label={t('f.os')}>{d.os}</F>
            <F label={t('f.personalPhone')}>{yn(d.personal_phone)}</F>
            <F label={t('f.providedBy')}>{d.provided_by ?? none}</F>
            <F label={t('f.event')}>{d.event_id ?? none}</F>
            <F label={t('f.pos')}>{d.pos_id ?? none}</F>
            <F label={t('f.station')}>{d.station_name ?? none}</F>
            <F label={t('f.appVersion')}>{d.app_version ?? none}</F>
            <F label={t('f.attestation')}>{d.attestation_kind ?? none}</F>
            <F label={t('f.enrolledAt')}>{when(d.enrolled_at)}</F>
            <F label={t('f.lastSeenAt')}>{when(d.last_seen_at)}</F>
            <F label={t('f.certNotAfter')}>{when(d.cert_not_after)}</F>
          </dl>
          <p className="mt-4 text-xs text-slate-500">{t('nfc.hint')}</p>
          <h3 className="mt-4 text-sm font-medium">{t('history')}</h3>
          {d.status_history.length === 0 ? (
            <p className="text-sm text-slate-600">{t('h.empty')}</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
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

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
