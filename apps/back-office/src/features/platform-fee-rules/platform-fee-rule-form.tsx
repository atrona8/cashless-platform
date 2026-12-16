'use client';
// Création ou remplacement d'une redevance de plateforme (portée `PLATFORM_CONTRACT`, `PLATFORM_ADMIN` seul, aucune
// règle à deux). Créer : `createPlatformFeeRule` ; remplacer : `replaceFeeRule` (une règle ne se modifie jamais).
// Un `409` de la création propose le remplacement de la règle en vigueur. Montants en FCFA.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAccountLabel } from '@/features/accounts/account-label';
import { FEE_RULES_MESSAGES, enumLabel } from '@/features/fee-rules/messages';
import { FEE_BASES, FEE_PURPOSES, FEE_TRIGGERS } from '@/features/fee-rules/purposes';
import { bffPost, type ApiFailure } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { PLATFORM_FEE_RULES_MESSAGES } from './messages';

export type FeeRule = components['schemas']['FeeRule'];
/** Saisie en cours, gardée quand un `409` ouvre le remplacement de la règle en vigueur. */
export interface Draft {
  payer: string | null;
  beneficiary: string | null;
  basis: string | null;
  trigger: string | null;
  rate: string;
  fixed: string;
  min: string;
  max: string;
}
export const EMPTY_DRAFT: Draft = {
  payer: 'OPE_REDEV',
  beneficiary: 'PLT_REDEV',
  basis: 'FEE_AMOUNT',
  trigger: 'CLOSING',
  rate: '0',
  fixed: '0',
  min: '',
  max: '',
};
const INT = /^\d+$/;

export function draftOf(rule: FeeRule): Draft {
  return {
    payer: rule.payer_purpose,
    beneficiary: rule.beneficiary_purpose,
    basis: rule.basis,
    trigger: rule.trigger,
    rate: String(rule.rate_bps),
    fixed: String(rule.fixed_amount),
    min: rule.min_amount != null ? String(rule.min_amount) : '',
    max: rule.max_amount != null ? String(rule.max_amount) : '',
  };
}

export function PlatformFeeRuleForm({
  operatorId,
  contractId,
  rule,
  seed,
  inForce,
  onCancel,
  onDone,
  onReplace,
}: {
  operatorId: string;
  contractId: string;
  /** Règle remplacée ; `null` : création. */
  rule: FeeRule | null;
  seed?: Draft;
  /** Règle en vigueur de même payeur, bénéficiaire et assiette (pour proposer le remplacement). */
  inForce: (d: Draft) => FeeRule | undefined;
  onCancel: () => void;
  onDone: (kind: 'created' | 'replaced') => void;
  onReplace: (rule: FeeRule, seed: Draft) => void;
}) {
  const t = useT(PLATFORM_FEE_RULES_MESSAGES);
  const tf = useT(FEE_RULES_MESSAGES);
  const tc = useCommonT();
  const accountLabel = useAccountLabel();
  const qc = useQueryClient();
  const replacing = rule !== null;
  const init = seed ?? (rule ? draftOf(rule) : EMPTY_DRAFT);
  const [d, setD] = useState<Draft>(init);
  const [validFrom, setValidFrom] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]): void => setD((p) => ({ ...p, [k]: v }));

  const bodyRef = useRef<Record<string, unknown>>({});
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey) => {
      const params: Record<string, string> = replacing
        ? { operator_id: operatorId, fee_rule_id: rule.fee_rule_id }
        : { operator_id: operatorId };
      await bffPost(
        replacing ? 'replaceFeeRule' : 'createPlatformFeeRule',
        params,
        bodyRef.current,
        { idempotencyKey },
      );
      void qc.invalidateQueries({ queryKey: ['listPlatformFeeRules'] });
      return replacing ? ('replaced' as const) : ('created' as const);
    },
    { onSuccess: (kind) => doneRef.current(kind) },
  );
  const { pending, failure, needsReauth } = state;
  const match = failure?.status === 409 && !replacing ? inForce(d) : undefined;
  const conflict = (f: ApiFailure | null): boolean => f?.status === 409 && !replacing;

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!d.payer) e.payer = tf('error.required');
    if (!d.beneficiary) e.beneficiary = tf('error.required');
    if (!d.basis) e.basis = tf('error.required');
    if (!d.trigger) e.trigger = tf('error.required');
    if (!INT.test(d.rate) || Number(d.rate) > 10000) e.rate = tf('error.rate');
    if (!INT.test(d.fixed)) e.fixed = tf('error.amount');
    if (d.min !== '' && !INT.test(d.min)) e.min = tf('error.amount');
    if (d.max !== '' && !INT.test(d.max)) e.max = tf('error.amount');
    if (!e.min && !e.max && d.min !== '' && d.max !== '' && Number(d.min) > Number(d.max))
      e.min = tf('error.minMax');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = (): void => {
    if (pending || !validate()) return;
    const body: Record<string, unknown> = {
      scope_type: 'PLATFORM_CONTRACT',
      scope_id: rule ? rule.scope_id : contractId,
      payer_purpose: d.payer,
      beneficiary_purpose: d.beneficiary,
      basis: d.basis,
      trigger: d.trigger,
      rate_bps: Number(d.rate),
      fixed_amount: Number(d.fixed),
      min_amount: d.min === '' ? null : Number(d.min),
      max_amount: d.max === '' ? null : Number(d.max),
      tax_inclusive: rule?.tax_inclusive ?? true,
      tax_code: rule?.tax_code ?? null,
    };
    if (validFrom) body.valid_from = new Date(validFrom).toISOString();
    bodyRef.current = body;
    void submit();
  };

  const opts = (values: readonly string[], prefix: string): ComboboxOption[] =>
    values.map((v) => ({ value: v, label: enumLabel(tf, prefix, v) }));
  const accounts: ComboboxOption[] = FEE_PURPOSES.map((v) => ({
    value: v,
    label: accountLabel(v),
  }));
  const lockedAccount = (v: string | null): ComboboxOption[] =>
    v ? [{ value: v, label: accountLabel(v) }] : [];
  const field = (k: string, node: React.ReactNode) => (
    <div>
      {node}
      {errors[k] ? (
        <div role="alert" className="mt-1 text-xs text-red">
          {errors[k]}
        </div>
      ) : null}
    </div>
  );
  const number = (k: keyof Draft & string, label: string) => (
    <div>
      <Label htmlFor={`pfr-${k}`}>{label}</Label>
      <Input
        id={`pfr-${k}`}
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={d[k] ?? ''}
        disabled={pending}
        aria-invalid={errors[k] ? true : undefined}
        onChange={(e) => set(k, e.target.value)}
      />
      {errors[k] ? (
        <div role="alert" className="mt-1 text-xs text-red">
          {errors[k]}
        </div>
      ) : null}
    </div>
  );

  return (
    <form
      autoComplete="off"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {replacing ? (
        <Banner tone="info" className="mb-4">
          {t('form.locked')}
        </Banner>
      ) : null}
      <p className="mb-3 text-xs text-ink3">{t('amounts.hint')}</p>
      <div className="space-y-4">
        {field(
          'payer',
          <Combobox
            id="pfr-payer"
            label={tf('field.payer')}
            options={replacing ? lockedAccount(d.payer) : accounts}
            value={d.payer}
            onChange={(v) => set('payer', v)}
            emptyText={tf('picker.empty')}
            disabled={pending || replacing}
            required
          />,
        )}
        {field(
          'beneficiary',
          <Combobox
            id="pfr-beneficiary"
            label={tf('field.beneficiary')}
            options={replacing ? lockedAccount(d.beneficiary) : accounts}
            value={d.beneficiary}
            onChange={(v) => set('beneficiary', v)}
            emptyText={tf('picker.empty')}
            disabled={pending || replacing}
            required
          />,
        )}
        {field(
          'basis',
          <Combobox
            id="pfr-basis"
            label={tf('field.basis')}
            options={
              replacing && d.basis
                ? [{ value: d.basis, label: enumLabel(tf, 'basis', d.basis) }]
                : opts(FEE_BASES, 'basis')
            }
            value={d.basis}
            onChange={(v) => set('basis', v)}
            emptyText={tf('picker.empty')}
            disabled={pending || replacing}
            searchable={false}
            required
          />,
        )}
        {field(
          'trigger',
          <Combobox
            id="pfr-trigger"
            label={tf('field.trigger')}
            options={opts(FEE_TRIGGERS, 'trigger')}
            value={d.trigger}
            onChange={(v) => set('trigger', v)}
            emptyText={tf('picker.empty')}
            disabled={pending}
            searchable={false}
            required
          />,
        )}
        <div className="grid grid-cols-2 gap-3">
          {number('rate', tf('field.rate'))}
          {number('fixed', tf('field.fixed'))}
          {number('min', tf('field.min'))}
          {number('max', tf('field.max'))}
        </div>
        <DateField
          id="pfr-valid-from"
          label={tf('field.validFrom')}
          kind="datetime"
          value={validFrom}
          onChange={setValidFrom}
        />
      </div>
      {needsReauth ? (
        <div className="mt-3">
          <ReauthPrompt onReauthenticate={reauthenticate} />
        </div>
      ) : null}
      {conflict(failure) ? (
        <Banner tone="gold" className="mt-3" role="alert">
          <p>{match ? t('conflict') : t('conflict.unknown')}</p>
          {match ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="mt-2"
              onClick={() => onReplace(match, d)}
            >
              {t('conflict.replace')}
            </Button>
          ) : null}
        </Banner>
      ) : failure && !needsReauth ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {tf('cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : tf(replacing ? 'confirm.replace' : 'confirm.create')}
        </Button>
      </div>
    </form>
  );
}
