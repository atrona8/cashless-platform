'use client';
// Corrections de recharges en espèces d'un événement (mission RE, lot WP07 ; FR-018) : qui a corrigé quoi, et
// qui l'a validé. Lecture seule : la correction se fait au guichet, à deux. L'API reste seule juge des droits.
// Les choix de personnes viennent des corrections elles-mêmes : seuls des noms déjà visibles ici.
import { useState } from 'react';
import { useBackToEvent } from '@/components/back-to-event';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { useEvent } from '@/features/events/use-event';
import { localToUtcIso } from '@/features/events/zoned';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { CASH_CORRECTION_MESSAGES } from './messages';

type Correction = components['schemas']['CashTopupCorrection'];
/** Lecture sans filtre des choix de personnes : la plus grande page du contrat. */
export const PEOPLE_LIMIT = 200;

/** Lendemain d'un jour `AAAA-MM-JJ` : la borne `to` du contrat est exclue. */
export function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function CashTopupCorrectionsScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="listCashTopupCorrections">
      <Screen eventId={eventId} />
    </RequireOperation>
  );
}

function people(
  rows: readonly Correction[],
  who: (r: Correction) => [string, string | undefined],
): Array<{ value: string; label: string }> {
  const found = new Map<string, string>();
  for (const [id, name] of rows.map(who)) found.set(id, name ?? id.slice(0, 8));
  return [...found]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function Person({ id, name }: { id: string; name: string | undefined }) {
  return <span title={id}>{name ?? id.slice(0, 8)}</span>;
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(CASH_CORRECTION_MESSAGES);
  const tc = useCommonT();
  const back = useBackToEvent(eventId);
  const event = useEvent(eventId);
  const timeZone = event.data?.timezone;
  const [cashier, setCashier] = useState('');
  const [supervisor, setSupervisor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const filtered = Boolean(cashier || supervisor || from || to);

  const list = useCursorList<Correction>('listCashTopupCorrections', {
    event_id: eventId,
    cashier_id: cashier || undefined,
    supervisor_id: supervisor || undefined,
    from: from ? localToUtcIso(`${from}T00:00`, timeZone) : undefined,
    to: to ? localToUtcIso(`${nextDay(to)}T00:00`, timeZone) : undefined,
  });
  const everyone = useCursorList<Correction>(
    'listCashTopupCorrections',
    { event_id: eventId },
    { limit: PEOPLE_LIMIT },
  );
  const all = { value: '', label: t('filter.all') };
  const firstLoad = list.loading && list.items.length === 0;

  return (
    <>
      <PageHeader title={t('title')} back={back} subtitle={event.data?.name} />
      <p className="mb-3 text-[15px] text-ink2">{t('intro')}</p>
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-r2 border border-line bg-surface p-3">
        <div className="w-full sm:w-60">
          <Combobox
            id="correction-cashier"
            label={t('filter.cashier')}
            options={[all, ...people(everyone.items, (r) => [r.cashier_id, r.cashier_name])]}
            value={cashier}
            onChange={(v) => setCashier(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
        <div className="w-full sm:w-60">
          <Combobox
            id="correction-supervisor"
            label={t('filter.supervisor')}
            options={[all, ...people(everyone.items, (r) => [r.supervisor_id, r.supervisor_name])]}
            value={supervisor}
            onChange={(v) => setSupervisor(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
        <DateField
          id="correction-from"
          label={t('filter.from')}
          value={from || null}
          max={to || undefined}
          onChange={(v) => setFrom(v ?? '')}
        />
        <DateField
          id="correction-to"
          label={t('filter.to')}
          value={to || null}
          min={from || undefined}
          onChange={(v) => setTo(v ?? '')}
        />
        {filtered ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setCashier('');
              setSupervisor('');
              setFrom('');
              setTo('');
            }}
          >
            {t('filter.reset')}
          </Button>
        ) : null}
        {everyone.hasMore ? (
          <p className="w-full text-xs text-ink3">{t('filter.partial')}</p>
        ) : null}
      </div>
      {!timeZone && !event.isFetching ? (
        <p className="mb-3 text-xs text-ink3">{t('browserZone')}</p>
      ) : null}
      {list.error ? (
        <ErrorBanner error={list.error} onRetry={list.reload} />
      ) : firstLoad ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : (
        <>
          <DataTable<Correction>
            emptyText={t(filtered ? 'emptyFiltered' : 'empty')}
            rows={list.items}
            rowKey={(r) => r.correction_id}
            columns={[
              {
                key: 'date',
                header: t('col.date'),
                cell: (r) => <DateTime iso={r.created_at} timeZone={timeZone} />,
              },
              {
                key: 'cashier',
                header: t('col.cashier'),
                cell: (r) => <Person id={r.cashier_id} name={r.cashier_name} />,
              },
              {
                key: 'supervisor',
                header: t('col.supervisor'),
                cell: (r) => <Person id={r.supervisor_id} name={r.supervisor_name} />,
              },
              {
                key: 'old',
                header: t('col.oldAmount'),
                cell: (r) => <Money minor={r.old_amount} currency={r.currency} />,
              },
              {
                key: 'new',
                header: t('col.newAmount'),
                cell: (r) =>
                  r.new_amount === null ? (
                    <Badge tone="danger">{t('cancelled')}</Badge>
                  ) : (
                    <Money minor={r.new_amount} currency={r.currency} />
                  ),
              },
              { key: 'reason', header: t('col.reason'), cell: (r) => t(`reason.${r.reason}`) },
            ]}
          />
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </>
      )}
    </>
  );
}
