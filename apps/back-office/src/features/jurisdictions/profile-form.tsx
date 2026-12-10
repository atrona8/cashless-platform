'use client';
// Formulaire des champs typés d'un profil : nouvelle version (préremplie, `rules` repris à l'identique) ou
// profil d'un nouveau pays (`rules: {}`). Aucun champ ne permet de saisir `rules`. Plafonds en unités mineures.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { parseIsoDate } from '@/features/kyc/kyc-form';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { JURISDICTION_MESSAGES, enumLabel } from './messages';
import { countryOptions } from './reference-options';
import {
  LIMIT_FIELDS,
  createProfile,
  createVersion,
  type LimitField,
  type Profile,
  type ProfileBody,
  type WriteResult,
} from './profile-write';

const COUNTRY = /^[A-Z]{2}$/;
const AMOUNT = /^(0|[1-9][0-9]{0,17})$/;
const BREAKAGE = ['ORGANIZER', 'OPERATOR', 'LEGAL_ACCOUNT'] as const;
type Breakage = (typeof BREAKAGE)[number];

const LABELS: Record<LimitField, string> = {
  max_wallet_balance: 'field.maxWalletBalance',
  kyc_threshold: 'field.kycThreshold',
  unidentified_max_balance: 'field.unidentifiedMaxBalance',
  unidentified_monthly_limit: 'field.unidentifiedMonthlyLimit',
  identified_monthly_limit: 'field.identifiedMonthlyLimit',
};

export interface FormValues {
  country: string;
  validFrom: string;
  breakage: Breakage;
  limits: Record<LimitField, string>;
}

/**
 * Corps envoyé. `rules` vient de l'appelant, jamais d'une saisie. Plafond vide : `null` (aucun plafond) pour une
 * nouvelle version, champ omis (valeur provisoire du contrat) pour un nouveau pays.
 */
export function buildBody(
  mode: 'version' | 'create',
  v: FormValues,
  rules: Record<string, unknown>,
): ProfileBody {
  const body: ProfileBody = { valid_from: v.validFrom, breakage_destination: v.breakage, rules };
  if (mode === 'create') body.country_code = v.country;
  for (const f of LIMIT_FIELDS) {
    const raw = v.limits[f];
    if (raw !== '') body[f] = Number(raw);
    else if (mode === 'version') body[f] = null;
  }
  return body;
}

const blank = (): Record<LimitField, string> => ({
  max_wallet_balance: '',
  kyc_threshold: '',
  unidentified_max_balance: '',
  unidentified_monthly_limit: '',
  identified_monthly_limit: '',
});

function initial(p?: Profile): FormValues {
  const limits = blank();
  if (p) for (const f of LIMIT_FIELDS) limits[f] = p[f] == null ? '' : String(p[f]);
  return {
    country: p?.country_code ?? '',
    validFrom: '',
    breakage: (p?.breakage_destination as Breakage | undefined) ?? 'ORGANIZER',
    limits,
  };
}

type Key = 'country' | 'validFrom' | LimitField;
const POINTERS: Record<string, Key> = {
  '/country_code': 'country',
  '/valid_from': 'validFrom',
  ...Object.fromEntries(LIMIT_FIELDS.map((f) => [`/${f}`, f])),
};

export function ProfileForm({
  mode,
  current,
  onClose,
  onDone,
  onConflict,
}: {
  mode: 'version' | 'create';
  /** Version en vigueur : source des valeurs préremplies et de `rules` (nouvelle version seulement). */
  current?: Profile;
  onClose: () => void;
  onDone: (r: WriteResult) => void;
  onConflict?: () => void;
}) {
  const t = useT(JURISDICTION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const [values, setValues] = useState<FormValues>(() =>
    initial(mode === 'version' ? current : undefined),
  );
  const [local, setLocal] = useState<Partial<Record<Key, string>>>({});
  const ref = useRef(values);
  ref.current = values;
  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) => {
      const body = buildBody(mode, ref.current, mode === 'version' ? current!.rules : {});
      return mode === 'version'
        ? createVersion(current!.profile_id, body, idempotencyKey)
        : createProfile(body, idempotencyKey);
    },
    { onSuccess: onDone },
  );
  const { pending, failure, needsReauth } = state;
  const conflict = failure?.status === 409;
  useEffect(() => {
    if (conflict) onConflict?.();
  }, [conflict, onConflict]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, pending]);

  const set = (patch: Partial<FormValues>) => setValues((v) => ({ ...v, ...patch }));

  function validate(): Partial<Record<Key, string>> {
    const e: Partial<Record<Key, string>> = {};
    if (mode === 'create' && !COUNTRY.test(values.country)) e.country = t('invalid.country');
    if (!parseIsoDate(values.validFrom)) e.validFrom = t('invalid.validFrom');
    for (const f of LIMIT_FIELDS) {
      const raw = values.limits[f];
      if (raw !== '' && (!AMOUNT.test(raw) || !Number.isSafeInteger(Number(raw)))) {
        e[f] = t('invalid.amount');
      }
    }
    return e;
  }

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    const e = validate();
    setLocal(e);
    if (Object.keys(e).length > 0) return;
    await submit();
  }

  const apiField = (k: Key): string | undefined =>
    failure?.fieldErrors.find((f) => POINTERS[f.pointer] === k)?.message;
  const fieldError = (k: Key): string | undefined => local[k] ?? apiField(k);
  const hasFieldError = failure?.fieldErrors.some((f) => POINTERS[f.pointer] !== undefined);
  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    if (failure.status === 403) banner = t('error.forbidden');
    else if (failure.status === 409) banner = t('error.conflict');
    else banner = messageForFailure(failure, tc);
  }
  const err = (k: Key) => (
    <div role={fieldError(k) ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {fieldError(k) ?? ''}
    </div>
  );
  const p = mode === 'version' ? 'version' : 'create';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="jur-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-scrim p-4"
    >
      <form
        noValidate
        autoComplete="off"
        className="w-full max-w-lg rounded-r2 bg-surface p-6"
        onSubmit={(ev) => void onSubmit(ev)}
      >
        <h2 id="jur-title" className="mb-1 text-lg font-semibold">
          {t(`${p}.title`)}
        </h2>
        <p className="mb-4 text-sm text-ink2">
          {t(mode === 'version' ? 'version.help' : 'create.help')}
        </p>
        <div className="space-y-3">
          {mode === 'create' ? (
            <div>
              <Combobox
                id="jur-country"
                label={t('field.country')}
                options={countryOptions(locale)}
                value={values.country || null}
                onChange={(v) => set({ country: v ?? '' })}
                required
                disabled={pending}
                emptyText={t('combo.empty')}
              />
              {err('country')}
            </div>
          ) : null}
          <div>
            <DateField
              id="jur-from"
              label={t('field.validFrom')}
              value={values.validFrom || null}
              onChange={(v) => set({ validFrom: v ?? '' })}
            />
            {err('validFrom')}
          </div>
          <div>
            <Label htmlFor="jur-breakage">{t('field.breakage')}</Label>
            <select
              id="jur-breakage"
              value={values.breakage}
              disabled={pending}
              onChange={(e) => set({ breakage: e.target.value as Breakage })}
              className="flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
            >
              {BREAKAGE.map((b) => (
                <option key={b} value={b}>
                  {enumLabel(t, 'breakage', b)}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-ink3">{t(`${p}.limitsHint`)}</p>
          {LIMIT_FIELDS.map((f) => (
            <div key={f}>
              <Label htmlFor={`jur-${f}`}>
                {t(LABELS[f])} ({t('unit.minor')})
              </Label>
              <Input
                id={`jur-${f}`}
                value={values.limits[f]}
                inputMode="numeric"
                disabled={pending}
                onChange={(e) =>
                  setValues((v) => ({ ...v, limits: { ...v.limits, [f]: e.target.value.trim() } }))
                }
              />
              {err(f)}
            </div>
          ))}
          {mode === 'create' ? <p className="text-sm text-ink2">{t('create.rules')}</p> : null}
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
            {t('version.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? t('version.sending') : t(`${p}.confirm`)}
          </Button>
        </div>
      </form>
    </div>
  );
}
