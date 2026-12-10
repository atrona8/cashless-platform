'use client';
// Création d'un organisateur : raison sociale requise, pays et identifiant fiscal facultatifs. Écriture par
// `useWrite` (clé stable, réauthentification) ; les refus de champ de l'API s'affichent sous le champ.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { countryOptions } from '@/features/jurisdictions/reference-options';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import type { Ok } from '@/lib/api/types';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { ORGANIZER_MESSAGES } from './messages';

type Created = Ok<'createOrganizer'>;
const COUNTRY = /^[A-Z]{2}$/;
const LOCAL = 'LOCAL';
const FIELDS = ['/legal_name', '/country_code', '/tax_id'];

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

export function CreateOrganizerDialog({
  operatorId,
  onDone,
  onClose,
}: {
  operatorId: string;
  onDone: (created: Created) => void;
  onClose: () => void;
}) {
  const t = useT(ORGANIZER_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const id = useId();
  const qc = useQueryClient();
  const [form, setForm] = useState({ legalName: '', country: '', taxId: '' });
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ name: '', country: '', tax: '' });
  msgRef.current = {
    name: t('create.legalName.invalid'),
    country: t('create.country.invalid'),
    tax: t('create.taxId.invalid'),
  };
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
      const name = f.legalName.trim();
      const country = f.country.trim();
      const tax = f.taxId.trim();
      if (name.length < 1 || name.length > 200) throw fieldFailure('/legal_name', m.name);
      if (country && !COUNTRY.test(country)) throw fieldFailure('/country_code', m.country);
      if (tax.length > 64) throw fieldFailure('/tax_id', m.tax);
      const body: Record<string, string> = { legal_name: name };
      if (country) body.country_code = country;
      if (tax) body.tax_id = tax;
      return bffPost<Created>('createOrganizer', { operator_id: operatorId }, body, {
        idempotencyKey,
      });
    },
    {
      onSuccess: (created) => {
        void qc.invalidateQueries({ queryKey: ['listOrganizers'] });
        onDoneRef.current(created);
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
  const err = (text: string | undefined) => (
    <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {text ?? ''}
    </div>
  );
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (!pending) void submit();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
    >
      <form
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-r2 bg-surface p-6"
        onSubmit={onSubmit}
        autoComplete="off"
      >
        <h2 id={`${id}-title`} className="mb-3 text-lg font-semibold">
          {t('create.title')}
        </h2>
        <Label htmlFor={`${id}-name`}>{t('create.legalName')}</Label>
        <Input
          id={`${id}-name`}
          value={form.legalName}
          disabled={pending}
          autoFocus
          aria-invalid={Boolean(fe('/legal_name'))}
          onChange={(e) => setForm((f) => ({ ...f, legalName: e.target.value }))}
        />
        {err(fe('/legal_name'))}
        <Combobox
          id={`${id}-country`}
          label={t('create.country')}
          options={countryOptions(locale)}
          value={form.country || null}
          onChange={(v) => setForm((f) => ({ ...f, country: v ?? '' }))}
          disabled={pending}
          emptyText={t('combo.empty')}
        />
        {err(fe('/country_code'))}
        <Label htmlFor={`${id}-tax`}>{t('create.taxId')}</Label>
        <Input
          id={`${id}-tax`}
          value={form.taxId}
          disabled={pending}
          aria-invalid={Boolean(fe('/tax_id'))}
          onChange={(e) => setForm((f) => ({ ...f, taxId: e.target.value }))}
        />
        {err(fe('/tax_id'))}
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
            {tc('write.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? tc('write.sending') : t('create.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
