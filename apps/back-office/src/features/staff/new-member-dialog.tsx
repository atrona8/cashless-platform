'use client';
// Nouveau membre (ORG-12) : `createUser` puis, dans le même dialogue, `grantRole` (créer ne donne aucun rôle).
// Aucun code d'activation : l'API n'en rend pas (il viendra avec la connexion du personnel, mission E).
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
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
import { GrantRoleForm } from './grant-role-dialog';
import { STAFF_MESSAGES } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type Created = Ok<'createUser'>;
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

export function NewMemberDialog({ onClose }: { onClose: () => void }) {
  const t = useT(STAFF_MESSAGES);
  const [created, setCreated] = useState<Created | null>(null);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useModalFocus(root, onClose, !busy);
  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={t('new.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        {created ? (
          <>
            <Banner tone="success" className="mb-4">
              {t('new.created', { name: created.display_name })}
            </Banner>
            <GrantRoleForm
              userId={created.user_id}
              heading={t('grant.title', { name: created.display_name })}
              cancelLabel={t('grant.later')}
              onDone={onClose}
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

function CreateForm({
  onCreated,
  onClose,
  onBusy,
}: {
  onCreated: (u: Created) => void;
  onClose: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useT(STAFF_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const { operatorId } = useStaff();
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

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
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
      return bffPost<Created>('createUser', { operator_id: operatorId }, body, { idempotencyKey });
    },
    {
      onSuccess: (user) => {
        void qc.invalidateQueries({ queryKey: ['listUsers'] });
        onCreatedRef.current(user);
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
      <p className="mb-4 text-sm text-ink2">{t('new.help')}</p>
      {field('displayName', '/display_name', t('new.displayName'), { autoFocus: true })}
      {field('issuer', '/issuer', t('new.issuer'))}
      {field('subject', '/subject', t('new.subject'))}
      {field('email', '/email', t('new.email'), { type: 'email' })}
      {field('phone', '/phone', t('new.phone'), { type: 'tel' })}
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
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : t('new.confirm')}
        </Button>
      </div>
    </form>
  );
}
