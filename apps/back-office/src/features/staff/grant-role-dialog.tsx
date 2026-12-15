'use client';
// Attribution d'un rôle (`grantRole`) : rôle et portée parmi ceux que le contrat admet pour le rôle connecté ;
// l'API juge (`403`, `409`, `422` sous le champ). Utilisé seul (ORG-11) et après la création d'une personne (ORG-12).
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { MAX_PAGES, PAGE, useBoundedItems } from '@/lib/api/bounded-count';
import type { BffOperationId } from '@/lib/api/types';
import type { Ok } from '@/lib/api/types';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { STAFF_MESSAGES, enumLabel } from './messages';
import { grantableFor, type GrantableScope } from './role-scope';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Granted = Ok<'grantRole'>;

/** Rôle et portée fixés par l'écran appelant (fiche d'une entité) : rien à choisir. */
export interface GrantPreset {
  role: string;
  scope: GrantableScope;
  scopeId: string;
}
/** Ce que `onDone` rend de l'attribution réussie (WP13 enchaîne `resendCashierAccess` pour `CASHIER`). */
export type GrantedScope = Pick<Granted, 'role' | 'scope_type' | 'scope_id'>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL = 'LOCAL';

/** Lecture qui donne les choix de chaque portée, avec le champ qui porte l'identifiant et celui qui porte le nom. */
const PICKERS: Record<string, { op: BffOperationId; idKey: string; nameKey: string }> = {
  ORGANIZER: { op: 'listOrganizers', idKey: 'organizer_id', nameKey: 'legal_name' },
  EVENT: { op: 'listEvents', idKey: 'event_id', nameKey: 'name' },
  MERCHANT: { op: 'listMerchants', idKey: 'merchant_id', nameKey: 'legal_name' },
};

interface Choice {
  id: string;
  label: string;
  name: string;
}

function asChoices(
  items: readonly unknown[],
  idKey: string,
  nameKey: string,
  skipClosed = false,
): Choice[] {
  const out: Choice[] = [];
  for (const item of items) {
    const rec = item as Record<string, unknown>;
    // Aucun rôle d'événement n'est attribuable sur un événement clos (l'API refuse : 409).
    if (skipClosed && rec.status === 'CLOSED') continue;
    const id = rec[idKey];
    if (typeof id !== 'string' || !id) continue;
    const raw = rec[nameKey];
    const name = typeof raw === 'string' && raw ? raw : id;
    out.push({ id, name, label: `${name} · ${id.slice(0, 8)}` });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function GrantRoleForm({
  userId,
  heading,
  onDone,
  onCancel,
  cancelLabel,
  onBusy,
  preset,
  defaultEventId,
}: {
  preset?: GrantPreset;
  /** Événement filtré à l'écran : proposé d'office à la portée « événement » (UX-061). */
  defaultEventId?: string;
  userId: string;
  heading: string;
  onDone: (granted: GrantedScope) => void;
  onCancel: () => void;
  cancelLabel?: string;
  onBusy?: (busy: boolean) => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const { operatorId, roles, can } = useStaff();
  const grantable = useMemo(() => grantableFor(roles), [roles]);
  const roleNames = Object.keys(grantable);
  const [role, setRole] = useState<string>(preset?.role ?? roleNames[0] ?? '');
  const scopes: readonly GrantableScope[] = grantable[role] ?? [];
  const [scope, setScope] = useState<string>('');
  const [picked, setPicked] = useState(
    preset
      ? { scope: preset.scope as string, id: preset.scopeId }
      : { scope: defaultEventId ? 'EVENT' : '', id: defaultEventId ?? '' },
  );
  const [manualFor, setManualFor] = useState('');
  // Un caissier ou un superviseur travaille d'abord sur un événement : portée proposée d'office (UX-061).
  const fallback = scopes.includes('EVENT') ? 'EVENT' : (scopes[0] ?? '');
  const scopeValue = preset?.scope ?? (scopes.includes(scope as GrantableScope) ? scope : fallback);
  // La sélection appartient à la portée où elle a été faite : changer de portée la réinitialise.
  const scopeId = picked.scope === scopeValue ? picked.id : '';
  const setScopeId = (id: string): void => setPicked({ scope: scopeValue, id });
  const picker = PICKERS[scopeValue];
  const listAllowed = Boolean(picker) && Boolean(operatorId) && can(picker!.op);
  const list = useBoundedItems<unknown>(
    picker?.op ?? 'listOrganizers',
    { operator_id: operatorId },
    { enabled: listAllowed },
  );
  const choices = useMemo(
    () =>
      picker && list.data
        ? asChoices(list.data.items, picker.idKey, picker.nameKey, scopeValue === 'EVENT')
        : [],
    [picker, list.data, scopeValue],
  );
  const listFailed = listAllowed && list.isError;
  const manual = !picker || !listAllowed || listFailed || manualFor === scopeValue;
  const listError = list.error instanceof ApiFailure ? list.error : null;
  const stateRef = useRef({ role, scope: scopeValue, scopeId });
  stateRef.current = { role, scope: scopeValue, scopeId };
  const invalidRef = useRef('');
  invalidRef.current = t('grant.scopeId.invalid');
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Granted> => {
      const s = stateRef.current;
      const body: Record<string, string> = { role: s.role, scope_type: s.scope };
      if (s.scope === 'OPERATOR') {
        body.scope_id = operatorId;
      } else {
        if (!UUID.test(s.scopeId.trim())) {
          throw new ApiFailure({
            status: 400,
            code: 'VALIDATION_FAILED',
            reason: LOCAL,
            fieldErrors: [{ pointer: '/scope_id', message: invalidRef.current }],
          });
        }
        body.scope_id = s.scopeId.trim();
      }
      return bffPost<Granted>('grantRole', { operator_id: operatorId, user_id: userId }, body, {
        idempotencyKey,
      });
    },
    {
      onSuccess: (granted) => {
        void qc.invalidateQueries({ queryKey: ['listUsers'] });
        void qc.invalidateQueries({ queryKey: ['bounded', 'listUsers'] });
        onDoneRef.current({
          role: granted?.role ?? stateRef.current.role,
          scope_type: granted?.scope_type ?? stateRef.current.scope,
          scope_id: granted?.scope_id ?? stateRef.current.scopeId,
        } as GrantedScope);
      },
    },
  );
  const { pending, failure, needsReauth } = state;
  const scopeField = failure?.fieldErrors.find((e) => e.pointer === '/scope_id');
  const fieldText = scopeField
    ? failure?.reason === LOCAL
      ? scopeField.message
      : tc('errors.VALIDATION_FAILED')
    : undefined;
  const showBanner = failure !== null && !needsReauth && !scopeField;

  useEffect(() => onBusy?.(pending), [onBusy, pending]);

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending && role) void submit();
  };

  return (
    <form onSubmit={onSubmit} autoComplete="off">
      <h2 className="mb-3 text-lg font-semibold">{heading}</h2>
      {preset ? (
        <p className="text-sm text-ink2">
          {t('grant.preset', { role: enumLabel(t, 'role', role) })}
        </p>
      ) : (
        <>
          <Combobox
            id={`${id}-role`}
            label={t('grant.role')}
            options={roleNames.map((r) => ({ value: r, label: enumLabel(t, 'role', r) }))}
            value={role || null}
            onChange={(v) => {
              setRole(v ?? '');
              setPicked({ scope: '', id: '' });
            }}
            disabled={pending}
            emptyText={t('combo.empty')}
          />
          <div className="mt-4">
            <Combobox
              id={`${id}-scope`}
              label={t('grant.scope')}
              options={scopes.map((sc) => ({ value: sc, label: enumLabel(t, 'scope', sc) }))}
              value={scopeValue || null}
              onChange={(v) => {
                setScope(v ?? '');
                setPicked({ scope: '', id: '' });
              }}
              disabled={pending}
              emptyText={t('combo.empty')}
            />
          </div>
          {scopeValue === 'OPERATOR' ? (
            <p className="mt-2 text-xs text-ink3">{t('grant.operatorScope')}</p>
          ) : (
            <div className="mt-4">
              {picker && !manual ? (
                <>
                  {list.isPending ? (
                    <p className="text-xs text-ink3">{t('grant.pick.loading')}</p>
                  ) : choices.length === 0 ? (
                    <p className="text-xs text-ink3">{t('grant.pick.empty')}</p>
                  ) : (
                    <Combobox
                      id={`${id}-pick`}
                      label={enumLabel(t, 'grant.pick', scopeValue)}
                      placeholder={t('grant.pick.placeholder')}
                      options={choices.map((c) => ({ value: c.id, label: c.label }))}
                      value={scopeId || null}
                      onChange={(v) => setScopeId(v ?? '')}
                      disabled={pending}
                      emptyText={t('grant.pick.empty')}
                    />
                  )}
                  {list.data?.capped ? (
                    <Banner tone="warn" className="mt-2">
                      {t('grant.pick.capped', { count: MAX_PAGES * PAGE })}
                    </Banner>
                  ) : null}
                  {list.data?.capped ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="mt-1"
                      disabled={pending}
                      onClick={() => setManualFor(scopeValue)}
                    >
                      {t('grant.pick.manual')}
                    </Button>
                  ) : null}
                </>
              ) : null}
              {picker && manual && listFailed ? (
                <Banner tone="danger" className="mb-2">
                  {t('grant.pick.error')}
                  {listError ? ` ${messageForFailure(listError, tc)}` : ''}
                </Banner>
              ) : null}
              {manual ? (
                <>
                  <Label htmlFor={`${id}-scopeId`}>{t('grant.scopeId')}</Label>
                  <Input
                    id={`${id}-scopeId`}
                    value={scopeId}
                    disabled={pending}
                    aria-invalid={Boolean(fieldText)}
                    onChange={(e) => setScopeId(e.target.value)}
                  />
                  <div
                    role={fieldText ? 'alert' : undefined}
                    className="mt-1 min-h-4 text-xs text-red"
                  >
                    {fieldText ?? ''}
                  </div>
                  {picker && manualFor === scopeValue && !listFailed && listAllowed ? (
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => setManualFor('')}
                    >
                      {t('grant.pick.fromList')}
                    </Button>
                  ) : null}
                </>
              ) : (
                <div
                  role={fieldText ? 'alert' : undefined}
                  className="mt-1 min-h-4 text-xs text-red"
                >
                  {fieldText ?? ''}
                </div>
              )}
            </div>
          )}
        </>
      )}
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {showBanner ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {cancelLabel ?? t('cancel')}
        </Button>
        <Button
          type="submit"
          disabled={pending || !role || (scopeValue !== 'OPERATOR' && !scopeId.trim())}
        >
          {pending ? tc('write.sending') : t('grant.confirm')}
        </Button>
      </div>
    </form>
  );
}

export function GrantRoleDialog({
  userId,
  userName,
  onClose,
}: {
  userId: string;
  userName: string;
  onClose: () => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !busy);
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={t('grant.title', { name: userName })}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        <GrantRoleForm
          userId={userId}
          heading={t('grant.title', { name: userName })}
          onDone={onClose}
          onCancel={onClose}
          onBusy={setBusy}
        />
      </div>
    </div>
  );
}
