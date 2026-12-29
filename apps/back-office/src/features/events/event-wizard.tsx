'use client';
// Assistant de création d'un événement (ORG-02). Saisies gardées en état local seulement : aucun brouillon dans
// le stockage du navigateur. Écriture par `useWrite` (clé d'idempotence gardée pour tous les essais).
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { OrganizerOnly } from '@/components/organizer-only';
import { PageHeader } from '@/components/page-header';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { isDefinitiveRefusal } from '@/lib/api/refusal';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { contractLabel, jurisdictionLabel } from './reference-choices';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { currencyOptions, timezoneOptions } from '@/features/jurisdictions/reference-options';
import { eventsMessages } from './messages';
import { localToUtcIso } from './zoned';

const FUNDS = ['ORGANIZER', 'OPERATOR', 'THIRD_PARTY'] as const;
const IDENTITY = ['ANONYMOUS_ALLOWED', 'ACCOUNT_REQUIRED'] as const;
const ACTIVATION = ['DESK', 'SELF_APP', 'FIRST_TOPUP'] as const;
const LOST = ['END_OF_LIFE', 'REACTIVATE'] as const;

type FieldKey =
  | 'name'
  | 'currency'
  | 'timezone'
  | 'jurisdiction_id'
  | 'funds_holder'
  | 'funds_holder_party_id'
  | 'starts_at'
  | 'ends_at'
  | 'contract_id'
  | 'identity_mode'
  | 'activation_modes'
  | 'lost_media_policy'
  | 'deposit_cash_return_single_max'
  | 'reversal_window_minutes';

const STEP_OF: Record<FieldKey, 0 | 1> = {
  name: 0,
  currency: 0,
  timezone: 0,
  jurisdiction_id: 0,
  funds_holder: 0,
  funds_holder_party_id: 0,
  starts_at: 1,
  ends_at: 1,
  contract_id: 1,
  identity_mode: 1,
  activation_modes: 1,
  lost_media_policy: 1,
  deposit_cash_return_single_max: 1,
  reversal_window_minutes: 1,
};

interface Form {
  name: string;
  currency: string;
  timezone: string;
  jurisdiction_id: string;
  funds_holder: string;
  funds_holder_party_id: string;
  starts_at: string;
  ends_at: string;
  contract_id: string;
  identity_mode: string;
  activation_modes: string[];
  lost_media_policy: string;
  deposit_cash_return_single_max: string;
  reversal_window_minutes: string;
}

const EMPTY: Form = {
  name: '',
  currency: '',
  timezone: '',
  jurisdiction_id: '',
  funds_holder: '',
  funds_holder_party_id: '',
  starts_at: '',
  ends_at: '',
  contract_id: '',
  identity_mode: '',
  activation_modes: [],
  lost_media_policy: '',
  deposit_cash_return_single_max: '',
  reversal_window_minutes: '',
};

const SELECT =
  'flex h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-ink';

function validZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Corps de `createEvent` : les champs facultatifs vides sont omis (valeurs par défaut du contrat). */
export function buildBody(f: Form, organizerId: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    organizer_id: organizerId,
    name: f.name.trim(),
    currency: f.currency,
    timezone: f.timezone.trim(),
    jurisdiction_id: f.jurisdiction_id,
    funds_holder: f.funds_holder,
  };
  if (f.funds_holder === 'THIRD_PARTY' && f.funds_holder_party_id.trim() !== '')
    body.funds_holder_party_id = f.funds_holder_party_id.trim();
  const starts = localToUtcIso(f.starts_at, f.timezone.trim());
  const ends = localToUtcIso(f.ends_at, f.timezone.trim());
  if (starts) body.starts_at = starts;
  if (ends) body.ends_at = ends;
  if (f.contract_id) body.contract_id = f.contract_id;
  if (f.identity_mode) body.identity_mode = f.identity_mode;
  if (f.activation_modes.length > 0) body.activation_modes = f.activation_modes;
  if (f.lost_media_policy) body.lost_media_policy = f.lost_media_policy;
  if (f.deposit_cash_return_single_max !== '')
    body.deposit_cash_return_single_max = Number(f.deposit_cash_return_single_max);
  if (f.reversal_window_minutes !== '')
    body.reversal_window_minutes = Number(f.reversal_window_minutes);
  return body;
}

export function EventWizard() {
  return (
    <RequireOperation op="createEvent">
      <OrganizerOnly>
        <WizardBody />
      </OrganizerOnly>
    </RequireOperation>
  );
}

function WizardBody() {
  const t = useT(eventsMessages);
  const { profile } = useStaff();
  const organizerId =
    profile.assignments.find((a) => a.role === 'ORGANIZER_ADMIN' && a.scope_type === 'ORGANIZER')
      ?.scope_id ?? '';
  if (organizerId === '') {
    return (
      <>
        <PageHeader title={t('wizard.title')} />
        <Banner tone="warn">{t('wizard.noOrganizer')}</Banner>
      </>
    );
  }
  return <Wizard organizerId={organizerId} />;
}

function fieldKeysOf(f: ApiFailure): FieldKey[] {
  const keys: FieldKey[] = [];
  for (const fe of f.fieldErrors)
    keys.push(fe.pointer.replace(/^\//, '').split('/')[0] as FieldKey);
  for (const v of f.violations) keys.push(v.field as FieldKey);
  return keys.filter((k) => k in STEP_OF);
}

/** Parent : garde la saisie, l'étape et le refus ; remonte l'enfant qui porte `useWrite` après un 4xx définitif. */
function Wizard({ organizerId }: { organizerId: string }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [step, setStep] = useState<0 | 1>(0);
  const [attempt, setAttempt] = useState(0);
  const [kept, setKept] = useState<ApiFailure | null>(null);
  return (
    <WizardForm
      key={attempt}
      organizerId={organizerId}
      form={form}
      setForm={setForm}
      step={step}
      setStep={setStep}
      kept={kept}
      onSubmitStart={() => setKept(null)}
      onDefinitive={(f) => {
        const first = fieldKeysOf(f)[0];
        if (first !== undefined) setStep(STEP_OF[first]);
        setKept(f);
        setAttempt((a) => a + 1);
      }}
    />
  );
}

type Jurisdiction = Ok<'getJurisdictionProfile'>;
type ContractRow = Ok<'listOrganizerContracts'>['data'][number];

function WizardForm({
  organizerId,
  form,
  setForm,
  step,
  setStep,
  kept,
  onSubmitStart,
  onDefinitive,
}: {
  organizerId: string;
  form: Form;
  setForm: (updater: (f: Form) => Form) => void;
  step: 0 | 1;
  setStep: (s: 0 | 1) => void;
  kept: ApiFailure | null;
  onSubmitStart: () => void;
  onDefinitive: (f: ApiFailure) => void;
}) {
  const t = useT(eventsMessages);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const { operatorId, can } = useStaff();
  const [local, setLocal] = useState<Partial<Record<FieldKey, string>>>({});
  const values = useRef(form);
  values.current = form;

  const jurisdictions = useCursorList<Jurisdiction>('listJurisdictionProfiles', {}, { limit: 100 });
  const contracts = useCursorList<ContractRow>(
    'listOrganizerContracts',
    { operator_id: operatorId, organizer_id: organizerId },
    { limit: 100 },
  );

  const { state, submit, reauthenticate } = useWrite(
    (idempotencyKey) =>
      bffPost<Ok<'createEvent'>>(
        'createEvent',
        { operator_id: operatorId },
        buildBody(values.current, organizerId),
        { idempotencyKey },
      ),
    {
      onSuccess: (created) => {
        const id = (created as { event_id?: string }).event_id;
        if (id) router.push(`/${locale}/events/${encodeURIComponent(id)}`);
      },
    },
  );
  const { pending, needsReauth } = state;
  const failure = state.failure ?? kept;
  const ownFailure = state.failure;
  const reported = useRef<ApiFailure | null>(null);
  useEffect(() => {
    if (ownFailure && reported.current !== ownFailure && isDefinitiveRefusal(ownFailure)) {
      reported.current = ownFailure;
      onDefinitive(ownFailure);
    }
  }, [ownFailure, onDefinitive]);

  const set = <K extends keyof Form>(k: K, v: Form[K]): void => setForm((f) => ({ ...f, [k]: v }));

  const apiErrors: Partial<Record<FieldKey, string>> = {};
  for (const fe of failure?.fieldErrors ?? []) {
    const k = fe.pointer.replace(/^\//, '').split('/')[0] as FieldKey;
    if (k in STEP_OF) apiErrors[k] ??= fe.message;
  }
  for (const v of failure?.violations ?? []) {
    const k = v.field as FieldKey;
    if (k in STEP_OF) apiErrors[k] ??= t('invalid.violation', { limit: String(v.limit ?? '') });
  }
  const shownStep = step;
  const hasFieldError = Object.keys(apiErrors).length > 0;
  const errorOf = (k: FieldKey): string | undefined => local[k] ?? apiErrors[k];

  function validate(which: 0 | 1): Partial<Record<FieldKey, string>> {
    const e: Partial<Record<FieldKey, string>> = {};
    const f = form;
    if (which === 0) {
      if (f.name.trim().length < 1 || f.name.trim().length > 200) e.name = t('invalid.name');
      if (!/^[A-Z]{3}$/.test(f.currency)) e.currency = t('invalid.currency');
      if (f.timezone.trim() === '') e.timezone = t('invalid.required');
      else if (!validZone(f.timezone.trim())) e.timezone = t('invalid.timezone');
      if (f.jurisdiction_id === '') e.jurisdiction_id = t('invalid.required');
      if (f.funds_holder === '') e.funds_holder = t('invalid.required');
    } else {
      const starts = localToUtcIso(f.starts_at, f.timezone.trim());
      const ends = localToUtcIso(f.ends_at, f.timezone.trim());
      if (starts && ends && ends <= starts) e.ends_at = t('invalid.dates');
      if (
        f.deposit_cash_return_single_max !== '' &&
        !/^\d+$/.test(f.deposit_cash_return_single_max)
      )
        e.deposit_cash_return_single_max = t('invalid.integer');
      if (
        f.reversal_window_minutes !== '' &&
        !(/^\d+$/.test(f.reversal_window_minutes) && Number(f.reversal_window_minutes) <= 60)
      )
        e.reversal_window_minutes = t('invalid.reversal');
    }
    return e;
  }

  function next(): void {
    const e = validate(0);
    setLocal(e);
    if (Object.keys(e).length === 0) setStep(1);
  }

  async function onSubmit(ev: FormEvent): Promise<void> {
    ev.preventDefault();
    if (pending) return;
    if (shownStep === 0) {
      next();
      return;
    }
    const e = { ...validate(0), ...validate(1) };
    setLocal(e);
    const first = (Object.keys(e) as FieldKey[])[0];
    if (first) {
      setStep(STEP_OF[first]);
      return;
    }
    onSubmitStart();
    await submit();
    // Un refus sous un champ ramène à l'étape de ce champ, saisies conservées.
  }

  let banner: string | undefined;
  if (failure && !needsReauth && !hasFieldError) {
    // Un 422 sans champ : le plafond du profil sous les frais et la caution, entre autres (ADR-441).
    if (failure.status === 403) banner = t('error.forbidden');
    else if (failure.status === 422) banner = t('error.profileRefused');
    else banner = messageForFailure(failure, tc);
  }

  const err = (k: FieldKey) => (
    <div role={errorOf(k) ? 'alert' : undefined} className="mt-1 text-xs text-red">
      {errorOf(k) ?? ''}
    </div>
  );
  const currencyChoices = useMemo(() => currencyOptions(locale), [locale]);
  const zoneChoices = useMemo(() => timezoneOptions(), []);
  const jurisdictionChoices = jurisdictions.items.map((j) => ({
    value: j.profile_id,
    label: jurisdictionLabel(j, t, locale),
  }));
  const contractChoices = contracts.items.map((c) => ({
    value: c.contract_id,
    label: contractLabel(c, t, locale),
  }));
  const listFailed = jurisdictions.error || (can('listOrganizerContracts') && contracts.error);

  return (
    <>
      <PageHeader
        back={{ href: `/${locale}/events`, label: t('wizard.back') }}
        title={t('wizard.title')}
        subtitle={t('wizard.step', {
          n: shownStep + 1,
          name: t(shownStep === 0 ? 'wizard.step1' : 'wizard.step2'),
        })}
      />
      {listFailed ? (
        <Banner tone="warn" className="mb-4">
          {t('wizard.loadError')}
        </Banner>
      ) : null}
      <form
        noValidate
        autoComplete="off"
        className="max-w-xl space-y-4"
        onSubmit={(ev) => void onSubmit(ev)}
      >
        <div className={shownStep === 0 ? 'space-y-4' : 'hidden'}>
          <div>
            <Label htmlFor="ev-name">{t('field.name')}</Label>
            <Input
              id="ev-name"
              value={form.name}
              maxLength={200}
              disabled={pending}
              onChange={(e) => set('name', e.target.value)}
            />
            {err('name')}
          </div>
          <div>
            <Combobox
              id="ev-currency"
              label={t('field.currency')}
              options={currencyChoices}
              value={form.currency || null}
              onChange={(v) => set('currency', v ?? '')}
              placeholder={t('wizard.choose')}
              emptyText={t('combo.empty')}
              disabled={pending}
            />
            {err('currency')}
          </div>
          <div>
            <Combobox
              id="ev-timezone"
              label={t('field.timezone')}
              options={zoneChoices}
              value={form.timezone || null}
              onChange={(v) => set('timezone', v ?? '')}
              placeholder={t('wizard.choose')}
              emptyText={t('combo.empty')}
              disabled={pending}
            />
            {err('timezone')}
          </div>
          <div>
            <Combobox
              id="ev-jurisdiction"
              label={t('field.jurisdiction_id')}
              options={jurisdictionChoices}
              value={form.jurisdiction_id || null}
              onChange={(v) => set('jurisdiction_id', v ?? '')}
              placeholder={t('wizard.choose')}
              emptyText={t('combo.empty')}
              loading={jurisdictions.loading && jurisdictions.items.length === 0}
              disabled={pending}
            />
            {err('jurisdiction_id')}
          </div>
          <div>
            <Label htmlFor="ev-funds">{t('field.funds_holder')}</Label>
            <select
              id="ev-funds"
              className={SELECT}
              value={form.funds_holder}
              disabled={pending}
              onChange={(e) => set('funds_holder', e.target.value)}
            >
              <option value="">{t('wizard.choose')}</option>
              {FUNDS.map((x) => (
                <option key={x} value={x}>
                  {t(`funds.${x}`)}
                </option>
              ))}
            </select>
            {err('funds_holder')}
          </div>
          {form.funds_holder === 'THIRD_PARTY' ? (
            <div>
              <Label htmlFor="ev-party">{t('field.funds_holder_party_id')}</Label>
              <Input
                id="ev-party"
                value={form.funds_holder_party_id}
                disabled={pending}
                onChange={(e) => set('funds_holder_party_id', e.target.value)}
              />
              {err('funds_holder_party_id')}
            </div>
          ) : null}
        </div>

        <div className={shownStep === 1 ? 'space-y-4' : 'hidden'}>
          <p className="text-sm text-ink2">{t('wizard.optional')}</p>
          <div>
            <DateField
              id="ev-starts"
              kind="datetime"
              label={t('field.starts_at')}
              value={form.starts_at || null}
              onChange={(v) => set('starts_at', v ?? '')}
              error={errorOf('starts_at') ?? null}
            />
          </div>
          <div>
            <DateField
              id="ev-ends"
              kind="datetime"
              label={t('field.ends_at')}
              value={form.ends_at || null}
              onChange={(v) => set('ends_at', v ?? '')}
              error={errorOf('ends_at') ?? null}
            />
          </div>
          <div>
            <Combobox
              id="ev-contract"
              label={t('field.contract_id')}
              options={contractChoices}
              value={form.contract_id || null}
              onChange={(v) => set('contract_id', v ?? '')}
              placeholder={t('wizard.choose')}
              emptyText={t('combo.empty')}
              loading={contracts.loading && contracts.items.length === 0}
              disabled={pending}
            />
            {err('contract_id')}
          </div>
          <div>
            <Label htmlFor="ev-identity">{t('field.identity_mode')}</Label>
            <select
              id="ev-identity"
              className={SELECT}
              value={form.identity_mode}
              disabled={pending}
              onChange={(e) => set('identity_mode', e.target.value)}
            >
              <option value="">{t('wizard.choose')}</option>
              {IDENTITY.map((x) => (
                <option key={x} value={x}>
                  {t(`identity.${x}`)}
                </option>
              ))}
            </select>
            {err('identity_mode')}
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-ink">{t('field.activation_modes')}</legend>
            <div className="mt-1 flex flex-wrap gap-4">
              {ACTIVATION.map((x) => (
                <label key={x} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.activation_modes.includes(x)}
                    disabled={pending}
                    onChange={(e) =>
                      set(
                        'activation_modes',
                        e.target.checked
                          ? [...form.activation_modes, x]
                          : form.activation_modes.filter((m) => m !== x),
                      )
                    }
                  />
                  {t(`activation.${x}`)}
                </label>
              ))}
            </div>
            {err('activation_modes')}
          </fieldset>
          <div>
            <Label htmlFor="ev-lost">{t('field.lost_media_policy')}</Label>
            <select
              id="ev-lost"
              className={SELECT}
              value={form.lost_media_policy}
              disabled={pending}
              onChange={(e) => set('lost_media_policy', e.target.value)}
            >
              <option value="">{t('wizard.choose')}</option>
              {LOST.map((x) => (
                <option key={x} value={x}>
                  {t(`lost.${x}`)}
                </option>
              ))}
            </select>
            {err('lost_media_policy')}
          </div>
          <div>
            <Label htmlFor="ev-cash">{t('field.deposit_cash_return_single_max')}</Label>
            <Input
              id="ev-cash"
              inputMode="numeric"
              value={form.deposit_cash_return_single_max}
              disabled={pending}
              onChange={(e) => set('deposit_cash_return_single_max', e.target.value.trim())}
            />
            {err('deposit_cash_return_single_max')}
          </div>
          <div>
            <Label htmlFor="ev-reversal">{t('field.reversal_window_minutes')}</Label>
            <Input
              id="ev-reversal"
              inputMode="numeric"
              value={form.reversal_window_minutes}
              disabled={pending}
              onChange={(e) => set('reversal_window_minutes', e.target.value.trim())}
            />
            {err('reversal_window_minutes')}
          </div>
        </div>

        {needsReauth ? <ReauthPrompt onReauthenticate={reauthenticate} /> : null}
        {banner ? <Banner tone="danger">{banner}</Banner> : null}
        <div className="flex gap-2">
          {shownStep === 1 ? (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setStep(0)}>
              {t('wizard.prev')}
            </Button>
          ) : null}
          <Button type="submit" disabled={pending}>
            {shownStep === 0
              ? t('wizard.next')
              : pending
                ? t('wizard.sending')
                : t('wizard.create')}
          </Button>
        </div>
      </form>
    </>
  );
}
