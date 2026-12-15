'use client';
// ORG-11 : personnel et rôles. Liste par nom d'affichage seulement (ni e-mail ni téléphone) ; retrait d'un rôle
// avec confirmation (`WriteDialog` : `useWrite`, réauthentification) ; attribution et création en dialogue.
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { useBoundedItems } from '@/lib/api/bounded-count';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { StaffOperatorScope, useStaff } from '@/lib/staff/staff-context';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import type { components } from '@cashless/contracts';
import { CashierAccessDialog } from '@/features/cashier-access/cashier-access-dialog';
import { CASHIER_ACCESS_MESSAGES } from '@/features/cashier-access/messages';
import { GrantRoleDialog } from './grant-role-dialog';
import { ResendInvitationDialog } from './resend-invitation-dialog';
import { STAFF_MESSAGES, enumLabel } from './messages';
import { NewMemberDialog } from './new-member-dialog';
import { RevokeRoleDialog, activeAssignments, allowedActions } from './user-actions';
import { UserDetail } from './user-detail';

type Operator = components['schemas']['Operator'];
type User = components['schemas']['StaffUser'];
type Assignment = components['schemas']['RoleAssignment'];
const active = activeAssignments;
const ALL = 'ALL';
const MANAGED = 'MANAGED';
const READONLY = 'READONLY';
const TONES: Record<string, BadgeTone> = { ACTIVE: 'ok', DISABLED: 'danger' };
type Event = components['schemas']['Event'];
/** Personnel d'un événement : un rôle sur cet événement, ou sur tout son organisateur. */
const worksOn = (u: User, e: Event): boolean =>
  active(u).some(
    (a) =>
      (a.scope_type === 'EVENT' && a.scope_id === e.event_id) ||
      (a.scope_type === 'ORGANIZER' && a.scope_id === e.organizer_id),
  );

export function StaffScreen() {
  return (
    <RequireOperation op="listUsers">
      <StaffEntry />
    </RequireOperation>
  );
}

/** Plateforme sans prestataire dans son profil : elle choisit d'abord le prestataire, puis voit son personnel. */
function StaffEntry() {
  const { operatorId, roles, can } = useStaff();
  if (!operatorId && roles.has('PLATFORM_ADMIN') && can('listOperators')) return <OperatorChoice />;
  return <StaffList />;
}

function OperatorChoice() {
  const t = useT(STAFF_MESSAGES);
  const operators = useCursorList<Operator>('listOperators', {});
  const [chosen, setChosen] = useState('');
  const options = useOptionsFrom(operators.items, (o: Operator) => ({
    value: o.operator_id,
    label: o.legal_name,
  }));
  return (
    <>
      <div className="mb-6 max-w-sm space-y-1">
        <Combobox
          id="staff-operator"
          label={t('operator.label')}
          placeholder={t('operator.placeholder')}
          options={options}
          value={chosen || null}
          onChange={(v) => setChosen(v ?? '')}
          loading={operators.loading}
          emptyText={t('combo.empty')}
        />
      </div>
      {operators.error ? <ErrorBanner error={operators.error} onRetry={operators.reload} /> : null}
      {chosen ? (
        <StaffOperatorScope key={chosen} operatorId={chosen}>
          <StaffList />
        </StaffOperatorScope>
      ) : (
        <Banner tone="info">{t('operator.choose')}</Banner>
      )}
    </>
  );
}

/** Fiche du support : identifiants opaques seulement ; la plateforme ajoute le prestataire en requête. */
function profileHref(
  locale: string,
  userId: string,
  operatorId: string,
  platform: boolean,
): string {
  const base = `/${locale}/profiles/staff/${encodeURIComponent(userId)}`;
  return platform ? `${base}?operator=${encodeURIComponent(operatorId)}` : base;
}

function StaffList() {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const tk = useT(CASHIER_ACCESS_MESSAGES);
  const qc = useQueryClient();
  const locale = useLocale();
  const { can, operatorId, profile } = useStaff();
  const list = useCursorList<User>('listUsers', { operator_id: operatorId || undefined });
  const events = useBoundedItems<Event>(
    'listEvents',
    { operator_id: operatorId },
    { enabled: Boolean(operatorId) && can('listEvents') },
  );
  const [eventId, setEventId] = useState('');
  const event = events.data?.items.find((e) => e.event_id === eventId);
  // Filtre par événement : toutes les pages sont lues, un filtre sur la seule page affichée cacherait des personnes.
  const everyone = useBoundedItems<User>(
    'listUsers',
    { operator_id: operatorId || undefined },
    { enabled: Boolean(event) },
  );
  const eventOptions = useOptionsFrom(events.data?.items ?? [], (e: Event) => ({
    value: e.event_id,
    label: e.name,
  }));
  const [resending, setResending] = useState<User | null>(null);
  const [creating, setCreating] = useState(false);
  const [codeFor, setCodeFor] = useState<User | null>(null);
  const [granting, setGranting] = useState<User | null>(null);
  const [revoking, setRevoking] = useState<{ user: User; assignment: Assignment } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  // Filtres LOCAUX à la page chargée ; la pagination reste celle de l'API.
  const [fManaged, setFManaged] = useState(ALL);
  const [fRole, setFRole] = useState(ALL);
  const [fStatus, setFStatus] = useState(ALL);
  const rows = useMemo(
    () =>
      (event ? (everyone.data?.items ?? []).filter((u) => worksOn(u, event)) : list.items).filter(
        (u) => {
          if (fManaged === MANAGED && u.managed !== true) return false;
          if (fManaged === READONLY && u.managed === true) return false;
          if (fStatus !== ALL && u.status !== fStatus) return false;
          if (fRole !== ALL && !active(u).some((a) => a.role === fRole)) return false;
          return true;
        },
      ),
    [list.items, event, everyone.data, fManaged, fRole, fStatus],
  );
  const roleOptions = useMemo<ComboboxOption[]>(() => {
    const seen = new Set<string>();
    for (const u of list.items) for (const a of active(u)) seen.add(a.role);
    return [
      { value: ALL, label: t('filter.all') },
      ...[...seen].sort().map((r) => ({ value: r, label: enumLabel(t, 'role', r) })),
    ];
  }, [list.items, t]);
  if (!operatorId) return <Banner tone="info">{t('noOperator')}</Banner>;
  const roleText = (a: Assignment): string =>
    `${enumLabel(t, 'role', a.role)} (${enumLabel(t, 'scope', a.scope_type)})`;
  const options = (labels: Record<string, string>): ComboboxOption[] =>
    Object.entries(labels).map(([value, label]) => ({ value, label }));
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('createStaffAccount') || can('createUser') ? (
            <Button onClick={() => setCreating(true)}>{t('new.open')}</Button>
          ) : undefined
        }
      />
      {can('listEvents') ? (
        <div className="mb-4 max-w-sm">
          <Combobox
            id="staff-event"
            label={t('filter.event')}
            placeholder={t('filter.event.all')}
            options={eventOptions}
            value={eventId || null}
            onChange={(v) => setEventId(v ?? '')}
            emptyText={t('combo.empty')}
          />
          {eventId ? (
            <Button type="button" variant="ghost" className="mt-1" onClick={() => setEventId('')}>
              {t('filter.event.clear')}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="mb-4 grid max-w-3xl grid-cols-1 gap-3 md:grid-cols-3">
        <Combobox
          id="staff-filter-managed"
          label={t('filter.managed')}
          options={options({
            [ALL]: t('filter.all'),
            [MANAGED]: t('managed.yes'),
            [READONLY]: t('managed.no'),
          })}
          value={fManaged}
          onChange={(v) => setFManaged(v ?? ALL)}
          emptyText={t('combo.empty')}
          searchable={false}
        />
        <Combobox
          id="staff-filter-role"
          label={t('filter.role')}
          options={roleOptions}
          value={fRole}
          onChange={(v) => setFRole(v ?? ALL)}
          emptyText={t('combo.empty')}
          searchable={false}
        />
        <Combobox
          id="staff-filter-status"
          label={t('filter.status')}
          options={options({
            [ALL]: t('filter.all'),
            ACTIVE: enumLabel(t, 'status', 'ACTIVE'),
            DISABLED: enumLabel(t, 'status', 'DISABLED'),
          })}
          value={fStatus}
          onChange={(v) => setFStatus(v ?? ALL)}
          emptyText={t('combo.empty')}
          searchable={false}
        />
      </div>
      {detailId ? (
        <UserDetail
          key={detailId}
          operatorId={operatorId}
          userId={detailId}
          onClose={() => setDetailId(null)}
        />
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {event && everyone.isError ? (
        <ErrorBanner error={everyone.error} onRetry={() => void everyone.refetch()} />
      ) : null}
      {(list.loading && list.items.length === 0) || (event && everyone.isPending) ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<User>
          emptyText={t('empty')}
          rows={rows}
          rowKey={(u) => u.user_id}
          columns={[
            { key: 'name', header: t('col.name'), cell: (u) => u.display_name },
            {
              key: 'status',
              header: t('col.status'),
              cell: (u) => (
                <Badge tone={TONES[u.status] ?? 'neutral'}>
                  {enumLabel(t, 'status', u.status)}
                </Badge>
              ),
            },
            {
              key: 'managed',
              header: t('col.managed'),
              cell: (u) => (
                <Badge tone={u.managed === true ? 'info' : 'neutral'}>
                  {u.managed === true ? t('managed.yes') : t('managed.no')}
                </Badge>
              ),
            },
            {
              key: 'roles',
              header: t('col.roles'),
              cell: (u) => {
                const allowed = allowedActions(u, profile.user_id, can as (op: never) => boolean);
                return active(u).length === 0 ? (
                  t('noRole')
                ) : (
                  <ul className="space-y-1">
                    {active(u).map((a) => (
                      <li key={a.assignment_id} className="flex items-center gap-2">
                        <span>{roleText(a)}</span>
                        {a.managed === true ? null : (
                          <span className="text-xs text-ink3">{t('assignment.readonly')}</span>
                        )}
                        {allowed.revoke.has(a.assignment_id) ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`${t('revoke.open')} : ${roleText(a)} — ${u.display_name}`}
                            onClick={() => setRevoking({ user: u, assignment: a })}
                          >
                            {t('revoke.open')}
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                );
              },
            },
            {
              key: 'actions',
              header: t('col.actions'),
              cell: (u) => {
                const allowed = allowedActions(u, profile.user_id, can as (op: never) => boolean);
                return (
                  <div className="flex flex-wrap gap-2">
                    {can('getUser') ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`${t('detail.open')} : ${u.display_name}`}
                        onClick={() => setDetailId(u.user_id)}
                      >
                        {t('detail.open')}
                      </Button>
                    ) : null}
                    {(can('getStaffUserProfile') || can('getOperatorStaffUserProfile')) &&
                    u.user_id !== profile.user_id ? (
                      <Link
                        className="inline-flex h-[30px] items-center rounded-r border border-line2 px-3 text-[13px] font-medium"
                        aria-label={`${t('profile.open')} : ${u.display_name}`}
                        href={profileHref(
                          locale,
                          u.user_id,
                          operatorId,
                          profile.operator_id === null,
                        )}
                      >
                        {t('profile.open')}
                      </Link>
                    ) : null}
                    {allowed.grant ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`${t('grant.open')} : ${u.display_name}`}
                        onClick={() => setGranting(u)}
                      >
                        {t('grant.open')}
                      </Button>
                    ) : null}
                    {allowed.resendInvitation ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`${t('invite.resend.open')} : ${u.display_name}`}
                        onClick={() => setResending(u)}
                      >
                        {t('invite.resend.open')}
                      </Button>
                    ) : null}
                    {allowed.resendAccess ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`${tk('open')} : ${u.display_name}`}
                        onClick={() => setCodeFor(u)}
                      >
                        {tk('open')}
                      </Button>
                    ) : null}
                  </div>
                );
              },
            },
          ]}
        />
      ) : null}
      {event ? null : (
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      )}
      {creating ? (
        <NewMemberDialog defaultEventId={eventId || undefined} onClose={() => setCreating(false)} />
      ) : null}
      {resending ? (
        <ResendInvitationDialog
          operatorId={operatorId}
          userId={resending.user_id}
          userName={resending.display_name}
          onClose={() => setResending(null)}
        />
      ) : null}
      {codeFor ? (
        <CashierAccessDialog
          operatorId={operatorId}
          userId={codeFor.user_id}
          userName={codeFor.display_name}
          onClose={() => setCodeFor(null)}
        />
      ) : null}
      {granting ? (
        <GrantRoleDialog
          userId={granting.user_id}
          userName={granting.display_name}
          onClose={() => setGranting(null)}
        />
      ) : null}
      {revoking ? (
        <RevokeRoleDialog
          operatorId={operatorId}
          user={revoking.user}
          assignment={revoking.assignment}
          onDone={() => {
            void qc.invalidateQueries({ queryKey: ['listUsers'] });
            void qc.invalidateQueries({ queryKey: ['getUser'] });
            setRevoking(null);
          }}
          onClose={() => setRevoking(null)}
        />
      ) : null}
    </>
  );
}
