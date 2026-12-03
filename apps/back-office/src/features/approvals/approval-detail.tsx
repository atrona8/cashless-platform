'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { STATUS_TONES } from './approvals-screen';
import { APPROVALS_MESSAGES, enumLabel } from './messages';

export function ApprovalDetail({ approvalRequestId }: { approvalRequestId: string }) {
  return (
    <RequireOperation op="getApprovalRequest">
      <Detail approvalRequestId={approvalRequestId} />
    </RequireOperation>
  );
}

/** Contenu libre de l'API : rendu en texte (JSON), jamais interprété comme du HTML. */
function KeyValues({ value }: { value: Record<string, unknown> | null | undefined }) {
  const entries = Object.entries(value ?? {});
  if (entries.length === 0) return <span>—</span>;
  return (
    <ul className="space-y-1">
      {entries.map(([k, v]) => (
        <li key={k} className="flex flex-wrap gap-2">
          <span className="font-medium">{k}</span>
          <code className="break-all rounded bg-slate-100 px-1 text-xs">
            {typeof v === 'string' ? v : JSON.stringify(v, null, 1)}
          </code>
        </li>
      ))}
    </ul>
  );
}

function Detail({ approvalRequestId }: { approvalRequestId: string }) {
  const t = useT(APPROVALS_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getApprovalRequest', approvalRequestId],
    queryFn: () =>
      bffGet<Ok<'getApprovalRequest'>>('getApprovalRequest', {
        approval_request_id: approvalRequestId,
      }),
  });
  if (q.isPending) return <p className="text-sm text-slate-600">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const a = q.data;
  const none = t('none');
  const when = (iso: string | null | undefined) => (iso ? <DateTime iso={iso} /> : none);
  return (
    <>
      <PageHeader title={`${t('detail.title')} : ${enumLabel(t, 'action', a.action)}`} />
      <Banner tone="info" className="mb-4">
        {t('readOnly')}
      </Banner>
      <Card>
        <CardContent className="pt-6">
          <dl className="grid gap-3 sm:grid-cols-2">
            <F label={t('f.id')}>{a.approval_request_id}</F>
            <F label={t('col.status')}>
              <Badge tone={STATUS_TONES[a.status] ?? 'neutral'}>
                {enumLabel(t, 'status', a.status)}
              </Badge>
            </F>
            <F label={t('col.action')}>{enumLabel(t, 'action', a.action)}</F>
            <F label={t('f.target')}>{a.target_id ?? none}</F>
            <F label={t('col.author')}>{a.requested_by}</F>
            <F label={t('col.requestedAt')}>{when(a.requested_at)}</F>
            <F label={t('col.expiresAt')}>{when(a.expires_at)}</F>
            <F label={t('f.decidedBy')}>{a.decided_by ?? none}</F>
            <F label={t('f.decidedAt')}>{when(a.decided_at)}</F>
            <F label={t('f.note')}>{a.decision_note ?? none}</F>
            <F label={t('f.executedTx')}>{a.executed_tx_id ?? none}</F>
            <F label={t('f.failureCode')}>{a.failure_code ?? none}</F>
            <F label={t('f.failureReason')}>{a.failure_reason ?? none}</F>
          </dl>
          <h3 className="mt-4 text-sm font-medium">{t('f.payload')}</h3>
          <div className="mt-1 text-sm">
            <KeyValues value={a.payload} />
          </div>
          {a.result ? (
            <>
              <h3 className="mt-4 text-sm font-medium">{t('f.result')}</h3>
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

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="break-all text-sm">{children}</dd>
    </div>
  );
}
