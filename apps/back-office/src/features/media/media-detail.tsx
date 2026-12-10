'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { Uv } from '@/components/uv';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { canCall } from '@/lib/roles';
import { useStaff } from '@/lib/staff/staff-context';
import { ObjectLabel } from '@/components/object-label';
import { Inject, MARK } from '@/features/coherence/inject';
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
  if (operatorId === '') return <p className="text-sm text-ink2">{t('noOperator')}</p>;
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const m = q.data;
  const none = t('none');
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  const history = [...m.status_history].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <PageHeader
        title={`${t('detail.title')} ${m.media_id.slice(0, 8)}`}
        back={{ href: `/${locale}/media`, label: t('detail.back') }}
        actions={<Badge tone={statusTone(m.status)}>{enumLabel(t, 'status', m.status)}</Badge>}
      />
      <Card>
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('f.kind'), value: enumLabel(t, 'kind', m.kind) },
              { label: t('f.keyIndex'), value: m.key_index },
              { label: t('f.personalizedAt'), value: when(m.personalized_at) },
              {
                label: t('f.batch'),
                value: m.batch_id ? (
                  <>
                    <ObjectLabel type="media_batch" id={m.batch_id} />
                    {m.batch_kind ? ` (${enumLabel(t, 'batchKind', m.batch_kind)})` : ''}
                  </>
                ) : (
                  none
                ),
              },
              {
                label: t('f.event'),
                value: m.event_id ? <ObjectLabel type="event" id={m.event_id} /> : none,
              },
              { label: t('f.deposit'), value: enumLabel(t, 'deposit', m.deposit_status) },
              { label: t('f.depositHeld'), value: <Uv minor={m.deposit_held} /> },
              {
                label: t('f.claimCode'),
                value: m.claim_code_used_at
                  ? t('claim.used', { date: m.claim_code_used_at.slice(0, 10) })
                  : m.has_claim_code
                    ? t('claim.present')
                    : t('claim.none'),
              },
            ]}
          />
          <h3 className="mt-4 text-sm font-semibold text-ink">{t('wallets')}</h3>
          {m.wallets.length === 0 ? (
            <p className="text-sm text-ink2">{t('wallets.empty')}</p>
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
                        className="font-semibold text-ink underline"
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
          <h3 className="mt-4 text-sm font-semibold text-ink">{t('history')}</h3>
          {history.length === 0 ? (
            <p className="text-sm text-ink2">{t('history.empty')}</p>
          ) : (
            <ul className="mt-1 space-y-1 text-sm">
              {history.map((h, i) => (
                <li key={i}>
                  {h.from_status ? enumLabel(t, 'status', h.from_status) : none} →{' '}
                  {enumLabel(t, 'status', h.to_status)} · {when(h.at)}
                  {h.reason ? ` · ${h.reason}` : ''}
                  {h.actor_id ? (
                    <>
                      {' · '}
                      <Inject
                        text={t('h.by', { actor: MARK })}
                        node={<ObjectLabel type="user" id={h.actor_id} />}
                      />
                    </>
                  ) : null}
                  {h.approved_by ? (
                    <>
                      {' · '}
                      <Inject
                        text={t('h.approvedBy', { actor: MARK })}
                        node={<ObjectLabel type="user" id={h.approved_by} />}
                      />
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <MediaActions mediaId={mediaId} status={m.status} />
    </>
  );
}
