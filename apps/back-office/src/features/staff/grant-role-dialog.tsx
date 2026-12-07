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
  const { operatorId, roles } = useStaff();
  const grantable = useMemo(() => grantableFor(roles), [roles]);
  const roleNames = Object.keys(grantable);
  const [role, setRole] = useState(roleNames[0] ?? '');
  const scopes: readonly GrantableScope[] = grantable[role] ?? [];
  const [scope, setScope] = useState<string>('');
  const [scopeId, setScopeId] = useState('');
  const scopeValue = scopes.includes(scope as GrantableScope) ? scope : (scopes[0] ?? '');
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
        onChange={(e) => setRole(e.target.value)}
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
          onChange={(e) => setScope(e.target.value)}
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
        <Button type="submit" disabled={pending || !role}>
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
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
