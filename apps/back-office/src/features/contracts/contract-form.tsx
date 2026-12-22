'use client';
// Formulaire du contrat : premier contrat (201) ou nouvelle version (202, demande à deux personnes). Les champs
// énumérés sont des listes fermées tirées des types du contrat. Écriture par `useWrite` : la clé d'idempotence est
// créée à l'ouverture et gardée pour tout nouvel essai et après la réauthentification.
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import type { BffOperationId } from '@/lib/api/types';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { CONTRACT_MESSAGES, enumLabel } from './messages';
import { useModalFocus } from '@/components/ui/use-modal-focus';

type S = components['schemas'];
export type Contract = S['Contract'];
export type ContractKind = 'platform' | 'organizer';
type FeeMode = NonNullable<S['PlatformContractCreate']['platform_fee_mode']>;
type Bearer = NonNullable<S['ContractVersionCreate']['offline_loss_bearer']>;
type Basis = NonNullable<S['ContractVersionCreate']['operator_fee_basis']>;

// Valeurs de l'API (liste fermée ; le type du contrat fait échouer la compilation si elles divergent).
const FEE_MODES = ['IN_POOL', 'INVOICED'] as const satisfies readonly FeeMode[];
const BEARERS = ['ORGANIZER', 'OPERATOR'] as const satisfies readonly Bearer[];
const BASES = ['GROSS', 'NET_OF_REFUNDS'] as const satisfies readonly Basis[];
const DAY_TYPES = ['', 'BUSINESS', 'CALENDAR'] as const;
type DayType = (typeof DAY_TYPES)[number];
const MAX_BPS = 10000;
// Borne de la base ; le maximum du pays est contrôlé par l'API (erreur de champ).
const MAX_DELAY = 365;

export type FormResult =
  | { kind: 'created' }
  | { kind: 'pending'; approvalRequestId: string }
  | { kind: 'conflict' };

interface Form {
  validFrom: string;
  feeMode: FeeMode;
  offlineLoss: Bearer;
  cashDiff: Bearer;
  breakage: string;
  feeBasis: Basis;
  chargeback: Bearer;
  payoutDelay: string;
  payoutDayType: DayType;
}

const DEFAULTS: Form = {
  validFrom: '',
  feeMode: 'IN_POOL',
  offlineLoss: 'ORGANIZER',
  cashDiff: 'ORGANIZER',
  breakage: '0',
  feeBasis: 'GROSS',
  chargeback: 'ORGANIZER',
  payoutDelay: '',
  payoutDayType: '',
};

/** Préremplissage depuis la version la plus récente ; la date d'effet reste à saisir. */
function prefill(latest: Contract | undefined): Form {
  if (!latest) return DEFAULTS;
  return {
    validFrom: '',
    feeMode: latest.platform_fee_mode ?? DEFAULTS.feeMode,
    offlineLoss: latest.offline_loss_bearer ?? DEFAULTS.offlineLoss,
    cashDiff: latest.cash_diff_bearer ?? DEFAULTS.cashDiff,
    breakage: String(latest.breakage_organizer_bps ?? 0),
    feeBasis: latest.operator_fee_basis,
    chargeback: latest.chargeback_bearer,
    payoutDelay: latest.payout_delay == null ? '' : String(latest.payout_delay),
    payoutDayType: latest.payout_day_type ?? '',
  };
}

const LOCAL = 'LOCAL';
function localFailure(pointer: string, message: string): ApiFailure {
  return new ApiFailure({
    status: 400,
    code: 'VALIDATION_FAILED',
    reason: LOCAL,
    fieldErrors: [{ pointer, message }],
  });
}

const FIELDS = [
  '/valid_from',
  '/platform_fee_mode',
  '/offline_loss_bearer',
  '/cash_diff_bearer',
  '/breakage_organizer_bps',
  '/operator_fee_basis',
  '/chargeback_bearer',
  '/payout_delay',
  '/payout_day_type',
];

export function ContractForm({
  kind,
  operatorId,
  organizerId,
  latest,
  onDone,
  onClose,
}: {
  kind: ContractKind;
  operatorId: string;
  organizerId?: string;
  /** Présente : nouvelle version ; absente : premier contrat. */
  latest?: Contract;
  onDone: (result: FormResult) => void;
  onClose: () => void;
}) {
  const t = useT(CONTRACT_MESSAGES);
  const tc = useCommonT();
  const id = useId();
  const qc = useQueryClient();
  const isVersion = latest !== undefined;
  const [form, setForm] = useState<Form>(() => prefill(latest));
  const formRef = useRef(form);
  formRef.current = form;
  const msgRef = useRef({ date: '', bps: '', delay: '' });
  msgRef.current = {
    date: t('form.validFrom.required'),
    bps: t('form.breakage.invalid'),
    delay: t('form.payoutDelay.invalid'),
  };
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const root = useRef<HTMLDivElement>(null);
  const listOp: BffOperationId =
    kind === 'platform' ? 'listPlatformContracts' : 'listOrganizerContracts';

  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey: string): Promise<FormResult> => {
      const f = formRef.current;
      const m = msgRef.current;
      const date = f.validFrom ? new Date(f.validFrom) : null;
      if (!date || Number.isNaN(date.getTime())) throw localFailure('/valid_from', m.date);
      const valid_from = date.toISOString();
      let body: Record<string, unknown>;
      if (kind === 'platform') {
        body = { valid_from, platform_fee_mode: f.feeMode };
      } else {
        if (!/^\d{1,5}$/.test(f.breakage) || Number(f.breakage) > MAX_BPS) {
          throw localFailure('/breakage_organizer_bps', m.bps);
        }
        const delay = f.payoutDelay.trim();
        if (delay !== '' && (!/^\d{1,3}$/.test(delay) || Number(delay) > MAX_DELAY)) {
          throw localFailure('/payout_delay', m.delay);
        }
        body = {
          valid_from,
          offline_loss_bearer: f.offlineLoss,
          cash_diff_bearer: f.cashDiff,
          breakage_organizer_bps: Number(f.breakage),
          operator_fee_basis: f.feeBasis,
          chargeback_bearer: f.chargeback,
          // Vide : premier contrat, défaut du pays ; nouvelle version, valeur précédente gardée.
          ...(delay !== '' ? { payout_delay: Number(delay) } : {}),
          ...(f.payoutDayType !== '' ? { payout_day_type: f.payoutDayType } : {}),
        };
      }
      let op: BffOperationId;
      const params: Record<string, string> = { operator_id: operatorId };
      if (latest) {
        op =
          kind === 'platform' ? 'createPlatformContractVersion' : 'createOrganizerContractVersion';
        params.contract_id = latest.contract_id;
      } else {
        op = kind === 'platform' ? 'createPlatformContract' : 'createOrganizerContract';
        if (kind === 'organizer') params.organizer_id = organizerId ?? '';
      }
      try {
        const r = await bffPost<{ approval_request_id?: string }>(op, params, body, {
          idempotencyKey,
        });
        void qc.invalidateQueries({ queryKey: [listOp] });
        if (latest) {
          void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
          return { kind: 'pending', approvalRequestId: r.approval_request_id ?? '' };
        }
        return { kind: 'created' };
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409) {
          // L'état réel est relu : un contrat existe déjà ou une version plus récente a été publiée.
          void qc.invalidateQueries({ queryKey: [listOp] });
        }
        throw err;
      }
    },
    { onSuccess: (result) => onDoneRef.current(result) },
  );
  const { pending, failure, needsReauth } = state;

  // Premier champ ciblé à l'ouverture ; Tab piégé, Échap et retour du focus par `useModalFocus`.
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('input')?.focus();
  }, []);
  useModalFocus(root, onClose, !pending);

  const set = (patch: Partial<Form>): void => setForm((f) => ({ ...f, ...patch }));
  const fe = (pointer: string): string | undefined =>
    failure?.fieldErrors.find((x) => x.pointer === pointer)?.message;
  const showBanner =
    failure !== null &&
    !needsReauth &&
    !failure.fieldErrors.some((e) => FIELDS.includes(e.pointer));

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (pending) return;
    void submit();
  };
  const err = (text: string | undefined) => (
    <div role={text ? 'alert' : undefined} className="mt-1 min-h-4 text-xs text-red">
      {text ?? ''}
    </div>
  );
  const selectClass = 'h-9 w-full rounded-r border border-line2 bg-surface px-2 text-sm';
  const select = <V extends string>(
    key: string,
    label: string,
    value: V,
    values: readonly V[],
    prefix: string,
    pointer: string,
    onChange: (v: V) => void,
  ) => (
    <>
      <Label htmlFor={`${id}-${key}`}>{label}</Label>
      <select
        id={`${id}-${key}`}
        className={selectClass}
        value={value}
        disabled={pending}
        aria-invalid={Boolean(fe(pointer))}
        onChange={(e) => onChange(e.target.value as V)}
      >
        {values.map((v) => (
          <option key={v} value={v}>
            {v === '' ? t('form.payoutDayType.default') : enumLabel(t, prefix, v)}
          </option>
        ))}
      </select>
      {err(fe(pointer))}
    </>
  );

  return (
    <div
      ref={root}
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
          {t(isVersion ? 'form.version.title' : 'form.create.title')}
        </h2>
        {isVersion ? <p className="mb-3 text-xs text-ink3">{t('form.version.hint')}</p> : null}
        <DateField
          id={`${id}-from`}
          kind="datetime"
          label={t('form.validFrom')}
          value={form.validFrom || null}
          onChange={(v) => set({ validFrom: v ?? '' })}
          error={fe('/valid_from') ?? null}
        />
        {kind === 'platform' ? (
          select(
            'fee',
            t('form.feeMode'),
            form.feeMode,
            FEE_MODES,
            'feeMode',
            '/platform_fee_mode',
            (v) => set({ feeMode: v }),
          )
        ) : (
          <>
            {select(
              'loss',
              t('form.offlineLoss'),
              form.offlineLoss,
              BEARERS,
              'bearer',
              '/offline_loss_bearer',
              (v) => set({ offlineLoss: v }),
            )}
            {select(
              'cash',
              t('form.cashDiff'),
              form.cashDiff,
              BEARERS,
              'bearer',
              '/cash_diff_bearer',
              (v) => set({ cashDiff: v }),
            )}
            <Label htmlFor={`${id}-bps`}>{t('form.breakage')}</Label>
            <Input
              id={`${id}-bps`}
              type="number"
              inputMode="numeric"
              step={1}
              value={form.breakage}
              disabled={pending}
              aria-invalid={Boolean(fe('/breakage_organizer_bps'))}
              onChange={(e) => set({ breakage: e.target.value })}
            />
            {err(fe('/breakage_organizer_bps'))}
            {select(
              'basis',
              t('form.feeBasis'),
              form.feeBasis,
              BASES,
              'basis',
              '/operator_fee_basis',
              (v) => set({ feeBasis: v }),
            )}
            {select(
              'chargeback',
              t('form.chargeback'),
              form.chargeback,
              BEARERS,
              'bearer',
              '/chargeback_bearer',
              (v) => set({ chargeback: v }),
            )}
            <Label htmlFor={`${id}-delay`}>{t('form.payoutDelay')}</Label>
            <Input
              id={`${id}-delay`}
              type="number"
              inputMode="numeric"
              step={1}
              min={0}
              value={form.payoutDelay}
              disabled={pending}
              aria-invalid={Boolean(fe('/payout_delay'))}
              aria-describedby={`${id}-delay-hint`}
              onChange={(e) => set({ payoutDelay: e.target.value })}
            />
            <p id={`${id}-delay-hint`} className="mt-1 text-xs text-ink3">
              {t(isVersion ? 'form.payoutDelay.hint.version' : 'form.payoutDelay.hint.create')}
            </p>
            {err(fe('/payout_delay'))}
            {select(
              'daytype',
              t('form.payoutDayType'),
              form.payoutDayType,
              DAY_TYPES,
              'dayType',
              '/payout_day_type',
              (v) => set({ payoutDayType: v }),
            )}
          </>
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
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {tc('write.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending
              ? tc('write.sending')
              : t(isVersion ? 'form.confirm.version' : 'form.confirm.create')}
          </Button>
        </div>
      </form>
    </div>
  );
}
