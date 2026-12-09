'use client';
// Ajout d'un administrateur de la plateforme (`createPlatformAdmin`) : champs du contrat, erreurs par champ.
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
import { SUPERADMINS_MESSAGES } from './messages';

type Created = Ok<'createPlatformAdmin'>;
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

export function CreateAdminDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (u: Created) => void;
}) {
  const t = useT(SUPERADMINS_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    issuer: '',
    subject: '',
    displayName: '',
    email: '',
    phone: '',
  });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ required: '', contact: '', phone: '', conflict: '' });
  msgRef.current = {
    required: t('add.required'),
    contact: t('add.contact'),
    phone: t('add.phone.invalid'),
    conflict: t('add.conflict'),
  };
  const onCreatedRef = useRef(onCreated);
  onCreatedRef.current = onCreated;

  const { state, submit, reauthenticate } = useWrite(
    async (): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
      const issuer = f.issuer.trim();
      const subject = f.subject.trim();
      const name = f.displayName.trim();
      const email = f.email.trim();
      const phone = f.phone.trim();
      if (!name) throw fieldFailure('/display_name', m.required);
      if (!issuer) throw fieldFailure('/issuer', m.required);
      if (!subject) throw fieldFailure('/subject', m.required);
      if (!email && !phone) throw fieldFailure('/email', m.contact);
      if (phone && !PHONE.test(phone)) throw fieldFailure('/phone', m.phone);
      const body: Record<string, string> = { issuer, subject, display_name: name };
      if (email) body.email = email;
      if (phone) body.phone = phone;
      try {
        // Le contrat n'admet pas d'`Idempotency-Key` ici : un rejeu est un 409 (émetteur, sujet) déjà connu.
        return await bffPost<Created>('createPlatformAdmin', {}, body);
      } catch (e) {
        if (e instanceof ApiFailure && e.status === 409) throw fieldFailure('/subject', m.conflict);
        throw e;
      }
    },
    {
      onSuccess: (user) => {
        void qc.invalidateQueries({ queryKey: ['listPlatformAdmins'] });
        onCreatedRef.current(user);
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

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
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('add.title')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6">
        <form onSubmit={onSubmit} autoComplete="off">
          <h2 className="mb-1 text-lg font-semibold">{t('add.title')}</h2>
          <p className="mb-4 text-sm text-ink2">{t('add.help')}</p>
          {field('displayName', '/display_name', t('add.displayName'), { autoFocus: true })}
          {field('issuer', '/issuer', t('add.issuer'))}
          {field('subject', '/subject', t('add.subject'))}
          {field('email', '/email', t('add.email'), { type: 'email' })}
          {field('phone', '/phone', t('add.phone'), { type: 'tel' })}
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
              {pending ? tc('write.sending') : t('add.confirm')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
