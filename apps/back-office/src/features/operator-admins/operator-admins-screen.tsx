'use client';
// OPE-13 : administrateurs du prestataire et postes de personnalisation. Seuls `OPERATOR_ADMIN` et `PERSONALIZER`
// de portée `OPERATOR` sont montrés et attribuables ; l'API juge (`403` soi-même, `409` doublon, `422`) et ses
// refus sont affichés tels quels.
import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { WriteDialog } from '@/components/write-dialog';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { SidePanel } from '@/components/ui/side-panel';
import { bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { canManageAssignment } from '@/features/staff/role-scope';
import { OPERATOR_ADMINS_MESSAGES, enumLabel } from './messages';

type User = components['schemas']['StaffUser'];
type Assignment = components['schemas']['RoleAssignment'];
/** Les deux seuls rôles de ce parcours, tous deux de portée `OPERATOR`. */
export const OPERATOR_LEVEL_ROLES = ['OPERATOR_ADMIN', 'PERSONALIZER'] as const;
type OperatorRole = (typeof OPERATOR_LEVEL_ROLES)[number];
const ALL = 'ALL';
const isOperatorRole = (r: string): r is OperatorRole =>
  (OPERATOR_LEVEL_ROLES as readonly string[]).includes(r);

interface Row {
  user: User;
  assignment: Assignment;
}

export function OperatorAdminsScreen() {
  return (
    <RequireOperation op="listUsers">
      <OperatorAdmins />
    </RequireOperation>
  );
}

function OperatorAdmins() {
  const t = useT(OPERATOR_ADMINS_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const { can, operatorId, roles, profile } = useStaff();
  const list = useCursorList<User>('listUsers', { operator_id: operatorId || undefined });
  const [filter, setFilter] = useState<string>(ALL);
  const [granting, setGranting] = useState(false);
  const [revoking, setRevoking] = useState<Row | null>(null);
  const [done, setDone] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const user of list.items) {
      for (const a of user.role_assignments) {
        if (a.revoked_at || a.scope_type !== 'OPERATOR' || !isOperatorRole(a.role)) continue;
        if (filter !== ALL && a.role !== filter) continue;
        out.push({ user, assignment: a });
      }
    }
    return out;
  }, [list.items, filter]);
  const filterOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: ALL, label: t('filter.all') },
      ...OPERATOR_LEVEL_ROLES.map((r) => ({ value: r, label: enumLabel(t, 'role', r) })),
    ],
    [t],
  );

  if (!operatorId) return <Banner tone="info">{t('noOperator')}</Banner>;
  const roleText = (a: Assignment): string => enumLabel(t, 'role', a.role);
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          // Rôles de niveau prestataire : attribués par un administrateur du prestataire ou de la plateforme (API).
          can('grantRole') && (roles.has('OPERATOR_ADMIN') || roles.has('PLATFORM_ADMIN')) ? (
            <Button
              onClick={() => {
                setDone(false);
                setGranting(true);
              }}
            >
              {t('grant.open')}
            </Button>
          ) : undefined
        }
      />
      {done ? (
        <Banner tone="success" className="mb-4">
          {t('grant.done')}
        </Banner>
      ) : null}
      <div className="mb-4 max-w-xs">
        <Combobox
          id="operator-admins-filter"
          label={t('filter.role')}
          options={filterOptions}
          value={filter}
          onChange={(v) => setFilter(v ?? ALL)}
          emptyText={t('filter.empty')}
          searchable={false}
        />
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Row>
          emptyText={t('empty')}
          rows={rows}
          rowKey={(r) => r.assignment.assignment_id}
          columns={[
            { key: 'name', header: t('col.name'), cell: (r) => r.user.display_name },
            { key: 'role', header: t('col.role'), cell: (r) => roleText(r.assignment) },
            {
              key: 'scope',
              header: t('col.scope'),
              cell: (r) => enumLabel(t, 'scope', r.assignment.scope_type),
            },
            {
              key: 'since',
              header: t('col.since'),
              cell: (r) => <DateTime iso={r.assignment.granted_at} long />,
            },
            {
              key: 'actions',
              header: t('col.actions'),
              cell: (r) =>
                can('revokeRole') &&
                r.user.user_id !== profile.user_id &&
                canManageAssignment(roles, r.assignment.role, r.assignment.scope_type) ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t('revoke.aria', {
                      role: roleText(r.assignment),
                      name: r.user.display_name,
                    })}
                    onClick={() => setRevoking(r)}
                  >
                    {t('revoke.open')}
                  </Button>
                ) : null,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      <SidePanel title={t('grant.title')} open={granting} onClose={() => setGranting(false)}>
        {granting ? (
          <GrantForm
            users={list.items}
            operatorId={operatorId}
            onCancel={() => setGranting(false)}
            onDone={() => {
              setGranting(false);
              setDone(true);
              void qc.invalidateQueries({ queryKey: ['listUsers'] });
            }}
          />
        ) : null}
      </SidePanel>
      {revoking ? (
        <WriteDialog<unknown>
          title={t('revoke.title')}
          summary={t('revoke.summary', {
            role: roleText(revoking.assignment),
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

function GrantForm({
  users,
  operatorId,
  onCancel,
  onDone,
}: {
  users: readonly User[];
  operatorId: string;
  onCancel: () => void;
  onDone: () => void;
}) {
  const t = useT(OPERATOR_ADMINS_MESSAGES);
  const tc = useCommonT();
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(OPERATOR_LEVEL_ROLES[0]);
  const stateRef = useRef({ userId, role });
  stateRef.current = { userId, role };
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const personOptions = useMemo<ComboboxOption[]>(
    () =>
      users
        .filter((u) => u.status === 'ACTIVE')
        .map((u) => ({ value: u.user_id, label: `${u.display_name} · ${u.user_id.slice(0, 8)}` }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [users],
  );
  const roleOptions = OPERATOR_LEVEL_ROLES.map((r) => ({
    value: r,
    label: enumLabel(t, 'role', r),
  }));

  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) => {
      const s = stateRef.current;
      // Portée toujours `OPERATOR` et celle du prestataire connecté : rien d'autre ne s'envoie d'ici.
      return bffPost(
        'grantRole',
        { operator_id: operatorId, user_id: s.userId ?? '' },
        { role: s.role, scope_type: 'OPERATOR', scope_id: operatorId },
        { idempotencyKey },
      );
    },
    { onSuccess: () => doneRef.current() },
  );
  const { pending, failure, needsReauth } = state;
  return (
    <form
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending && userId && role) void submit();
      }}
    >
      <div className="space-y-4">
        <Combobox
          id="operator-admins-person"
          label={t('grant.person')}
          options={personOptions}
          value={userId}
          onChange={setUserId}
          emptyText={t('grant.person.empty')}
          placeholder={t('grant.person.placeholder')}
          disabled={pending}
          required
        />
        <Combobox
          id="operator-admins-role"
          label={t('grant.role')}
          options={roleOptions}
          value={role}
          onChange={setRole}
          emptyText={t('filter.empty')}
          disabled={pending}
          searchable={false}
          required
        />
        <p className="text-xs text-ink3">{t('grant.scope')}</p>
      </div>
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {failure && !needsReauth ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={pending || !userId || !role}>
          {pending ? tc('write.sending') : t('grant.confirm')}
        </Button>
      </div>
    </form>
  );
}
