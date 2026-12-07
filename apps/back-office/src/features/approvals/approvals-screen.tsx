'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Tabs } from '@/components/ui/tabs';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { canDecide } from './can-decide';
import { APPROVALS_MESSAGES, enumLabel } from './messages';
import { ObjectLabel } from '@/components/object-label';

type Approval = components['schemas']['ApprovalRequest'];
export const APPROVAL_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'EXPIRED',
  'EXECUTED',
  'FAILED',
] as const;
export const STATUS_TONES: Record<string, BadgeTone> = {
  PENDING: 'info',
  APPROVED: 'ok',
  EXECUTED: 'ok',
  REJECTED: 'neutral',
  EXPIRED: 'neutral',
  FAILED: 'danger',
};

export function ApprovalsScreen() {
  return (
    <RequireOperation op="listApprovalRequests">
      <ApprovalsList />
    </RequireOperation>
  );
}

/** Heures restantes (arrondies au-dessus) avant l'échéance ; négatif si dépassée. */
function hoursLeft(expiresAt: string, now: number): number {
  return Math.ceil((new Date(expiresAt).getTime() - now) / 3_600_000);
}

function ApprovalsList() {
  const t = useT(APPROVALS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const staff = useStaff();
  const myId = staff.profile.user_id;
  const action = useSearchParams()?.get('action') ?? undefined;
  const [status, setStatus] = useState<string>('PENDING');
  const list = useCursorList<Approval>('listApprovalRequests', {
    status: status || undefined,
    action,
  });
  const now = Date.now();
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-4">
        <Tabs
          label={t('tabs.label')}
          current={status}
          onSelect={setStatus}
          items={[
            { key: '', label: t('filter.all') },
            ...APPROVAL_STATUSES.map((s) => ({ key: s, label: enumLabel(t, 'status', s) })),
          ]}
        />
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Approval>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(a) => a.approval_request_id}
          columns={[
            {
              key: 'action',
              header: t('col.action'),
              cell: (a) => (
                <Link
                  className="font-semibold text-ink underline"
                  href={`/${locale}/approvals/${a.approval_request_id}`}
                >
                  {enumLabel(t, 'action', a.action)}
                </Link>
              ),
            },
            {
              key: 'author',
              header: t('col.author'),
              cell: (a) => (
                <>
                  <ObjectLabel type="user" id={a.requested_by} />
                  {a.requested_by === myId ? (
                    <span className="ml-2 text-xs text-ink3">{t('badge.mine')}</span>
                  ) : null}
                </>
              ),
            },
            {
              key: 'requested',
              header: t('col.requestedAt'),
              cell: (a) => <DateTime iso={a.requested_at} />,
            },
            {
              key: 'expires',
              header: t('col.expiresAt'),
              cell: (a) => {
                const h = hoursLeft(a.expires_at, now);
                return (
                  <>
                    <DateTime iso={a.expires_at} />
                    {a.status === 'PENDING' ? (
                      <span className="ml-2 text-xs text-ink3">
                        {h > 0 ? t('expiresIn', { h }) : t('expired')}
                      </span>
                    ) : null}
                  </>
                );
              },
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (a) =>
                canDecide(a, myId, staff.can, now) ? (
                  <Badge tone="gold">{t('badge.toValidate')}</Badge>
                ) : (
                  <Badge tone={STATUS_TONES[a.status] ?? 'neutral'}>
                    {enumLabel(t, 'status', a.status)}
                  </Badge>
                ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
