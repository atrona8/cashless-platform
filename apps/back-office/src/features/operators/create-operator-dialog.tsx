'use client';
// Création d'un prestataire (corps `OperatorCreate`). Contrôles locaux avant l'envoi (l'API juge aussi) ; clé
// d'idempotence créée à l'ouverture par `useWrite` et gardée pour tout nouvel essai. Réponse 201 : liste
// invalidée, puis fiche du prestataire créé.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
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
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { OPERATOR_MESSAGES } from './messages';

export const COUNTRY_PATTERN = /^[A-Z]{2}$/;
const LOCAL = 'LOCAL';
type Created = Ok<'createOperator'>;

function fieldFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

export function CreateOperatorDialog({ onClose }: { onClose: () => void }) {
  const t = useT(OPERATOR_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const id = useId();
  const [legalName, setLegalName] = useState('');
  const [country, setCountry] = useState('');
  const [taxId, setTaxId] = useState('');
  const formRef = useRef({ legalName, country, taxId });
  formRef.current = { legalName, country, taxId };
  const msgRef = useRef({ name: '', country: '', tax: '' });
  msgRef.current = {
    name: t('create.legalName.invalid'),
    country: t('create.country.invalid'),
    tax: t('create.taxId.invalid'),
  };
  const root = useRef<HTMLDivElement>(null);

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<Created> => {
      const f = formRef.current;
      const m = msgRef.current;
      const name = f.legalName.trim();
      if (name.length < 1 || name.length > 200) throw fieldFailure('/legal_name', m.name);
      if (!COUNTRY_PATTERN.test(f.country)) throw fieldFailure('/country_code', m.country);
      const tax = f.taxId.trim();
      if (tax.length > 64) throw fieldFailure('/tax_id', m.tax);
      const body: Record<string, unknown> = { legal_name: name, country_code: f.country };
      if (tax) body.tax_id = tax;
      return bffPost<Created>('createOperator', {}, body, { idempotencyKey });
    },
    {
      onSuccess: (created) => {
        void qc.invalidateQueries({ queryKey: ['listOperators'] });
        onClose();
        router.push(`/${locale}/operators/${created.operator_id}`);
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  useEffect(() => {
    root.current?.querySelector<HTMLElement>('input')?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const known = ['/legal_name', '/country_code', '/tax_id'];
  const fe = (pointer: string): string | undefined => {
    const e = failure?.fieldErrors.find((x) => x.pointer === pointer);
    if (!e) return undefined;
    return failure?.reason === LOCAL ? e.message : tc('errors.VALIDATION_FAILED');
  };
  const showBanner =
    failure !== null && !needsReauth && !failure.fieldErrors.some((e) => known.includes(e.pointer));
  const err = (text: string | undefined) => (
    <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {text ?? ''}
    </div>
  );
  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (pending) return;
    void submit();
  };

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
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
          value={legalName}
          disabled={pending}
          maxLength={200}
          aria-invalid={Boolean(fe('/legal_name'))}
          onChange={(e) => setLegalName(e.target.value)}
        />
        {err(fe('/legal_name'))}
        <Label htmlFor={`${id}-country`}>{t('create.country')}</Label>
        <Input
          id={`${id}-country`}
          value={country}
          disabled={pending}
          maxLength={2}
          spellCheck={false}
          aria-describedby={`${id}-country-help`}
          aria-invalid={Boolean(fe('/country_code'))}
          onChange={(e) => setCountry(e.target.value.toUpperCase())}
        />
        <p id={`${id}-country-help`} className="mt-1 text-xs text-ink3">
          {t('create.country.help')}
        </p>
        {err(fe('/country_code'))}
        <Label htmlFor={`${id}-tax`}>{t('create.taxId')}</Label>
        <Input
          id={`${id}-tax`}
          value={taxId}
          disabled={pending}
          maxLength={64}
          aria-invalid={Boolean(fe('/tax_id'))}
          onChange={(e) => setTaxId(e.target.value)}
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
