'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { Banner } from '@/components/ui/banner';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { DataTable, type Column } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useCursorList, type CursorList } from '@/lib/api/use-cursor-list';
import { formatDate, formatMoney } from '@/lib/format';
import { useLocale, useT, type TFunction } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ContestDelayCard } from './royalty-delay';
import { RoyaltyDetailPanel } from './royalty-detail';
import {
  RoyaltyActionDialog,
  RoyaltyPaymentDialog,
  type RoyaltyAction,
  type RoyaltyLine,
} from './royalty-dialogs';
import { royaltyMessages } from './messages';

type Status = RoyaltyLine['status'];
const PLATFORM_TABS: Status[] = ['TO_VALIDATE', 'CONTESTED', 'TO_PAY', 'PAID', 'BLOCKED'];
const OPERATOR_TABS: Array<Status | 'ALL'> = ['ALL', ...PLATFORM_TABS];
/** Plafond : jamais plus de 10 pages de 50 pour une liste. */
const MAX_ROWS = 500;

const TONE: Record<Status, BadgeTone> = {
  TO_VALIDATE: 'info',
  CONTESTED: 'warn',
  TO_PAY: 'gold',
  PAID: 'ok',
  BLOCKED: 'danger',
};

type DialogState = { action: RoyaltyAction; line: RoyaltyLine } | null;

/** Le bandeau reste affiché en permanence : la redevance n'est pas soldée au grand livre. */
function SettlementBanner({ t }: { t: TFunction }) {
  return (
    <Banner tone="warn" className="mb-4" role="note">
      {t('banner')}
    </Banner>
  );
}

function Details({ line, t }: { line: RoyaltyLine; t: TFunction }) {
  const locale = useLocale();
  return (
    <div className="space-y-0.5 text-[13px] text-ink2">
      <div>
        {t('detail', {
          ht: formatMoney(line.amount_ht, line.currency, locale),
          tax: formatMoney(line.amount_tax, line.currency, locale),
        })}
      </div>
      {line.block_reason ? <div>{t('line.blockReason', { text: line.block_reason })}</div> : null}
      {line.contest_reason ? (
        <div>{t('line.contestReason', { text: line.contest_reason })}</div>
      ) : null}
      {line.validation_note ? (
        <div>{t('line.validationNote', { text: line.validation_note })}</div>
      ) : null}
      {line.status === 'PAID' && line.paid_on ? (
        <div>
          {t('line.paid', {
            date: formatDate(line.paid_on, 'UTC', locale),
            ref: line.payment_reference ?? '',
          })}
        </div>
      ) : null}
      {line.contest_deadline && line.status !== 'PAID' ? (
        <div>
          {t('line.deadline', { date: formatDate(line.contest_deadline, undefined, locale) })}
        </div>
      ) : null}
    </div>
  );
}

function RoyaltyTable({
  lines,
  t,
  actions,
}: {
  lines: RoyaltyLine[];
  t: TFunction;
  actions: (line: RoyaltyLine) => ReactNode;
}) {
  const columns: Column<RoyaltyLine>[] = [
    { key: 'operator', header: t('col.operator'), cell: (l) => l.operator_name },
    { key: 'event', header: t('col.event'), cell: (l) => l.event_name },
    { key: 'currency', header: t('col.currency'), cell: (l) => l.currency },
    {
      key: 'ttc',
      header: t('col.ttc'),
      cell: (l) => <Money minor={l.amount_ttc} currency={l.currency} />,
    },
    { key: 'detail', header: t('col.detail'), cell: (l) => <Details line={l} t={t} /> },
    {
      key: 'status',
      header: t('col.status'),
      cell: (l) => (
        <div className="space-y-1">
          <Badge tone={TONE[l.status]}>{t(`tab.${l.status}`)}</Badge>
          {l.contest_expired ? (
            <div className="text-[13px] font-semibold text-red">{t('expired')}</div>
          ) : null}
        </div>
      ),
    },
    { key: 'actions', header: t('col.actions'), cell: actions },
  ];
  return (
    <DataTable<RoyaltyLine>
      columns={columns}
      rows={lines}
      emptyText={t('empty')}
      rowKey={(l) => l.line_id}
    />
  );
}

function useRoyaltyList(status: Status | 'ALL') {
  const list = useCursorList<RoyaltyLine>('listRoyaltyLines', {
    status: status === 'ALL' ? undefined : status,
  });
  // Lignes échues en tête (tri stable : l'ordre de l'API est gardé à l'intérieur de chaque groupe).
  const items = useMemo(
    () => [
      ...list.items.filter((l) => l.contest_expired),
      ...list.items.filter((l) => !l.contest_expired),
    ],
    [list.items],
  );
  const capped = list.hasMore && list.items.length >= MAX_ROWS;
  return { list, items, capped };
}

function ListFooter({
  list,
  capped,
  t,
}: {
  list: CursorList<RoyaltyLine>;
  capped: boolean;
  t: TFunction;
}) {
  return capped ? (
    <p className="mt-3 text-sm text-ink2">{t('cap')}</p>
  ) : (
    <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
  );
}

function Dialogs({
  dialog,
  setDialog,
  onDone,
}: {
  dialog: DialogState;
  setDialog: (d: DialogState) => void;
  onDone: () => void;
}) {
  if (!dialog) return null;
  const close = () => setDialog(null);
  return dialog.action === 'pay' ? (
    <RoyaltyPaymentDialog line={dialog.line} onClose={close} onDone={onDone} />
  ) : (
    <RoyaltyActionDialog
      action={dialog.action}
      line={dialog.line}
      onClose={close}
      onDone={onDone}
    />
  );
}

export function PlatformRoyaltyScreen() {
  return (
    <RequireOperation op="validateRoyaltyLine">
      <PlatformBody />
    </RequireOperation>
  );
}

function PlatformBody() {
  const t = useT(royaltyMessages);
  const { can } = useStaff();
  const [tab, setTab] = useState<Status>('TO_VALIDATE');
  const { list, items, capped } = useRoyaltyList(tab);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const hasExpired = items.some((l) => l.contest_expired);
  return (
    <div>
      <PageHeader title={t('title.platform')} subtitle={t('subtitle.platform')} />
      <SettlementBanner t={t} />
      {hasExpired ? (
        <Banner tone="danger" className="mb-4" role="alert">
          {t('expired.alert')}
        </Banner>
      ) : null}
      <Tabs
        label={t('tabs.label')}
        current={tab}
        onSelect={(k) => setTab(k as Status)}
        items={PLATFORM_TABS.map((s) => ({ key: s, label: t(`tab.${s}`) }))}
      />
      <div className="mt-4">
        {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
        {list.error ? null : (
          <RoyaltyTable
            lines={items}
            t={t}
            actions={(l) => {
              const s = l.status;
              return (
                <div className="flex flex-wrap gap-2">
                  {can('getRoyaltyLine') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={t('detail.aria', {
                        operator: l.operator_name,
                        event: l.event_name,
                      })}
                      onClick={() => setDetailId(l.line_id)}
                    >
                      {t('detail.open')}
                    </Button>
                  ) : null}
                  {(s === 'TO_VALIDATE' || s === 'CONTESTED') && can('validateRoyaltyLine') ? (
                    <Button size="sm" onClick={() => setDialog({ action: 'validate', line: l })}>
                      {t('action.validate')}
                    </Button>
                  ) : null}
                  {s !== 'PAID' && s !== 'BLOCKED' && can('blockRoyaltyLine') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ action: 'block', line: l })}
                    >
                      {t('action.block')}
                    </Button>
                  ) : null}
                  {s === 'BLOCKED' && can('unblockRoyaltyLine') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ action: 'unblock', line: l })}
                    >
                      {t('action.unblock')}
                    </Button>
                  ) : null}
                </div>
              );
            }}
          />
        )}
        <ListFooter list={list} capped={capped} t={t} />
      </div>
      <ContestDelayCard />
      {detailId ? <RoyaltyDetailPanel lineId={detailId} onClose={() => setDetailId(null)} /> : null}
      <Dialogs
        dialog={dialog}
        setDialog={setDialog}
        onDone={() => {
          setDialog(null);
          list.reload();
        }}
      />
    </div>
  );
}

/** Vue du prestataire : ses lignes, « J'ai payé » sur « À payer », « Contester » tant que non payée ni bloquée. */
export function OperatorRoyaltyScreen() {
  return (
    <RequireOperation op="confirmRoyaltyPayment">
      <OperatorBody />
    </RequireOperation>
  );
}

function OperatorBody() {
  const t = useT(royaltyMessages);
  const { can } = useStaff();
  const [tab, setTab] = useState<Status | 'ALL'>('ALL');
  const { list, items, capped } = useRoyaltyList(tab);
  const [dialog, setDialog] = useState<DialogState>(null);
  return (
    <div>
      <PageHeader title={t('title.operator')} subtitle={t('subtitle.operator')} />
      <SettlementBanner t={t} />
      <Tabs
        label={t('tabs.label')}
        current={tab}
        onSelect={(k) => setTab(k as Status | 'ALL')}
        items={OPERATOR_TABS.map((s) => ({ key: s, label: t(`tab.${s}`) }))}
      />
      <div className="mt-4">
        {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
        {list.error ? null : (
          <RoyaltyTable
            lines={items}
            t={t}
            actions={(l) => {
              const contestable = l.status === 'TO_VALIDATE' || l.status === 'TO_PAY';
              return (
                <div className="flex flex-wrap gap-2">
                  {l.status === 'TO_PAY' && can('confirmRoyaltyPayment') ? (
                    <Button size="sm" onClick={() => setDialog({ action: 'pay', line: l })}>
                      {t('action.pay')}
                    </Button>
                  ) : null}
                  {contestable && can('contestRoyaltyLine') ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ action: 'contest', line: l })}
                    >
                      {t('action.contest')}
                    </Button>
                  ) : null}
                </div>
              );
            }}
          />
        )}
        <ListFooter list={list} capped={capped} t={t} />
      </div>
      <Dialogs
        dialog={dialog}
        setDialog={setDialog}
        onDone={() => {
          setDialog(null);
          list.reload();
        }}
      />
    </div>
  );
}
