'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { TwoSignatureStub, type StubState } from '@/components/ui/two-signature-stub';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { STATUS_TONES } from './approvals-screen';
import { DecisionPanel } from './decision-panel';
import { effectText } from './effects';
import { needsRecentAuth, ReauthRead } from './reauth-read';
import { PayloadSummary } from './payload-summary';
import { APPROVALS_MESSAGES, enumLabel } from './messages';
import { ObjectLabel } from '@/components/object-label';
import { TARGET_TYPES } from './target-types';

export function ApprovalDetail({ approvalRequestId }: { approvalRequestId: string }) {
  return (
    <RequireOperation op="getApprovalRequest">
      <Detail approvalRequestId={approvalRequestId} />
    </RequireOperation>
  );
}

/** Objet visé : son nom quand l'action le désigne par un type lisible, sinon 8 caractères (identifiant au survol). */
function TargetLabel({ action, id }: { action: string; id: string }) {
  const type = TARGET_TYPES[action];
  return type ? <ObjectLabel type={type} id={id} /> : <span title={id}>{id.slice(0, 8)}</span>;
}

/** État de la seconde moitié du talon, déduit du seul `status` ; échue, elle n'est plus « en attente ». */
function secondState(status: string, expired: boolean): StubState {
  if (status === 'PENDING') return expired ? 'expired' : 'waiting';
  if (status === 'APPROVED' || status === 'EXECUTED') return 'approved';
  if (status === 'REJECTED') return 'rejected';
  if (status === 'EXPIRED') return 'expired';
  return 'other';
}

function Detail({ approvalRequestId }: { approvalRequestId: string }) {
  const t = useT(APPROVALS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const myId = useStaff().profile.user_id;
  const q = useQuery({
    queryKey: ['getApprovalRequest', approvalRequestId],
    queryFn: () =>
      bffGet<Ok<'getApprovalRequest'>>('getApprovalRequest', {
        approval_request_id: approvalRequestId,
      }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  // ADR-430 : la demande d'un prestataire ne se lit, pour la plateforme, qu'avec une connexion récente.
  if (needsRecentAuth(q.error)) return <ReauthRead onDone={() => void q.refetch()} />;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const a = q.data;
  const none = t('none');
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  const expired = new Date(a.expires_at).getTime() <= Date.now();
  const state = secondState(a.status, expired);
  const who = (id: string) => (id === myId ? t('stub.you') : <ObjectLabel type="user" id={id} />);
  const stateLabel =
    state === 'waiting'
      ? t('stub.waiting', { date: formatDateTime(a.expires_at, undefined, locale) })
      : state === 'expired'
        ? enumLabel(t, 'status', 'EXPIRED')
        : enumLabel(t, 'status', a.status);
  return (
    <>
      <PageHeader
        title={enumLabel(t, 'action', a.action)}
        subtitle={a.target_id ? <TargetLabel action={a.action} id={a.target_id} /> : none}
        back={{ href: `/${locale}/approvals`, label: t('back') }}
        actions={
          <Badge tone={STATUS_TONES[a.status] ?? 'neutral'}>
            {enumLabel(t, 'status', a.status)}
          </Badge>
        }
      />
      <TwoSignatureStub
        label={t('stub.title')}
        requester={{
          title: t('stub.requester'),
          who: who(a.requested_by),
          at: a.requested_at,
          isYou: a.requested_by === myId,
        }}
        second={{
          title: t('stub.second'),
          who: a.decided_by ? who(a.decided_by) : none,
          at: a.decided_at ?? undefined,
          isYou: a.decided_by != null && a.decided_by === myId,
          state,
          stateLabel,
          note: a.decision_note ?? undefined,
        }}
      />
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>{t('context.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <section aria-labelledby="ctx-conditions">
            <h3 id="ctx-conditions" className="text-sm font-semibold">
              {t('context.conditions')}
            </h3>
            <div className="mt-1 text-sm">
              <KeyValueList
                items={[
                  {
                    label: t('context.target'),
                    value: a.target_id ? <TargetLabel action={a.action} id={a.target_id} /> : none,
                  },
                  {
                    label: t('col.author'),
                    value: <ObjectLabel type="user" id={a.requested_by} />,
                  },
                  { label: t('col.requestedAt'), value: when(a.requested_at) },
                  { label: t('col.expiresAt'), value: when(a.expires_at) },
                ]}
              />
              <div className="mt-2">
                <PayloadSummary
                  action={a.action}
                  payload={a.payload}
                  targetId={a.target_id}
                  deciding={a.status === 'PENDING'}
                />
              </div>
            </div>
          </section>
          <section aria-labelledby="ctx-effect" className="mt-4">
            <h3 id="ctx-effect" className="text-sm font-semibold">
              {t(a.status === 'PENDING' ? 'context.effect' : 'context.effectPast')}
            </h3>
            <p className="mt-1 text-sm text-ink2">{effectText(t, a.action)}</p>
          </section>
        </CardContent>
      </Card>
      <DecisionPanel request={a} />
      <Card>
        <CardHeader>
          <CardTitle>{t('detail.card')}</CardTitle>
        </CardHeader>
        <CardContent>
          <KeyValueList
            items={[
              {
                label: t('f.id'),
                value: <span className="break-all">{a.approval_request_id}</span>,
              },
              {
                label: t('col.status'),
                value: (
                  <Badge tone={STATUS_TONES[a.status] ?? 'neutral'}>
                    {enumLabel(t, 'status', a.status)}
                  </Badge>
                ),
              },
              { label: t('col.action'), value: enumLabel(t, 'action', a.action) },
              {
                label: t('f.target'),
                value: a.target_id ? <TargetLabel action={a.action} id={a.target_id} /> : none,
              },
              { label: t('col.author'), value: <ObjectLabel type="user" id={a.requested_by} /> },
              { label: t('col.requestedAt'), value: when(a.requested_at) },
              { label: t('col.expiresAt'), value: when(a.expires_at) },
              {
                label: t('f.decidedBy'),
                value: a.decided_by ? <ObjectLabel type="user" id={a.decided_by} /> : none,
              },
              { label: t('f.decidedAt'), value: when(a.decided_at) },
              { label: t('f.note'), value: a.decision_note ?? none },
              { label: t('f.executedTx'), value: a.executed_tx_id ?? none },
              { label: t('f.failureCode'), value: a.failure_code ?? none },
              { label: t('f.failureReason'), value: a.failure_reason ?? none },
            ]}
          />
          {a.result ? (
            <>
              <h3 className="mt-4 text-sm font-semibold">{t('f.result')}</h3>
              <div className="mt-1 text-sm">
                <PayloadSummary action={a.action} payload={a.result} targetId={a.target_id} />
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
