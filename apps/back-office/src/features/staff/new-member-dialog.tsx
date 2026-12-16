'use client';
// Nouveau membre (ORG-12) : par défaut `createStaffAccount` (nom + e-mail ou téléphone ; l'API crée le compte sur le
// serveur d'identité et rend un mot de passe provisoire, affiché une seule fois), sinon, en option avancée,
// `createUser` (issuer/subject d'une personne déjà inscrite). Puis, dans le même dialogue, `grantRole`.
// Le mot de passe provisoire ne vit que dans l'état de ce composant : jamais d'URL, de stockage, de journal ni de
// cache de requêtes ; il disparaît à la fermeture du dialogue.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { newIdempotencyKey, useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CashierAccessDialog } from '@/features/cashier-access/cashier-access-dialog';
import { GrantRoleForm, type GrantPreset } from './grant-role-dialog';
import { STAFF_MESSAGES } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Created = Ok<'createUser'>;
type AccountCreated = Ok<'createStaffAccount'>;
type Invited = Ok<'createStaffInvitation'>;
type Outcome =
  | { kind: 'user'; user: Created }
  | { kind: 'account'; account: AccountCreated }
  | { kind: 'invited'; invited: Invited; email: string };
const LOCAL = 'LOCAL';
const PHONE = /^\+[1-9][0-9]{6,14}$/;
const FIELDS = ['/issuer', '/subject', '/display_name', '/email', '/phone'];

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

export function NewMemberDialog({
  onClose,
  preset,
  defaultEventId,
}: {
  onClose: () => void;
  preset?: GrantPreset;
  defaultEventId?: string;
}) {
  const t = useT(STAFF_MESSAGES);
  const [created, setCreated] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState<{ id: string; name: string } | null>(null);
  const { operatorId, can } = useStaff();
  const root = useRef<HTMLDivElement>(null);
  // Mot de passe affiché : pas d'Échap, fermer sans l'avoir transmis le perdrait (il ne sera plus rendu).
  useModalFocus(root, onClose, !busy && created?.kind !== 'account');
  const made =
    created?.kind === 'account'
      ? created.account.user
      : created?.kind === 'invited'
        ? created.invited.user
        : created?.user;
  const person = made ? { id: made.user_id, name: made.display_name } : null;
  // ORG-12 : après `grantRole` d'un CASHIER, dernière étape `resendCashierAccess` (le code vient de cet appel).
  if (access) {
    return (
      <CashierAccessDialog
        operatorId={operatorId}
        userId={access.id}
        userName={access.name}
        onClose={onClose}
      />
    );
  }
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={t('new.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        {created && person ? (
          <>
            {created.kind === 'account' ? (
              <Credentials account={created.account} />
            ) : (
              <Banner tone="success" className="mb-4">
                {created.kind === 'invited'
                  ? t('invite.sent', { name: person.name, email: created.email })
                  : t('new.created', { name: person.name })}
              </Banner>
            )}
            <GrantRoleForm
              preset={preset}
              defaultEventId={defaultEventId}
              userId={person.id}
              heading={t('grant.title', { name: person.name })}
              cancelLabel={t('grant.later')}
              onDone={(granted) =>
                granted.role === 'CASHIER' && can('resendCashierAccess')
                  ? setAccess(person)
                  : onClose()
              }
              onCancel={onClose}
              onBusy={setBusy}
            />
          </>
        ) : (
          <CreateForm onCreated={setCreated} onClose={onClose} onBusy={setBusy} />
        )}
      </div>
    </div>
  );
}

function Credentials({ account }: { account: AccountCreated }) {
  const t = useT(STAFF_MESSAGES);
  const [copy, setCopy] = useState<'idle' | 'ok' | 'failed'>('idle');
  const copyText = (text: string): void => {
    const write = navigator.clipboard?.writeText(text);
    if (!write) return setCopy('failed');
    write.then(
      () => setCopy('ok'),
      () => setCopy('failed'),
    );
  };
  const row = (label: string, value: string, copyLabel: string, testId: string) => (
    <div className="mb-2">
      <p className="text-sm text-ink2">{label}</p>
      <div className="flex items-center justify-between gap-2">
        <p className="select-all break-all font-mono text-base font-semibold" data-testid={testId}>
          {value}
        </p>
        <Button
          type="button"
          variant="secondary"
          aria-label={copyLabel}
          onClick={() => copyText(value)}
        >
          {t('new.account.copy')}
        </Button>
      </div>
    </div>
  );
  return (
    <section
      className="mb-4"
      aria-label={t('new.account.created', { name: account.user.display_name })}
    >
      <Banner tone="success" className="mb-2">
        {t('new.account.created', { name: account.user.display_name })}
      </Banner>
      <Banner tone="warn" className="mb-3">
        {t('new.account.once')}
      </Banner>
      {row(t('new.account.login'), account.login, t('new.account.copy.login'), 'staff-login')}
      {row(
        t('new.account.password'),
        account.temporary_password,
        t('new.account.copy.password'),
        'staff-temporary-password',
      )}
      {copy === 'ok' ? (
        <p role="status" className="text-sm text-green">
          {t('new.account.copied')}
        </p>
      ) : null}
      {copy === 'failed' ? (
        <p role="alert" className="text-sm text-red">
          {t('new.account.copyFailed')}
        </p>
      ) : null}
    </section>
  );
}

function CreateForm({
  onCreated,
  onClose,
  onBusy,
}: {
  onCreated: (o: Outcome) => void;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const { operatorId, can } = useStaff();
  const canAccount = can('createStaffAccount');
  const canUser = can('createUser');
  // Chemin par défaut : le compte de connexion ; l'option avancée (issuer/subject) reste à la demande.
  const [advanced, setAdvanced] = useState(!canAccount);
  const advancedRef = useRef(advanced);
  advancedRef.current = advanced;
  const [form, setForm] = useState({
    issuer: '',
    subject: '',
    displayName: '',
    email: '',
    phone: '',
  });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ required: '', contact: '', phone: '' });
  msgRef.current = {
    required: t('new.required'),
    contact: t('new.contact.required'),
    phone: t('new.phone.invalid'),
  };
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;
  // Secours si l'e-mail ne part pas (503) : mot de passe provisoire, sous sa propre clé (autre opération).
  const [canFallBack, setCanFallBack] = useState(false);
  const fallbackKey = useRef<string | null>(null);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Outcome> => {
      const f = formRef.current;
      const m = msgRef.current;
      if (!advancedRef.current) {
        const name = f.displayName.trim();
        const email = f.email.trim();
        const phone = f.phone.trim();
        if (!name) throw fieldFailure('/display_name', m.required);
        if (!email && !phone) throw fieldFailure('/email', m.contact);
        if (phone && !PHONE.test(phone)) throw fieldFailure('/phone', m.phone);
        const payload: Record<string, string> = { display_name: name };
        if (email) payload.email = email;
        if (phone) payload.phone = phone;
        // Avec un e-mail : lien d'invitation, personne ne voit de mot de passe (ADR-375).
        if (email && !fallbackKey.current) {
          try {
            const invited = await bffPost<Invited>(
              'createStaffInvitation',
              { operator_id: operatorId },
              payload,
              { idempotencyKey },
            );
            return { kind: 'invited', invited, email };
          } catch (e) {
            if (e instanceof ApiFailure && e.status === 503) setCanFallBack(true);
            throw e;
          }
        }
        const account = await bffPost<AccountCreated>(
          'createStaffAccount',
          { operator_id: operatorId },
          payload,
          { idempotencyKey: fallbackKey.current ?? idempotencyKey },
        );
        return { kind: 'account', account };
      }
      const issuer = f.issuer.trim();
      const subject = f.subject.trim();
      const name = f.displayName.trim();
      const email = f.email.trim();
      const phone = f.phone.trim();
      if (!issuer) throw fieldFailure('/issuer', m.required);
      if (!subject) throw fieldFailure('/subject', m.required);
      if (!name) throw fieldFailure('/display_name', m.required);
      if (!email && !phone) throw fieldFailure('/email', m.contact);
      if (phone && !PHONE.test(phone)) throw fieldFailure('/phone', m.phone);
      const body: Record<string, string> = { issuer, subject, display_name: name };
      if (email) body.email = email;
      if (phone) body.phone = phone;
      const user = await bffPost<Created>('createUser', { operator_id: operatorId }, body, {
        idempotencyKey,
      });
      return { kind: 'user', user };
    },
    {
      onSuccess: (outcome) => {
        void qc.invalidateQueries({ queryKey: ['listUsers'] });
        void qc.invalidateQueries({ queryKey: ['bounded', 'listUsers'] });
        onCreatedRef.current(outcome);
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  useEffect(() => onBusy(pending), [onBusy, pending]);
  // Formulaire démonté (membre créé) : `busy` ne reste pas à vrai, Échap redevient possible sur la suite.
  useEffect(() => () => onBusy(false), [onBusy]);

  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    return failure?.reason === LOCAL ? e.message : tc('errors.VALIDATION_FAILED');
  };
  const showBanner =
    failure !== null &&
    !needsReauth &&
    !failure.fieldErrors.some((e) => FIELDS.includes(e.pointer));
  // Création du compte : textes propres au 409 (compte déjà présent) et au 503 (serveur d'identité injoignable).
  const accountMessage = (): string | null => {
    if (advanced || !failure) return null;
    if (failure.status === 409 && failure.code === 'CONFLICT_STATE')
      return t('new.account.conflict');
    if (failure.status === 503) return t('new.account.unavailable');
    return null;
  };
  const field = (
    key: keyof typeof form,
    pointer: string,
    label: string,
    extra?: { type?: string; autoFocus?: boolean },
  ) => (
    <>
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        type={extra?.type}
        autoFocus={extra?.autoFocus}
        value={form[key]}
        disabled={pending}
        aria-invalid={Boolean(fe(pointer))}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
      />
      <div role={fe(pointer) ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
        {fe(pointer) ?? ''}
      </div>
    </>
  );
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };
  return (
    <form onSubmit={onSubmit} autoComplete="off">
      <h2 className="mb-1 text-lg font-semibold">{t('new.title')}</h2>
      <p className="mb-2 text-sm text-ink2">
        {advanced ? t('new.advanced.intro') : t('new.account.intro')}
      </p>
      {field('displayName', '/display_name', t('new.displayName'), { autoFocus: true })}
      {advanced ? field('issuer', '/issuer', t('new.issuer')) : null}
      {advanced ? field('subject', '/subject', t('new.subject')) : null}
      {field('email', '/email', t('new.email'), { type: 'email' })}
      {field('phone', '/phone', t('new.phone'), { type: 'tel' })}
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {showBanner ? (
        <Banner tone="danger" className="mt-3">
          {accountMessage() ?? messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      {canFallBack ? (
        <div className="mt-3">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              fallbackKey.current ??= newIdempotencyKey();
              void submit();
            }}
          >
            {t('invite.fallback')}
          </Button>
        </div>
      ) : null}
      {canAccount && canUser ? (
        <div className="mt-3">
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => setAdvanced((a) => !a)}
          >
            {advanced ? t('new.advanced.hide') : t('new.advanced.show')}
          </Button>
        </div>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : advanced ? t('new.confirm') : t('new.account.confirm')}
        </Button>
      </div>
    </form>
  );
}
