'use client';
// COM-06 : journal d'audit. Les filtres partent à l'API ; l'écran ne juge d'aucun droit (l'API borne).
import { useState } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { ShortId } from '@/features/sales/short-id';
import { ApiFailure } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { csvSeparatorFor, downloadCsv, toCsv, type CsvColumn } from '@/lib/csv';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { auditMessages } from './messages';

type AuditRow = Ok<'listAuditEvents'>['data'][number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN_ROLES = new Set([
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'MERCHANT_ADMIN',
  'SUPERVISOR',
  'CASHIER',
  'PERSONALIZER',
]);

interface Filters {
  from?: string;
  to?: string;
  actor_id?: string;
  action?: string;
  object_type?: string;
  object_id?: string;
}

/** Début du jour local (champ date `AAAA-MM-JJ`) en UTC ISO ; `plusDays` pour la borne exclusive de fin. */
function dayStartIso(day: string, plusDays = 0): string | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return undefined;
  const [y, mo, d] = m.slice(1).map(Number) as [number, number, number];
  return new Date(y, mo - 1, d + plusDays).toISOString();
}

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function AuditScreen() {
  return (
    <RequireOperation op="listAuditEvents">
      <AuditList />
    </RequireOperation>
  );
}

function AuditList() {
  const t = useT(auditMessages);
  const tc = useCommonT();
  const locale = useLocale();
  const { roles } = useStaff();
  const [draft, setDraft] = useState({
    from: '',
    to: '',
    actor: '',
    action: '',
    objectType: '',
    objectId: '',
  });
  const [filters, setFilters] = useState<Filters>({});
  const [actorInvalid, setActorInvalid] = useState(false);
  const set = (k: keyof typeof draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));

  const list = useCursorList<AuditRow>('listAuditEvents', { ...filters }, { limit: 50 });
  const firstLoad = list.loading && list.items.length === 0;
  const rejected = list.error instanceof ApiFailure && list.error.status === 422;
  const active = Object.values(filters).some((v) => v !== undefined);

  const roleLabel = (role: string | null | undefined): string =>
    role ? (KNOWN_ROLES.has(role) ? tc(`roles.${role}`) : role) : '';

  const csvColumns: CsvColumn<AuditRow>[] = [
    { header: t('col.date'), value: (r) => formatDateTime(r.occurred_at, undefined, locale) },
    { header: t('col.actor'), value: (r) => r.actor_id ?? t('actor.operations') },
    { header: t('col.role'), value: (r) => roleLabel(r.actor_role) },
    { header: t('col.action'), value: (r) => r.action },
    { header: t('col.objectType'), value: (r) => r.object_type },
    { header: t('col.objectId'), value: (r) => r.object_id },
    { header: t('col.origin'), value: (r) => r.origin },
  ];
  const exportCsv = (): void => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    const name = `audit-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.csv`;
    downloadCsv(name, toCsv(list.items, csvColumns, { separator: csvSeparatorFor(locale) }));
  };

  return (
    <>
      <PageHeader
        title={t('title')}
        actions={
          <div className="flex flex-col items-end gap-1">
            <Button
              type="button"
              variant="secondary"
              title={t('export.hint')}
              disabled={list.loading || list.items.length === 0}
              onClick={exportCsv}
            >
              {tc('csv.export')}
            </Button>
            {list.hasMore && list.items.length > 0 ? (
              <p className="text-xs text-ink3">{tc('csv.capped', { count: list.items.length })}</p>
            ) : null}
          </div>
        }
      />
      {roles.has('PLATFORM_ADMIN') ? (
        <Banner tone="info" className="mb-3">
          {t('platformNote')}
        </Banner>
      ) : null}
      <form
        className="mb-4 flex flex-wrap items-end gap-3 rounded-r2 border border-line bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault();
          const actor = draft.actor.trim();
          if (actor && !UUID.test(actor)) {
            setActorInvalid(true);
            return;
          }
          setActorInvalid(false);
          setFilters({
            from: dayStartIso(draft.from),
            to: dayStartIso(draft.to, 1),
            actor_id: actor || undefined,
            action: draft.action.trim() || undefined,
            object_type: draft.objectType.trim() || undefined,
            object_id: draft.objectId.trim() || undefined,
          });
        }}
      >
        <div>
          <Label htmlFor="audit-from">{t('filter.from')}</Label>
          <Input id="audit-from" type="date" value={draft.from} onChange={set('from')} />
        </div>
        <div>
          <Label htmlFor="audit-to">{t('filter.to')}</Label>
          <Input id="audit-to" type="date" value={draft.to} onChange={set('to')} />
        </div>
        <div>
          <Label htmlFor="audit-actor">{t('filter.actor')}</Label>
          <Input id="audit-actor" value={draft.actor} onChange={set('actor')} />
        </div>
        <div>
          <Label htmlFor="audit-action">{t('filter.action')}</Label>
          <Input id="audit-action" maxLength={64} value={draft.action} onChange={set('action')} />
        </div>
        <div>
          <Label htmlFor="audit-object-type">{t('filter.objectType')}</Label>
          <Input
            id="audit-object-type"
            maxLength={64}
            value={draft.objectType}
            onChange={set('objectType')}
          />
        </div>
        <div>
          <Label htmlFor="audit-object-id">{t('filter.objectId')}</Label>
          <Input
            id="audit-object-id"
            maxLength={128}
            value={draft.objectId}
            onChange={set('objectId')}
          />
        </div>
        <Button type="submit" variant="secondary">
          {t('filter.apply')}
        </Button>
        {active || actorInvalid ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setDraft({ from: '', to: '', actor: '', action: '', objectType: '', objectId: '' });
              setFilters({});
              setActorInvalid(false);
            }}
          >
            {t('filter.reset')}
          </Button>
        ) : null}
      </form>
      {actorInvalid ? (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t('filter.actorInvalid')}
        </p>
      ) : null}
      {rejected ? (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t('filter.rejected')}
        </p>
      ) : null}
      {list.error && !rejected ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {firstLoad ? <Loading /> : null}
      {!list.error && !firstLoad ? (
        <DataTable<AuditRow>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(r) => r.audit_id}
          columns={[
            {
              key: 'date',
              header: t('col.date'),
              cell: (r) => <DateTime iso={r.occurred_at} />,
            },
            {
              key: 'actor',
              header: t('col.actor'),
              cell: (r) =>
                r.actor_id ? <ShortId id={r.actor_id} /> : <span>{t('actor.operations')}</span>,
            },
            { key: 'role', header: t('col.role'), cell: (r) => roleLabel(r.actor_role) },
            { key: 'action', header: t('col.action'), cell: (r) => r.action },
            { key: 'objectType', header: t('col.objectType'), cell: (r) => r.object_type ?? '' },
            { key: 'objectId', header: t('col.objectId'), cell: (r) => r.object_id ?? '' },
            { key: 'origin', header: t('col.origin'), cell: (r) => r.origin ?? '' },
            { key: 'detail', header: t('col.detail'), cell: (r) => <Detail row={r} /> },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.hasMore && !list.error && !firstLoad && list.items.length > 0 ? (
        <p className="mt-4 text-center text-sm text-ink3">{t('end')}</p>
      ) : null}
    </>
  );
}

/** Avant et après rendus comme texte (échappé par React), rien de caché ni de réinterprété. */
function Detail({ row }: { row: AuditRow }) {
  const t = useT(auditMessages);
  return (
    <details>
      <summary className="cursor-pointer text-sm underline">{t('detail.show')}</summary>
      <dl className="mt-2 space-y-2 text-xs">
        <div>
          <dt className="font-semibold">{t('detail.before')}</dt>
          <dd>
            <pre className="overflow-x-auto whitespace-pre-wrap font-mono">
              {row.before == null ? t('detail.none') : pretty(row.before)}
            </pre>
          </dd>
        </div>
        <div>
          <dt className="font-semibold">{t('detail.after')}</dt>
          <dd>
            <pre className="overflow-x-auto whitespace-pre-wrap font-mono">
              {row.after == null ? t('detail.none') : pretty(row.after)}
            </pre>
          </dd>
        </div>
        <div>
          <dt className="font-semibold">{t('detail.approver')}</dt>
          <dd className="font-mono">{row.approver_id ?? t('detail.none')}</dd>
        </div>
        <div>
          <dt className="font-semibold">{t('detail.requestId')}</dt>
          <dd className="font-mono">{row.request_id ?? t('detail.none')}</dd>
        </div>
        <div>
          <dt className="font-semibold">{t('detail.auditId')}</dt>
          <dd className="font-mono">{row.audit_id}</dd>
        </div>
      </dl>
    </details>
  );
}
