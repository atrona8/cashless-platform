'use client';
// ORG-11 : personnel et rôles. Liste par nom d'affichage seulement (ni e-mail ni téléphone) ; retrait d'un rôle
// avec confirmation (`WriteDialog` : `useWrite`, réauthentification) ; attribution et création en dialogue.
import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { WriteDialog } from '@/components/write-dialog';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { StaffOperatorScope, useStaff } from '@/lib/staff/staff-context';
import { Combobox } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import type { components } from '@cashless/contracts';
import { CashierAccessDialog } from '@/features/cashier-access/cashier-access-dialog';
import { CASHIER_ACCESS_MESSAGES } from '@/features/cashier-access/messages';
import { GrantRoleDialog } from './grant-role-dialog';
import { canManageAssignment } from './role-scope';
import { STAFF_MESSAGES, enumLabel } from './messages';
import { NewMemberDialog } from './new-member-dialog';

type Operator = components['schemas']['Operator'];
type User = components['schemas']['StaffUser'];
type Assignment = components['schemas']['RoleAssignment'];
/** Attributions en cours : une attribution retirée (`revoked_at`) n'a plus d'action possible (409). */
const active = (u: User): Assignment[] => u.role_assignments.filter((a) => !a.revoked_at);
/** Caissier : une attribution en cours du rôle CASHIER (le code d'activation ne concerne que lui). */
const isCashier = (u: User): boolean => active(u).some((a) => a.role === 'CASHIER');
const TONES: Record<string, BadgeTone> = { ACTIVE: 'ok', DISABLED: 'danger' };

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
  const { can, operatorId, roles, profile } = useStaff();
  const list = useCursorList<User>('listUsers', { operator_id: operatorId || undefined });
  const [creating, setCreating] = useState(false);
  const [codeFor, setCodeFor] = useState<User | null>(null);
  const [granting, setGranting] = useState<User | null>(null);
  const [revoking, setRevoking] = useState<{ user: User; assignment: Assignment } | null>(null);
  if (!operatorId) return <Banner tone="info">{t('noOperator')}</Banner>;
  const roleText = (a: Assignment): string =>
    `${enumLabel(t, 'role', a.role)} (${enumLabel(t, 'scope', a.scope_type)})`;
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
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<User>
          emptyText={t('empty')}
          rows={list.items}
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
              key: 'roles',
              header: t('col.roles'),
              cell: (u) =>
                active(u).length === 0 ? (
                  t('noRole')
                ) : (
                  <ul className="space-y-1">
                    {active(u).map((a) => (
                      <li key={a.assignment_id} className="flex items-center gap-2">
                        <span>{roleText(a)}</span>
                        {can('revokeRole') &&
                        u.user_id !== profile.user_id &&
                        canManageAssignment(roles, a.role, a.scope_type) ? (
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
                ),
            },
            {
              key: 'actions',
              header: t('col.actions'),
              cell: (u) => (
                <div className="flex flex-wrap gap-2">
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
                  {can('grantRole') && u.status === 'ACTIVE' && u.user_id !== profile.user_id ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`${t('grant.open')} : ${u.display_name}`}
                      onClick={() => setGranting(u)}
                    >
                      {t('grant.open')}
                    </Button>
                  ) : null}
                  {can('resendCashierAccess') && u.status === 'ACTIVE' && isCashier(u) ? (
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
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? <NewMemberDialog onClose={() => setCreating(false)} /> : null}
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
        <WriteDialog<unknown>
          title={t('revoke.title')}
          summary={t('revoke.summary', {
            role: enumLabel(t, 'role', revoking.assignment.role),
            scope: enumLabel(t, 'scope', revoking.assignment.scope_type),
            name: revoking.user.display_name,
          })}
          destructive
          confirmLabel={t('revoke.confirm')}
          run={(idempotencyKey) =>
            bffPost(
              'revokeRole',
              { operator_id: operatorId, assignment_id: revoking.assignment.assignment_id },
              undefined,
              { idempotencyKey },
            )
          }
          onDone={() => {
            void qc.invalidateQueries({ queryKey: ['listUsers'] });
            setRevoking(null);
          }}
          onClose={() => setRevoking(null)}
        />
      ) : null}
    </>
  );
}
