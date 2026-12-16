'use client';
// Actions sur une personne de l'écran Utilisateurs. La règle « qui gère qui » vit SEULEMENT dans l'API (E5) : ici on
// reflète ses réponses (`managed`, `can_disable`, `role_assignments[].managed`) et le droit de l'opération (`can`).
// Un bouton n'existe que si l'API l'autorise ; sinon rien n'est rendu. Aucun PIN ni code saisi dans ce fichier.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WriteDialog } from '@/components/write-dialog';
import { Button } from '@/components/ui/button';
import { bffPost } from '@/lib/api/bff-client';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { CashierAccessDialog } from '@/features/cashier-access/cashier-access-dialog';
import { CASHIER_ACCESS_MESSAGES } from '@/features/cashier-access/messages';
import { STAFF_MESSAGES, enumLabel } from './messages';

export type StaffUser = components['schemas']['StaffUser'];
export type Assignment = components['schemas']['RoleAssignment'];

/** Attributions en cours : une attribution retirée (`revoked_at`) n'a plus d'action possible (409). */
export const activeAssignments = (u: StaffUser): Assignment[] =>
  u.role_assignments.filter((a) => !a.revoked_at);

export interface Allowed {
  grant: boolean;
  disable: boolean;
  enable: boolean;
  /** Renvoi du lien d'invitation (ADR-375) : même droit que la désactivation (qui gère tous les rôles). */
  resendInvitation: boolean;
  resendAccess: boolean;
  unlockCashier: boolean;
  /** Identifiants des attributions que l'API laisse retirer. */
  revoke: ReadonlySet<string>;
}

/**
 * Ce que l'écran peut proposer pour une personne : intersection du droit de l'opération (`can`), de la réponse de
 * l'API (`managed`, `can_disable`, `managed` de l'attribution) et de « jamais soi-même ». Une réponse sans ces
 * champs n'autorise rien.
 */
export function allowedActions(
  user: StaffUser,
  selfId: string,
  can: (op: never) => boolean,
): Allowed {
  const ok = (op: string): boolean => (can as (o: string) => boolean)(op);
  const other = user.user_id !== selfId;
  const active = user.status === 'ACTIVE';
  const live = activeAssignments(user);
  // Le déblocage ne concerne que le rôle CASHIER, sur une attribution gérée.
  const managedCashier = live.some((a) => a.role === 'CASHIER' && a.managed === true);
  // E9 : le code d'activation s'émet aussi pour un `SUPERVISOR` géré (PIN du valideur) ; le déblocage, non.
  const managedPinRole = live.some(
    (a) => (a.role === 'CASHIER' || a.role === 'SUPERVISOR') && a.managed === true,
  );
  return {
    grant: other && active && user.managed === true && ok('grantRole'),
    disable: other && active && user.can_disable === true && ok('disableUser'),
    enable: other && user.status === 'DISABLED' && user.can_disable === true && ok('enableUser'),
    resendInvitation:
      other &&
      active &&
      Boolean(user.email) &&
      user.can_disable === true &&
      ok('sendUserInvitation'),
    resendAccess: other && active && managedPinRole && ok('resendCashierAccess'),
    unlockCashier: other && active && managedCashier && ok('unlockCashier'),
    revoke: new Set(
      other && ok('revokeRole')
        ? live.filter((a) => a.managed === true).map((a) => a.assignment_id)
        : [],
    ),
  };
}

/** Dialogue de confirmation d'une écriture sans corps ni secret : clé d'idempotence par ouverture. */
function ConfirmAction({
  title,
  summary,
  confirmLabel,
  destructive,
  run,
  onDone,
  onClose,
}: {
  title: string;
  summary: string;
  confirmLabel: string;
  destructive?: boolean;
  run: (idempotencyKey: string) => Promise<unknown>;
  onDone: () => void;
  onClose: () => void;
}) {
  return (
    <WriteDialog<unknown>
      title={title}
      summary={summary}
      destructive={destructive}
      confirmLabel={confirmLabel}
      run={run}
      onDone={onDone}
      onClose={onClose}
    />
  );
}

/**
 * Déblocage d'un caissier (`unlockCashier`, 204) ou d'un vendeur (`unlockVendor`) : lève le blocage, ne touche pas au
 * PIN. Exporté aussi pour l'écran des vendeurs (WP13), dont la ligne porte l'identifiant du vendeur.
 */
export function UnlockDialog({
  kind,
  id,
  name,
  onDone,
  onClose,
}: {
  kind: 'cashier' | 'vendor';
  id: string;
  name: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  return (
    <ConfirmAction
      title={t(`unlock.${kind}.title`)}
      summary={t(`unlock.${kind}.summary`, { name })}
      confirmLabel={t(`unlock.${kind}.confirm`)}
      run={(idempotencyKey) =>
        kind === 'cashier'
          ? bffPost('unlockCashier', { cashier_id: id }, undefined, { idempotencyKey })
          : bffPost('unlockVendor', { vendor_id: id }, undefined, { idempotencyKey })
      }
      onDone={onDone}
      onClose={onClose}
    />
  );
}

export function RevokeRoleDialog({
  operatorId,
  user,
  assignment,
  onDone,
  onClose,
}: {
  operatorId: string;
  user: StaffUser;
  assignment: Assignment;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  return (
    <ConfirmAction
      title={t('revoke.title')}
      summary={t('revoke.summary', {
        role: enumLabel(t, 'role', assignment.role),
        scope: enumLabel(t, 'scope', assignment.scope_type),
        name: user.display_name,
      })}
      destructive
      confirmLabel={t('revoke.confirm')}
      run={(idempotencyKey) =>
        bffPost(
          'revokeRole',
          { operator_id: operatorId, assignment_id: assignment.assignment_id },
          undefined,
          { idempotencyKey },
        )
      }
      onDone={onDone}
      onClose={onClose}
    />
  );
}

type Pending = 'disable' | 'enable' | 'unlock' | 'code' | null;

/**
 * Boutons de la fiche d'une personne : Désactiver, Réactiver, Renvoyer l'accès, Débloquer le caissier.
 * `onChanged` : la fiche et la liste sont relues après une action réussie.
 */
export function UserActions({
  user,
  operatorId,
  onChanged,
}: {
  user: StaffUser;
  operatorId: string;
  onChanged: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const tk = useT(CASHIER_ACCESS_MESSAGES);
  const qc = useQueryClient();
  const { can, profile } = useStaff();
  const [pending, setPending] = useState<Pending>(null);
  const allowed = allowedActions(user, profile.user_id, can as (op: never) => boolean);
  const done = (): void => {
    void qc.invalidateQueries({ queryKey: ['listUsers'] });
    setPending(null);
    onChanged();
  };
  const buttons: { key: Exclude<Pending, null>; label: string; on: boolean }[] = [
    { key: 'disable', label: t('disable.open'), on: allowed.disable },
    { key: 'enable', label: t('enable.open'), on: allowed.enable },
    { key: 'code', label: tk('open'), on: allowed.resendAccess },
    { key: 'unlock', label: t('unlock.cashier.open'), on: allowed.unlockCashier },
  ];
  const shown = buttons.filter((b) => b.on);
  const toggle = (op: 'disableUser' | 'enableUser') => (idempotencyKey: string) =>
    bffPost(op, { operator_id: operatorId, user_id: user.user_id }, undefined, { idempotencyKey });
  return (
    <>
      {shown.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {shown.map((b) => (
            <Button
              key={b.key}
              size="sm"
              variant={b.key === 'disable' ? 'ghost' : 'secondary'}
              aria-label={`${b.label} : ${user.display_name}`}
              onClick={() => setPending(b.key)}
            >
              {b.label}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink2">{t('detail.noAction')}</p>
      )}
      {pending === 'disable' ? (
        <ConfirmAction
          title={t('disable.title')}
          summary={t('disable.summary', { name: user.display_name })}
          destructive
          confirmLabel={t('disable.confirm')}
          run={toggle('disableUser')}
          onDone={done}
          onClose={() => setPending(null)}
        />
      ) : null}
      {pending === 'enable' ? (
        <ConfirmAction
          title={t('enable.title')}
          summary={t('enable.summary', { name: user.display_name })}
          confirmLabel={t('enable.confirm')}
          run={toggle('enableUser')}
          onDone={done}
          onClose={() => setPending(null)}
        />
      ) : null}
      {pending === 'unlock' ? (
        <UnlockDialog
          kind="cashier"
          id={user.user_id}
          name={user.display_name}
          onDone={done}
          onClose={() => setPending(null)}
        />
      ) : null}
      {pending === 'code' ? (
        <CashierAccessDialog
          operatorId={operatorId}
          userId={user.user_id}
          userName={user.display_name}
          onClose={() => setPending(null)}
        />
      ) : null}
    </>
  );
}
