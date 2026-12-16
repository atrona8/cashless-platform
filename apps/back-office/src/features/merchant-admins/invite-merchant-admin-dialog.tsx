'use client';
// MCH-08 : « Inviter un administrateur » (`inviteMerchantAdmin`, ADR-375, ADR-380) : nom et e-mail, un lien valable
// 72 heures est envoyé. Aucun mot de passe provisoire, aucun repli, aucun rôle dans le corps (le serveur le fixe).
import { useId, useRef, useState, type FormEvent } from 'react';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useModalFocus } from '@/components/ui/use-modal-focus';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { MERCHANT_ADMINS_MESSAGES } from './messages';

const LOCAL = 'LOCAL';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 422,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

export function InviteMerchantAdminDialog({
  merchantId,
  onClose,
  onInvited,
}: {
  merchantId: string;
  onClose: () => void;
  onInvited: (email: string) => void;
}) {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState({ displayName: '', email: '' });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ required: '', email: '' });
  msgRef.current = { required: t('invite.required'), email: t('invite.email.invalid') };
  const onInvitedRef = useRef(onInvited);
  onInvitedRef.current = onInvited;
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string) => {
      const name = formRef.current.displayName.trim();
      const email = formRef.current.email.trim();
      if (!name) throw fieldFailure('/display_name', msgRef.current.required);
      if (!email) throw fieldFailure('/email', msgRef.current.required);
      if (!EMAIL.test(email)) throw fieldFailure('/email', msgRef.current.email);
      await bffPost<unknown>(
        'inviteMerchantAdmin',
        { merchant_id: merchantId },
        { display_name: name, email },
        { idempotencyKey },
      );
      return email;
    },
    { onSuccess: (email) => onInvitedRef.current(email) },
  );
  const { pending, failure, needsReauth } = state;
  useModalFocus(root, onClose, !pending);

  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    return failure?.reason === LOCAL ? e.message : tc('errors.VALIDATION_FAILED');
  };
  const fieldLevel = failure?.fieldErrors.some((e) =>
    ['/display_name', '/email'].includes(e.pointer),
  );
  const message = (): string | null => {
    if (!failure) return null;
    if (failure.status === 409 && failure.code === 'CONFLICT_STATE') return t('invite.conflict');
    if (failure.status === 503) return t('invite.unavailable');
    return messageForFailure(failure, tc);
  };
  const field = (key: 'displayName' | 'email', pointer: string, label: string, type?: string) => (
    <>
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <Input
        id={`${id}-${key}`}
        type={type}
        autoFocus={key === 'displayName'}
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
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={t('invite.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        noValidate
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6"
      >
        <h2 className="mb-1 text-lg font-semibold">{t('invite.title')}</h2>
        <p className="mb-2 text-sm text-ink2">{t('invite.intro')}</p>
        {field('displayName', '/display_name', t('invite.name'))}
        {field('email', '/email', t('invite.email'), 'email')}
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {failure && !needsReauth && !fieldLevel ? (
          <Banner tone="danger" className="mt-3">
            {message()}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : t('invite.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
