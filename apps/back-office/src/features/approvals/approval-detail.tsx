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
import { APPROVALS_MESSAGES, enumLabel } from './messages';
import { ObjectLabel } from '@/components/object-label';
import type { ObjectType } from '@/lib/names/types';

export function ApprovalDetail({ approvalRequestId }: { approvalRequestId: string }) {
  return (
    <RequireOperation op="getApprovalRequest">
      <Detail approvalRequestId={approvalRequestId} />
    </RequireOperation>
  );
}

/** Identifiants connus d'une charge ou d'une cible : rendus par leur nom (lecture permise), sinon en bref. */
const PAYLOAD_TYPES: Record<string, ObjectType> = {
  event_id: 'event',
  organizer_id: 'organizer',
  operator_id: 'operator',
  merchant_id: 'merchant',
  device_id: 'device',
};
const TARGET_TYPES: Record<string, ObjectType> = {
  EVENT_GO_LIVE: 'event',
  EVENT_SETTINGS_CHANGE: 'event',
  EVENT_OPERATOR_SETTINGS_CHANGE: 'event',
  EVENT_PSP_SELECTION: 'event',
  FEE_RULE_CHANGE: 'event',
  PARTICIPATION_CHANGE: 'event',
  WAIVE_SEQ_GAP: 'device',
};

/** Objet visé : son nom quand l'action le désigne par un type lisible, sinon 8 caractères (identifiant au survol). */
function TargetLabel({ action, id }: { action: string; id: string }) {
  const type = TARGET_TYPES[action];
  return type ? <ObjectLabel type={type} id={id} /> : <span title={id}>{id.slice(0, 8)}</span>;
}

/** Contenu libre de l'API : rendu en texte (JSON), jamais interprété comme du HTML. */
function KeyValues({ value }: { value: Record<string, unknown> | null | undefined }) {
  const entries = Object.entries(value ?? {});
  if (entries.length === 0) return <span>—</span>;
  return (
    <ul className="space-y-1">
      {entries.map(([k, v]) => (
        <li key={k} className="flex flex-wrap gap-2">
          <span className="font-semibold">{k}</span>
          {typeof v === 'string' && PAYLOAD_TYPES[k] ? (
            <ObjectLabel type={PAYLOAD_TYPES[k]} id={v} />
          ) : (
            <code className="break-all rounded-r bg-sunk px-1 text-xs">
              {typeof v === 'string' ? v : JSON.stringify(v, null, 1)}
            </code>
          )}
        </li>
      ))}
    </ul>
  );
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
                <KeyValues value={a.payload} />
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
                <KeyValues value={a.result} />
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
