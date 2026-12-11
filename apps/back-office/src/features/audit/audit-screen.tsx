'use client';
// COM-06 : journal d'audit. Les filtres partent à l'API ; l'écran ne juge d'aucun droit (l'API borne).
import { useMemo, useState, type ReactNode } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { useOptionsFrom } from '@/components/ui/use-options';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { ObjectLabel } from '@/components/object-label';
import { AUDIT_ACTIONS, AUDIT_OBJECT_TYPES } from '@/generated/audit-codes';
import { ApiFailure } from '@/lib/api/bff-client';
import { useBoundedItems } from '@/lib/api/bounded-count';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { csvSeparatorFor, downloadCsv, tableRows, toCsv, type CsvColumn } from '@/lib/csv';
import { XLSX_TYPE, downloadBytes, toXlsx } from '@/lib/xlsx';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { AuditDetail } from './audit-detail';
import { codeLabel } from './audit-labels';
import type { AuditRow } from './audit-row';
import { auditMessages } from './messages';
import { OPERATOR_AUDIT_MESSAGES } from '@/features/operator-audit/messages';

/** Lecture croisée de la plateforme : le prestataire voit « Plateforme », jamais le nom de la personne (COM-06). */
const PLATFORM_READ = 'AUDIT_READ_BY_PLATFORM';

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

/** Listes de choix de l'objet filtré, selon le type d'objet (les autres types : identifiant, justifié). */
const OBJECT_SOURCES: Readonly<
  Record<string, { op: 'listEvents' | 'listUsers'; idKey: string; nameKey: string }>
> = {
  event: { op: 'listEvents', idKey: 'event_id', nameKey: 'name' },
  app_user: { op: 'listUsers', idKey: 'user_id', nameKey: 'display_name' },
};

const identity = (o: ComboboxOption): ComboboxOption => o;

interface Choice {
  id: string;
  name: string;
}
const toChoiceOption = (c: Choice): ComboboxOption => ({
  value: c.id,
  label: c.name ? `${c.name} · ${c.id.slice(0, 8)}` : c.id.slice(0, 8),
  hint: c.id.slice(0, 8),
});

/** Lecture bornée d'un objet du prestataire, mise en liste de choix (aucune lecture sans droit ni prestataire). */
function useChoices(
  op: 'listEvents' | 'listUsers',
  idKey: string,
  nameKey: string,
  enabled: boolean,
): { options: ComboboxOption[]; loading: boolean; failed: boolean } {
  const { operatorId } = useStaff();
  const query = useBoundedItems<Record<string, unknown>>(
    op,
    { operator_id: operatorId },
    { enabled },
  );
  const choices = useMemo<Choice[]>(
    () =>
      (query.data?.items ?? []).flatMap((item) => {
        const id = item[idKey];
        const name = item[nameKey];
        return typeof id === 'string' && id
          ? [{ id, name: typeof name === 'string' ? name : '' }]
          : [];
      }),
    [query.data, idKey, nameKey],
  );
  const options = useOptionsFrom(choices, toChoiceOption);
  return { options, loading: enabled && query.isLoading, failed: enabled && query.isError };
}

function ChoiceFilter({
  id,
  label,
  value,
  onChange,
  options,
  loading = false,
  error = null,
}: {
  id: string;
  label: string;
  value: string;
  onChange(v: string): void;
  options: readonly ComboboxOption[];
  loading?: boolean;
  error?: string | null;
}) {
  const t = useT(auditMessages);
  const all = useMemo<ComboboxOption[]>(
    () => [{ value: '', label: t('filter.all') }, ...options],
    [options, t],
  );
  return (
    <div className="w-64">
      <Combobox
        id={id}
        label={label}
        options={all}
        value={value}
        onChange={(v) => onChange(v ?? '')}
        loading={loading}
        error={error}
        emptyText={t('filter.noChoice')}
        searchable
      />
    </div>
  );
}

function ActorFilter({ value, onChange }: { value: string; onChange(v: string): void }) {
  const t = useT(auditMessages);
  const { operatorId, can } = useStaff();
  // Plateforme (aucun prestataire) ou sans droit de lire les personnes : identifiant saisi, validé (UUID).
  const listed = operatorId !== '' && can('listUsers');
  const users = useChoices('listUsers', 'user_id', 'display_name', listed);
  if (!listed) {
    return (
      <div>
        <Label htmlFor="audit-actor">{t('filter.actor')}</Label>
        <Input id="audit-actor" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  }
  return (
    <ChoiceFilter
      id="audit-actor"
      label={t('filter.actorPick')}
      value={value}
      onChange={onChange}
      options={users.options}
      loading={users.loading}
      error={users.failed ? t('filter.listError') : null}
    />
  );
}

function ObjectFilter({
  objectType,
  value,
  onChange,
}: {
  objectType: string;
  value: string;
  onChange(v: string): void;
}) {
  const t = useT(auditMessages);
  const { operatorId, can } = useStaff();
  const source = OBJECT_SOURCES[objectType];
  const listed = Boolean(source) && operatorId !== '' && can(source!.op);
  const choices = useChoices(
    source?.op ?? 'listEvents',
    source?.idKey ?? '',
    source?.nameKey ?? '',
    listed,
  );
  if (!listed) {
    // Type sans lecture de nom (partie, terminal, lot…) : identifiant exact, saisi tel quel.
    return (
      <div>
        <Label htmlFor="audit-object-id">{t('filter.objectId')}</Label>
        <Input
          id="audit-object-id"
          maxLength={128}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }
  return (
    <ChoiceFilter
      id="audit-object-id"
      label={t('filter.objectPick')}
      value={value}
      onChange={onChange}
      options={choices.options}
      loading={choices.loading}
      error={choices.failed ? t('filter.listError') : null}
    />
  );
}

/** `extra` : bloc posé sous l'en-tête (la page y met la lecture croisée de la plateforme, COM-06). */
export function AuditScreen({ extra }: { extra?: ReactNode }) {
  return (
    <RequireOperation op="listAuditEvents">
      <AuditList extra={extra} />
    </RequireOperation>
  );
}

const EMPTY_DRAFT = { from: '', to: '', actor: '', action: '', objectType: '', objectId: '' };

function AuditList({ extra }: { extra?: ReactNode }) {
  const t = useT(auditMessages);
  const tc = useCommonT();
  const to = useT(OPERATOR_AUDIT_MESSAGES);
  const locale = useLocale();
  const { roles } = useStaff();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [filters, setFilters] = useState<Filters>({});
  const [actorInvalid, setActorInvalid] = useState(false);
  const [detail, setDetail] = useState<AuditRow | null>(null);
  const set = (k: keyof typeof draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const actionChoices = useMemo<ComboboxOption[]>(
    () =>
      AUDIT_ACTIONS.map((a) => ({
        value: a.code,
        label: codeLabel(t, 'action', a.code),
        hint: a.code,
      })),
    [t],
  );
  const typeChoices = useMemo<ComboboxOption[]>(
    () =>
      AUDIT_OBJECT_TYPES.map((o) => ({
        value: o.code,
        label: codeLabel(t, 'objectType', o.code),
        hint: o.code,
      })),
    [t],
  );
  const sortedActions = useOptionsFrom(actionChoices, identity);
  const sortedTypes = useOptionsFrom(typeChoices, identity);

  const list = useCursorList<AuditRow>('listAuditEvents', { ...filters }, { limit: 50 });
  const firstLoad = list.loading && list.items.length === 0;
  const rejected = list.error instanceof ApiFailure && list.error.status === 422;
  const active = Object.values(filters).some((v) => v !== undefined);

  const actorText = (r: AuditRow): string =>
    r.action === PLATFORM_READ ? to('platform') : (r.actor_id ?? t('actor.operations'));
  const actionText = (code: string): string =>
    code === PLATFORM_READ ? to(`action.${code}`) : codeLabel(t, 'action', code);
  const roleLabel = (role: string | null | undefined): string =>
    role ? (KNOWN_ROLES.has(role) ? tc(`roles.${role}`) : role) : '';

  const csvColumns: CsvColumn<AuditRow>[] = [
    { header: t('col.date'), value: (r) => formatDateTime(r.occurred_at, undefined, locale) },
    { header: t('col.actor'), value: actorText },
    {
      header: t('col.role'),
      value: (r) => (r.action === PLATFORM_READ ? '' : roleLabel(r.actor_role)),
    },
    { header: t('col.action'), value: (r) => actionText(r.action) },
    { header: t('col.objectType'), value: (r) => codeLabel(t, 'objectType', r.object_type) },
    { header: t('col.objectId'), value: (r) => r.object_id },
    { header: t('col.origin'), value: (r) => r.origin },
  ];
  const exportName = (ext: 'csv' | 'xlsx'): string => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `audit-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
  };
  const exportCsv = (): void => {
    downloadCsv(
      exportName('csv'),
      toCsv(list.items, csvColumns, { separator: csvSeparatorFor(locale) }),
    );
  };
  const exportXlsx = (): void => {
    downloadBytes(
      exportName('xlsx'),
      toXlsx(tableRows(list.items, csvColumns), t('title')),
      XLSX_TYPE,
    );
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
            <Button
              type="button"
              variant="secondary"
              title={t('export.hint')}
              disabled={list.loading || list.items.length === 0}
              onClick={exportXlsx}
            >
              {tc('xlsx.export')}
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
      {extra}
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
            action: draft.action || undefined,
            object_type: draft.objectType || undefined,
            object_id: draft.objectId.trim() || undefined,
          });
        }}
      >
        <DateField
          id="audit-from"
          label={t('filter.from')}
          value={draft.from || null}
          onChange={(v) => set('from')(v ?? '')}
        />
        <DateField
          id="audit-to"
          label={t('filter.to')}
          value={draft.to || null}
          onChange={(v) => set('to')(v ?? '')}
        />
        <ActorFilter value={draft.actor} onChange={set('actor')} />
        <ChoiceFilter
          id="audit-action"
          label={t('filter.action')}
          value={draft.action}
          onChange={set('action')}
          options={sortedActions}
        />
        <ChoiceFilter
          id="audit-object-type"
          label={t('filter.objectType')}
          value={draft.objectType}
          onChange={(v) => setDraft((d) => ({ ...d, objectType: v, objectId: '' }))}
          options={sortedTypes}
        />
        <ObjectFilter
          objectType={draft.objectType}
          value={draft.objectId}
          onChange={set('objectId')}
        />
        <Button type="submit" variant="secondary">
          {t('filter.apply')}
        </Button>
        {active || actorInvalid ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setDraft(EMPTY_DRAFT);
              setFilters({});
              setActorInvalid(false);
            }}
          >
            {t('filter.reset')}
          </Button>
        ) : null}
      </form>
      {actorInvalid ? (
        <p role="alert" className="mb-3 text-sm text-red">
          {t('filter.actorInvalid')}
        </p>
      ) : null}
      {rejected ? (
        <p role="alert" className="mb-3 text-sm text-red">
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
                r.action === PLATFORM_READ ? (
                  <span>{to('platform')}</span>
                ) : r.actor_id ? (
                  <ObjectLabel type="user" id={r.actor_id} />
                ) : (
                  <span>{t('actor.operations')}</span>
                ),
            },
            {
              key: 'role',
              header: t('col.role'),
              cell: (r) => (r.action === PLATFORM_READ ? '' : roleLabel(r.actor_role)),
            },
            {
              key: 'action',
              header: t('col.action'),
              cell: (r) => <span title={r.action}>{actionText(r.action)}</span>,
            },
            {
              key: 'objectType',
              header: t('col.objectType'),
              cell: (r) => (
                <span title={r.object_type ?? undefined}>
                  {codeLabel(t, 'objectType', r.object_type)}
                </span>
              ),
            },
            { key: 'objectId', header: t('col.objectId'), cell: (r) => r.object_id ?? '' },
            { key: 'origin', header: t('col.origin'), cell: (r) => r.origin ?? '' },
            {
              key: 'detail',
              header: t('col.detail'),
              cell: (r) => (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setDetail(
                      r.action === PLATFORM_READ ? { ...r, actor_id: null, actor_role: null } : r,
                    )
                  }
                >
                  {t('detail.show')}
                </Button>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.hasMore && !list.error && !firstLoad && list.items.length > 0 ? (
        <p className="mt-4 text-center text-sm text-ink3">{t('end')}</p>
      ) : null}
      <AuditDetail row={detail} onClose={() => setDetail(null)} />
    </>
  );
}
