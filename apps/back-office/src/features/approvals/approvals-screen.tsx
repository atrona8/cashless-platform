'use client';
import { useObjectNames } from '@/lib/names/use-object-name';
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
import { Combobox } from '@/components/ui/combobox';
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
export const APPROVAL_ACTIONS: readonly Approval['action'][] = [
  'ADJUSTMENT',
  'ANOMALY_RESOLUTION',
  'WAIVE_SEQ_GAP',
  'FORCE_CENTRAL_AUTHORITY',
  'REINSTATE_MEDIA',
  'PAYOUT',
  'DEVICE_JOURNAL_IMPORT',
  'KYC_REVOCATION',
  'PSP_CONFIGURATION',
  'EVENT_PSP_SELECTION',
  'WALLET_UNBLOCK',
  'CASH_DEPOSIT',
  'EVENT_GO_LIVE',
  'EVENT_SETTINGS_CHANGE',
  'EVENT_OPERATOR_SETTINGS_CHANGE',
  'PARTICIPATION_CHANGE',
  'FEE_RULE_CHANGE',
  'CONTRACT_VERSION',
  'PLATFORM_CONTRACT_VERSION',
  'JURISDICTION_LIMITS_CHANGE',
  'TAG_KEY_CREATE',
  'TAG_DEK_ROTATE',
  'TAG_KEY_RETIRE',
  'SALE_REVERSAL',
  'DESK_DEBT_WRITEOFF',
  'PSP_SETTLEMENT',
  'OTHER_PAYMENT_LOSS',
  'OTHER_PAYMENT_GROUP_LOSS',
  'OTHER_PAYMENT_LOSS_CANCELLATION',
];
type View = 'toValidate' | 'mine' | 'decided';
const VIEWS: readonly View[] = ['toValidate', 'mine', 'decided'];

/** Le contrat ne filtre ni par demandeur ni par événement : ces filtres portent sur les pages chargées. */
function onEvent(a: Approval, eventId: string): boolean {
  if (!eventId) return true;
  const inPayload = (a.payload as Record<string, unknown> | undefined)?.event_id;
  return a.target_id === eventId || inPayload === eventId;
}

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
  const urlAction = useSearchParams()?.get('action') ?? '';
  const [view, setView] = useState<View>('toValidate');
  const [action, setAction] = useState<string>(urlAction);
  const [eventId, setEventId] = useState('');
  const list = useCursorList<Approval>('listApprovalRequests', {
    status: view === 'toValidate' ? 'PENDING' : undefined,
    action: action || undefined,
  });
  const all = { value: '', label: t('filter.all') };
  const actionOptions = [
    all,
    ...APPROVAL_ACTIONS.map((x) => ({ value: x, label: enumLabel(t, 'action', x) })),
  ];
  // Le contrat ne filtre pas par événement : les choix sont les événements des demandes déjà chargées.
  const eventIds = Array.from(
    new Set(
      list.items.flatMap((a) => {
        const inPayload = (a.payload as Record<string, unknown> | undefined)?.event_id;
        return [a.target_id, typeof inPayload === 'string' ? inPayload : null].filter(
          (x): x is string => Boolean(x),
        );
      }),
    ),
  );
  // UX-027 : le filtre nomme les événements ; une cible qui n'en est pas un garde ses huit caractères.
  const eventNames = useObjectNames(eventIds.map((id) => ({ type: 'event' as const, id })));
  const eventOptions = [
    all,
    ...eventIds.map((id, i) => ({ value: id, label: eventNames[i] ?? id.slice(0, 8) })),
  ];
  const now = Date.now();
  const rows = list.items.filter((a) => {
    if (!onEvent(a, eventId.trim())) return false;
    if (view === 'toValidate') return canDecide(a, myId, staff.can, now, staff.roles);
    if (view === 'mine') return a.requested_by === myId;
    return a.status !== 'PENDING';
  });
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-4">
        <Tabs
          label={t('tabs.label')}
          current={view}
          onSelect={(k) => setView(k as View)}
          items={VIEWS.map((v) => ({ key: v, label: t(`view.${v}`) }))}
        />
      </div>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="w-64">
          <Combobox
            id="ap-action"
            label={t('filter.action')}
            options={actionOptions}
            value={action}
            onChange={(v) => setAction(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
        <div className="w-64">
          <Combobox
            id="ap-event"
            label={t('filter.event')}
            options={eventOptions}
            value={eventId}
            onChange={(v) => setEventId(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
      </div>
      {view === 'mine' || eventId.trim() ? (
        <p className="mb-3 text-xs text-ink3">
          {view === 'mine' ? t('note.mine') : null} {eventId.trim() ? t('note.event') : null}
        </p>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Approval>
          emptyText={t('empty')}
          rows={rows}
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
                canDecide(a, myId, staff.can, now, staff.roles) ? (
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
