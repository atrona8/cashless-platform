'use client';
// Administrateurs d'un prestataire, d'un organisateur ou d'un commerçant, sur sa fiche (UX-001, UX-002, UX-003) :
// liste, invitation (compte puis rôle fixé), retrait du rôle, désactivation et réactivation. La règle « qui gère qui »
// vit dans l'API (mission E) : les boutons reflètent ses réponses (`can_disable`, `managed`), jamais une copie.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { RequireOperation } from '@/components/require-operation';
import { WriteDialog } from '@/components/write-dialog';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { bffPost } from '@/lib/api/bff-client';
import { useBoundedItems } from '@/lib/api/bounded-count';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ResendInvitationDialog } from './resend-invitation-dialog';
import { STAFF_MESSAGES, enumLabel } from './messages';
import { NewMemberDialog } from './new-member-dialog';
import { grantableFor, type GrantableScope } from './role-scope';
import { allowedActions } from './user-actions';

type User = Ok<'listUsers'>['data'][number];
export type AdminRole = 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'MERCHANT_ADMIN';
const SCOPES = {
  OPERATOR_ADMIN: 'OPERATOR',
  ORGANIZER_ADMIN: 'ORGANIZER',
  MERCHANT_ADMIN: 'MERCHANT',
} as const;

export function EntityAdmins(props: { operatorId: string; role: AdminRole; scopeId: string }) {
  const { can } = useStaff();
  if (!can('listUsers')) return null;
  return (
    <RequireOperation op="listUsers">
      <Admins {...props} />
    </RequireOperation>
  );
}

function Admins({
  operatorId,
  role,
  scopeId,
}: {
  operatorId: string;
  role: AdminRole;
  scopeId: string;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const { can, roles, profile } = useStaff();
  const scope = SCOPES[role];
  const users = useBoundedItems<User>('listUsers', { operator_id: operatorId });
  const [inviting, setInviting] = useState(false);
  const [revoking, setRevoking] = useState<{ user: User; assignment: string } | null>(null);
  const [toggling, setToggling] = useState<{ user: User; op: 'disableUser' | 'enableUser' } | null>(
    null,
  );
  const [resending, setResending] = useState<User | null>(null);
  // Inviter : seulement pour un rôle que l'appelant peut attribuer (l'API juge `grantRole`, règle de la mission E).
  const manage = grantableFor(roles)[role]?.includes(scope as GrantableScope) === true;
  const rows = (users.data?.items ?? []).flatMap((user) => {
    const found = user.role_assignments.find(
      (a) => !a.revoked_at && a.role === role && a.scope_type === scope && a.scope_id === scopeId,
    );
    return found ? [{ user, assignment: found.assignment_id }] : [];
  });
  const activeCount = rows.filter((r) => r.user.status === 'ACTIVE').length;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>{t('admins.title')}</CardTitle>
        {manage && can('grantRole') && can('createStaffAccount') ? (
          <Button type="button" onClick={() => setInviting(true)}>
            {t('admins.invite')}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {users.isError ? (
          <ErrorBanner error={users.error} onRetry={() => void users.refetch()} />
        ) : users.isPending ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : (
          <>
            {role === 'ORGANIZER_ADMIN' && !users.data.capped && activeCount < 2 ? (
              <Banner tone="warn" className="mb-3">
                {t('admins.needTwo')}
              </Banner>
            ) : null}
            <DataTable<{ user: User; assignment: string }>
              emptyText={t('admins.empty')}
              rows={rows}
              rowKey={(r) => r.assignment}
              columns={[
                { key: 'name', header: t('col.name'), cell: (r) => r.user.display_name },
                {
                  key: 'status',
                  header: t('col.status'),
                  cell: (r) => (
                    <Badge tone={r.user.status === 'ACTIVE' ? 'ok' : 'danger'}>
                      {enumLabel(t, 'status', r.user.status)}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: t('col.actions'),
                  cell: (r) => {
                    if (r.user.user_id === profile.user_id) return null;
                    const allowed = allowedActions(
                      r.user,
                      profile.user_id,
                      can as (op: never) => boolean,
                    );
                    return (
                      <div className="flex flex-wrap gap-2">
                        {allowed.revoke.has(r.assignment) ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`${t('revoke.open')} : ${r.user.display_name}`}
                            onClick={() => setRevoking(r)}
                          >
                            {t('revoke.open')}
                          </Button>
                        ) : null}
                        {allowed.resendInvitation ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`${t('invite.resend.open')} : ${r.user.display_name}`}
                            onClick={() => setResending(r.user)}
                          >
                            {t('invite.resend.open')}
                          </Button>
                        ) : null}
                        {allowed.disable ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`${t('disable.open')} : ${r.user.display_name}`}
                            onClick={() => setToggling({ user: r.user, op: 'disableUser' })}
                          >
                            {t('disable.open')}
                          </Button>
                        ) : null}
                        {allowed.enable ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`${t('enable.open')} : ${r.user.display_name}`}
                            onClick={() => setToggling({ user: r.user, op: 'enableUser' })}
                          >
                            {t('enable.open')}
                          </Button>
                        ) : null}
                      </div>
                    );
                  },
                },
              ]}
            />
          </>
        )}
      </CardContent>
      {inviting ? (
        <NewMemberDialog preset={{ role, scope, scopeId }} onClose={() => setInviting(false)} />
      ) : null}
      {revoking ? (
        <WriteDialog<unknown>
          title={t('revoke.title')}
          summary={t('revoke.summary', {
            role: enumLabel(t, 'role', role),
            scope: enumLabel(t, 'scope', scope),
            name: revoking.user.display_name,
          })}
          destructive
          confirmLabel={t('revoke.confirm')}
          run={(idempotencyKey) =>
            bffPost(
              'revokeRole',
              { operator_id: operatorId, assignment_id: revoking.assignment },
              undefined,
              { idempotencyKey },
            )
          }
          onDone={() => {
            void qc.invalidateQueries({ queryKey: ['listUsers'] });
            void qc.invalidateQueries({ queryKey: ['bounded', 'listUsers'] });
            setRevoking(null);
          }}
          onClose={() => setRevoking(null)}
        />
      ) : null}
      {resending ? (
        <ResendInvitationDialog
          operatorId={operatorId}
          userId={resending.user_id}
          userName={resending.display_name}
          onClose={() => setResending(null)}
        />
      ) : null}
      {toggling ? (
        <WriteDialog<unknown>
          title={t(toggling.op === 'disableUser' ? 'disable.title' : 'enable.title')}
          summary={t(toggling.op === 'disableUser' ? 'disable.summary' : 'enable.summary', {
            name: toggling.user.display_name,
          })}
          destructive={toggling.op === 'disableUser'}
          confirmLabel={t(toggling.op === 'disableUser' ? 'disable.confirm' : 'enable.confirm')}
          run={(idempotencyKey) =>
            bffPost(
              toggling.op,
              { operator_id: operatorId, user_id: toggling.user.user_id },
              undefined,
              { idempotencyKey },
            )
          }
          onDone={() => {
            void qc.invalidateQueries({ queryKey: ['listUsers'] });
            void qc.invalidateQueries({ queryKey: ['bounded', 'listUsers'] });
            setToggling(null);
          }}
          onClose={() => setToggling(null)}
        />
      ) : null}
    </Card>
  );
}
