'use client';
// Attribution d'un rôle (`grantRole`) : rôle et portée parmi ceux que le contrat admet pour le rôle connecté ;
// l'API juge (`403`, `409`, `422` sous le champ). Utilisé seul (ORG-11) et après la création d'une personne (ORG-12).
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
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

type Granted = Ok<'grantRole'>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL = 'LOCAL';
const SELECT =
  'h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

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

function asChoices(items: readonly unknown[], idKey: string, nameKey: string): Choice[] {
  const out: Choice[] = [];
  for (const item of items) {
    const rec = item as Record<string, unknown>;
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
}: {
  userId: string;
  heading: string;
  onDone: (granted: Granted) => void;
  onCancel: () => void;
  cancelLabel?: string;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const { operatorId, roles, can } = useStaff();
  const grantable = useMemo(() => grantableFor(roles), [roles]);
  const roleNames = Object.keys(grantable);
  const [role, setRole] = useState(roleNames[0] ?? '');
  const scopes: readonly GrantableScope[] = grantable[role] ?? [];
  const [scope, setScope] = useState<string>('');
  const [picked, setPicked] = useState({ scope: '', id: '' });
  const [manualFor, setManualFor] = useState('');
  const scopeValue = scopes.includes(scope as GrantableScope) ? scope : (scopes[0] ?? '');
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
    () => (picker && list.data ? asChoices(list.data.items, picker.idKey, picker.nameKey) : []),
    [picker, list.data],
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
        onDoneRef.current(granted);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel, pending]);

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending && role) void submit();
  };

  return (
    <form onSubmit={onSubmit} autoComplete="off">
      <h2 className="mb-3 text-lg font-semibold">{heading}</h2>
      <Label htmlFor={`${id}-role`}>{t('grant.role')}</Label>
      <select
        id={`${id}-role`}
        className={SELECT}
        value={role}
        disabled={pending}
        onChange={(e) => {
          setRole(e.target.value);
          setPicked({ scope: '', id: '' });
        }}
      >
        {roleNames.map((r) => (
          <option key={r} value={r}>
            {enumLabel(t, 'role', r)}
          </option>
        ))}
      </select>
      <div className="mt-4">
        <Label htmlFor={`${id}-scope`}>{t('grant.scope')}</Label>
        <select
          id={`${id}-scope`}
          className={SELECT}
          value={scopeValue}
          disabled={pending}
          onChange={(e) => {
            setScope(e.target.value);
            setPicked({ scope: '', id: '' });
          }}
        >
          {scopes.map((s) => (
            <option key={s} value={s}>
              {enumLabel(t, 'scope', s)}
            </option>
          ))}
        </select>
      </div>
      {scopeValue === 'OPERATOR' ? (
        <p className="mt-2 text-xs text-ink3">{t('grant.operatorScope')}</p>
      ) : (
        <div className="mt-4">
          {picker && !manual ? (
            <>
              <Label htmlFor={`${id}-pick`}>{enumLabel(t, 'grant.pick', scopeValue)}</Label>
              {list.isPending ? (
                <p className="text-xs text-ink3">{t('grant.pick.loading')}</p>
              ) : choices.length === 0 ? (
                <p className="text-xs text-ink3">{t('grant.pick.empty')}</p>
              ) : (
                <select
                  id={`${id}-pick`}
                  className={SELECT}
                  value={scopeId}
                  disabled={pending}
                  aria-invalid={Boolean(fieldText)}
                  onChange={(e) => setScopeId(e.target.value)}
                >
                  <option value="">{t('grant.pick.placeholder')}</option>
                  {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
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
              <div role={fieldText ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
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
            <div role={fieldText ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
              {fieldText ?? ''}
            </div>
          )}
        </div>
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
  return (
    <div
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
        />
      </div>
    </div>
  );
}
