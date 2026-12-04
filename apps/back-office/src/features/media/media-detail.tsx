'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Uv } from '@/components/uv';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { canCall } from '@/lib/roles';
import { useStaff } from '@/lib/staff/staff-context';
import { MediaActions } from './media-actions';
import { MEDIA_MESSAGES, enumLabel } from './messages';
import { statusTone } from './status';

export function MediaDetail({ mediaId }: { mediaId: string }) {
  return (
    <RequireOperation op="getMediaAdmin">
      <Detail mediaId={mediaId} />
    </RequireOperation>
  );
}

function Detail({ mediaId }: { mediaId: string }) {
  const t = useT(MEDIA_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { operatorId, roles } = useStaff();
  const q = useQuery({
    queryKey: ['getMediaAdmin', mediaId],
    queryFn: () =>
      bffGet<Ok<'getMediaAdmin'>>('getMediaAdmin', { operator_id: operatorId, media_id: mediaId }),
    enabled: operatorId !== '',
  });
  if (operatorId === '') return <p className="text-sm text-slate-600">{t('noOperator')}</p>;
  if (q.isPending) return <p className="text-sm text-slate-600">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const m = q.data;
  const none = t('none');
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  const history = [...m.status_history].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <PageHeader title={`${t('detail.title')} ${m.media_id.slice(0, 8)}`} />
      <Card>
        <CardContent className="pt-6">
          <dl className="grid gap-3 sm:grid-cols-2">
            <F label={t('f.status')}>
              <Badge tone={statusTone(m.status)}>{enumLabel(t, 'status', m.status)}</Badge>
            </F>
            <F label={t('f.kind')}>{enumLabel(t, 'kind', m.kind)}</F>
            <F label={t('f.keyIndex')}>{m.key_index}</F>
            <F label={t('f.personalizedAt')}>{when(m.personalized_at)}</F>
            <F label={t('f.batch')}>
              {m.batch_id
                ? `${m.batch_id}${m.batch_kind ? ` (${enumLabel(t, 'batchKind', m.batch_kind)})` : ''}`
                : none}
            </F>
            <F label={t('f.event')}>{m.event_id ?? none}</F>
            <F label={t('f.deposit')}>{enumLabel(t, 'deposit', m.deposit_status)}</F>
            <F label={t('f.depositHeld')}>
              <Uv minor={m.deposit_held} />
            </F>
            <F label={t('f.claimCode')}>
              {m.claim_code_used_at
                ? t('claim.used', { date: m.claim_code_used_at.slice(0, 10) })
                : m.has_claim_code
                  ? t('claim.present')
                  : t('claim.none')}
            </F>
          </dl>
          <h3 className="mt-4 text-sm font-medium">{t('wallets')}</h3>
          {m.wallets.length === 0 ? (
            <p className="text-sm text-slate-600">{t('wallets.empty')}</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {m.wallets.map((w) => (
                <li key={w.wallet_id}>
                  {w.wallet_id.slice(0, 8)} · {t('wallet.spendable')} <Uv minor={w.spendable} />
                  {w.attached_to_account ? ` · ${t('wallet.attached')}` : ''}
                  {canCall(roles, 'getWalletOverview') ? (
                    <>
                      {' · '}
                      <Link
                        className="text-blue-700 underline"
                        href={`/${locale}/search?tab=wallet&walletId=${w.wallet_id}`}
                      >
                        {t('wallet.link')}
                      </Link>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-4 text-sm font-medium">{t('history')}</h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-600">{t('history.empty')}</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {history.map((h, i) => (
                <li key={i}>
                  {h.from_status ? enumLabel(t, 'status', h.from_status) : none} →{' '}
                  {enumLabel(t, 'status', h.to_status)} · {when(h.at)}
                  {h.reason ? ` · ${h.reason}` : ''}
                  {h.actor_id ? ` · ${t('h.by', { actor: h.actor_id.slice(0, 8) })}` : ''}
                  {h.approved_by
                    ? ` · ${t('h.approvedBy', { actor: h.approved_by.slice(0, 8) })}`
                    : ''}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <MediaActions mediaId={mediaId} />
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
