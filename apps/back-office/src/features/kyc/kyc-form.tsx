'use client';
// Formulaire d'identification. Les données de la pièce (type, pays, derniers caractères, expiration) sont des
// données personnelles : état local du formulaire seulement, envoyées dans le corps de l'appel, jamais dans
// l'URL, la console, un stockage du navigateur ni une clé de requête. Vidées dès la réponse. À faire relire.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { createKyc, type KycCreated } from './use-kyc-write';
import { KYC_MESSAGES } from './messages';

export const ID_TYPES = [
  'NATIONAL_ID',
  'PASSPORT',
  'RESIDENCE_PERMIT',
  'DRIVING_LICENCE',
  'OTHER',
] as const;
type IdType = (typeof ID_TYPES)[number];

const COUNTRY = /^[A-Z]{2}$/;
const LAST4 = /^[0-9A-Z]{1,4}$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Date AAAA-MM-JJ réelle (le 31 février est refusé). */
export function parseIsoDate(v: string): Date | undefined {
  const m = DATE.exec(v);
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === v ? d : undefined;
}

type FieldKey = 'idType' | 'idCountry' | 'idLast4' | 'idExpiresOn';
const POINTERS: Record<string, FieldKey> = {
  '/id_type': 'idType',
  '/id_country': 'idCountry',
  '/id_last4': 'idLast4',
  '/id_expires_on': 'idExpiresOn',
};

export function KycForm({
  walletId,
  onClose,
  onDone,
}: {
  walletId: string;
  onClose: () => void;
  onDone: (created: KycCreated) => void;
}) {
  const t = useT(KYC_MESSAGES);
  const tc = useCommonT();
  const [idType, setIdType] = useState<IdType | ''>('');
  const [idCountry, setIdCountry] = useState('');
  const [idLast4, setIdLast4] = useState('');
  const [idExpiresOn, setIdExpiresOn] = useState('');
  const [local, setLocal] = useState<Partial<Record<FieldKey, string>>>({});
  const values = useRef({ idType, idCountry, idLast4, idExpiresOn });
  values.current = { idType, idCountry, idLast4, idExpiresOn };
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) => {
      const v = values.current;
      return createKyc(
        {
          wallet_id: walletId,
          id_type: v.idType as IdType,
          id_country: v.idCountry,
          id_last4: v.idLast4,
          id_expires_on: v.idExpiresOn,
        },
        idempotencyKey,
      );
    },
    {
      onSuccess: (created) => {
        // Champs vidés dès la réponse.
        setIdType('');
        setIdCountry('');
        setIdLast4('');
        setIdExpiresOn('');
        onDone(created);
      },
    },
  );
  const { pending, failure, needsReauth } = state;

  // Échap ferme (sauf pendant l'envoi).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const expiry = parseIsoDate(idExpiresOn);
  const expired = expiry !== undefined && expiry.getTime() < Date.now() - 86_400_000;

  function validate(): Partial<Record<FieldKey, string>> {
    const e: Partial<Record<FieldKey, string>> = {};
    if (idType === '') e.idType = t('invalid.idType');
    if (!COUNTRY.test(idCountry)) e.idCountry = t('invalid.idCountry');
    if (!LAST4.test(idLast4)) e.idLast4 = t('invalid.idLast4');
    if (!expiry) e.idExpiresOn = t('invalid.idExpiresOn');
    return e;
  }

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    const e = validate();
    setLocal(e);
    if (Object.keys(e).length > 0) return; // aucun appel
    await submit();
  }

  const apiField = (k: FieldKey): string | undefined =>
    failure?.fieldErrors.find((f) => POINTERS[f.pointer] === k)?.message;
  const fieldError = (k: FieldKey): string | undefined => local[k] ?? apiField(k);
  const hasFieldError = failure?.fieldErrors.some((f) => POINTERS[f.pointer] !== undefined);

  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    if (failure.code === 'ACCOUNT_REQUIRED') banner = t('error.accountRequired');
    else if (failure.status === 403) banner = t('error.forbidden');
    else banner = messageForFailure(failure, tc);
  }

  const err = (k: FieldKey) => (
    <div role={fieldError(k) ? 'alert' : undefined} className="mt-1 text-xs text-red-700">
      {fieldError(k) ?? ''}
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kyc-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <form
        noValidate
        autoComplete="off"
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg"
        onSubmit={(ev) => void onSubmit(ev)}
      >
        <h2 id="kyc-title" className="mb-1 text-lg font-semibold">
          {t('identify.title')}
        </h2>
        <p className="mb-4 text-sm text-slate-600">{t('identify.help')}</p>
        <div className="space-y-3">
          <div>
            <Label htmlFor="kyc-type">{t('field.idType')}</Label>
            <select
              id="kyc-type"
              value={idType}
              disabled={pending}
              onChange={(e) => setIdType(e.target.value as IdType | '')}
              className="flex h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="" />
              {ID_TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(`idType.${x}`)}
                </option>
              ))}
            </select>
            {err('idType')}
          </div>
          <div>
            <Label htmlFor="kyc-country">{t('field.idCountry')}</Label>
            <Input
              id="kyc-country"
              value={idCountry}
              maxLength={2}
              autoComplete="off"
              disabled={pending}
              onChange={(e) => setIdCountry(e.target.value.toUpperCase().slice(0, 2))}
            />
            {err('idCountry')}
          </div>
          <div>
            <Label htmlFor="kyc-last4">{t('field.idLast4')}</Label>
            <Input
              id="kyc-last4"
              value={idLast4}
              maxLength={4}
              autoComplete="off"
              inputMode="text"
              disabled={pending}
              onChange={(e) => setIdLast4(e.target.value.toUpperCase().slice(0, 4))}
            />
            {err('idLast4')}
          </div>
          <div>
            <Label htmlFor="kyc-expires">{t('field.idExpiresOn')}</Label>
            <Input
              id="kyc-expires"
              value={idExpiresOn}
              placeholder="2030-12-31"
              autoComplete="off"
              disabled={pending}
              onChange={(e) => setIdExpiresOn(e.target.value.trim())}
            />
            {err('idExpiresOn')}
            {expired ? (
              <Banner tone="warn" className="mt-2">
                {t('warn.expired')}
              </Banner>
            ) : null}
          </div>
        </div>
        {needsReauth ? (
          <div className="mt-3">
            <ReauthPrompt onReauthenticate={reauthenticate} />
          </div>
        ) : null}
        {banner ? (
          <Banner tone="danger" className="mt-3">
            {banner}
          </Banner>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t('identify.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('identify.sending') : t('identify.confirm')}
          </Button>
        </div>
      </form>
    </div>
  );
}
