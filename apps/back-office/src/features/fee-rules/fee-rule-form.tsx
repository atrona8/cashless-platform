'use client';
// Création ou remplacement d'une règle de frais. Une règle n'est jamais modifiée en place : le remplacement
// (`replaceFeeRule`) part des valeurs de la règle remplacée et verrouille portée, payeur, bénéficiaire et assiette,
// que l'API refuse de changer (`422`). Les refus de l'API sont affichés tels quels.
import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import { useCommonT, useT } from '@/lib/i18n';
import { useAccountLabel } from '@/features/accounts/account-label';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { FEE_RULES_MESSAGES, enumLabel } from './messages';
import { FEE_BASES, FEE_PURPOSES, FEE_SCOPES, FEE_TRIGGERS, SCOPES_BY_ROLE } from './purposes';
import { ObjectLabel } from '@/components/object-label';
import { ScopePicker } from './scope-picker';

export type FeeRule = components['schemas']['FeeRule'];
export type FormResult =
  | { kind: 'created' }
  | { kind: 'replaced' }
  | { kind: 'pending'; approvalRequestId: string };

const INT = /^\d+$/;

export function FeeRuleForm({
  rule,
  onCancel,
  onDone,
}: {
  rule: FeeRule | null;
  onCancel: () => void;
  onDone: (r: FormResult) => void;
}) {
  const t = useT(FEE_RULES_MESSAGES);
  const accountLabel = useAccountLabel();
  const tc = useCommonT();
  const qc = useQueryClient();
  const { operatorId, roles } = useStaff();
  const replacing = rule !== null;
  const allowed = useMemo(() => {
    const s = new Set<string>();
    for (const r of roles) for (const sc of SCOPES_BY_ROLE[r] ?? []) s.add(sc);
    return FEE_SCOPES.filter((sc) => s.has(sc));
  }, [roles]);
  const [scopeType, setScopeType] = useState<string | null>(rule?.scope_type ?? allowed[0] ?? null);
  const [scopeId, setScopeId] = useState<string | null>(rule?.scope_id ?? null);
  const [payer, setPayer] = useState<string | null>(rule?.payer_purpose ?? null);
  const [beneficiary, setBeneficiary] = useState<string | null>(rule?.beneficiary_purpose ?? null);
  const [basis, setBasis] = useState<string | null>(rule?.basis ?? null);
  const [trigger, setTrigger] = useState<string | null>(rule?.trigger ?? 'REALTIME');
  const [rate, setRate] = useState(String(rule?.rate_bps ?? 0));
  const [fixed, setFixed] = useState(String(rule?.fixed_amount ?? 0));
  const [min, setMin] = useState(rule?.min_amount != null ? String(rule.min_amount) : '');
  const [max, setMax] = useState(rule?.max_amount != null ? String(rule.max_amount) : '');
  const [tax, setTax] = useState(rule?.tax_code ?? '');
  const [taxInclusive, setTaxInclusive] = useState(rule?.tax_inclusive ?? true);
  const [validFrom, setValidFrom] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const opts = (values: readonly string[], prefix?: string): ComboboxOption[] =>
    values.map((v) => ({ value: v, label: prefix ? enumLabel(t, prefix, v) : v }));
  const accounts = (values: readonly string[]): ComboboxOption[] =>
    values.map((v) => ({ value: v, label: accountLabel(v) }));
  const lock = (value: string | null, label: string): ComboboxOption[] =>
    value ? [{ value, label }] : [];

  const bodyRef = useRef<Record<string, unknown> | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const { state, submit, reauthenticate } = useWrite(
    async (idempotencyKey) => {
      const body = bodyRef.current ?? {};
      const params: Record<string, string> = replacing
        ? { operator_id: operatorId, fee_rule_id: rule.fee_rule_id }
        : { operator_id: operatorId };
      const r = await bffPost<{ approval_request_id?: string }>(
        replacing ? 'replaceFeeRule' : 'createFeeRule',
        params,
        body,
        { idempotencyKey },
      );
      void qc.invalidateQueries({ queryKey: ['listFeeRules'] });
      if (r && typeof r.approval_request_id === 'string') {
        void qc.invalidateQueries({ queryKey: ['listApprovalRequests'] });
        return { kind: 'pending', approvalRequestId: r.approval_request_id } as FormResult;
      }
      return { kind: replacing ? 'replaced' : 'created' } as FormResult;
    },
    { onSuccess: (r) => doneRef.current(r) },
  );
  const { pending, failure, needsReauth } = state;

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    const req = t('error.required');
    if (!scopeType) e.scope = req;
    if (!scopeId) e.object = req;
    if (!payer) e.payer = req;
    if (!beneficiary) e.beneficiary = req;
    if (!basis) e.basis = req;
    if (!trigger) e.trigger = req;
    if (!INT.test(rate) || Number(rate) > 10000) e.rate = t('error.rate');
    if (!INT.test(fixed)) e.fixed = t('error.amount');
    if (min !== '' && !INT.test(min)) e.min = t('error.amount');
    if (max !== '' && !INT.test(max)) e.max = t('error.amount');
    if (!e.min && !e.max && min !== '' && max !== '' && Number(min) > Number(max))
      e.min = t('error.minMax');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = (): void => {
    if (pending || !validate()) return;
    const body: Record<string, unknown> = {
      scope_type: scopeType,
      scope_id: scopeId,
      payer_purpose: payer,
      beneficiary_purpose: beneficiary,
      basis,
      trigger,
      rate_bps: Number(rate),
      fixed_amount: Number(fixed),
      min_amount: min === '' ? null : Number(min),
      max_amount: max === '' ? null : Number(max),
      tax_code: tax.trim() === '' ? null : tax.trim(),
      tax_inclusive: taxInclusive,
    };
    if (validFrom) body.valid_from = new Date(validFrom).toISOString();
    bodyRef.current = body;
    void submit();
  };

  const number = (id: string, label: string, v: string, set: (s: string) => void, err?: string) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={v}
        disabled={pending}
        aria-invalid={err ? true : undefined}
        onChange={(e) => set(e.target.value)}
      />
      {err ? (
        <div role="alert" className="mt-1 text-xs text-red">
          {err}
        </div>
      ) : null}
    </div>
  );
  const err = (k: string) => errors[k];
  const withErr = (k: string, node: React.ReactNode) => (
    <div>
      {node}
      {err(k) ? (
        <div role="alert" className="mt-1 text-xs text-red">
          {err(k)}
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
      <div className="space-y-4">
        {withErr(
          'scope',
          <Combobox
            id="fee-rule-scope-type"
            label={t('field.scope')}
            options={
              replacing
                ? lock(scopeType, enumLabel(t, 'scope', scopeType ?? ''))
                : opts(allowed, 'scope')
            }
            value={scopeType}
            onChange={(v) => {
              setScopeType(v);
              setScopeId(null);
            }}
            emptyText={t('scope.none')}
            disabled={pending || replacing}
            searchable={false}
            required
          />,
        )}
        {replacing ? (
          <p className="text-sm text-ink2">
            {t('field.object')} :{' '}
            {rule.scope_type === 'EVENT' || rule.scope_type === 'PARTICIPATION' ? (
              <ObjectLabel
                type={rule.scope_type === 'EVENT' ? 'event' : 'participation'}
                id={rule.scope_id}
              />
            ) : (
              <span className="font-mono" title={rule.scope_id}>
                {rule.scope_id.slice(0, 8)}
              </span>
            )}
          </p>
        ) : scopeType ? (
          withErr(
            'object',
            <ScopePicker
              key={scopeType}
              idPrefix="fee-rule"
              scopeType={scopeType}
              value={scopeId}
              onChange={setScopeId}
              disabled={pending}
            />,
          )
        ) : null}
        {withErr(
          'payer',
          <Combobox
            id="fee-rule-payer"
            label={t('field.payer')}
            options={replacing ? lock(payer, accountLabel(payer)) : accounts(FEE_PURPOSES)}
            value={payer}
            onChange={setPayer}
            emptyText={t('picker.empty')}
            disabled={pending || replacing}
            required
          />,
        )}
        {withErr(
          'beneficiary',
          <Combobox
            id="fee-rule-beneficiary"
            label={t('field.beneficiary')}
            options={
              replacing ? lock(beneficiary, accountLabel(beneficiary)) : accounts(FEE_PURPOSES)
            }
            value={beneficiary}
            onChange={setBeneficiary}
            emptyText={t('picker.empty')}
            disabled={pending || replacing}
            required
          />,
        )}
        {withErr(
          'basis',
          <Combobox
            id="fee-rule-basis"
            label={t('field.basis')}
            options={
              replacing ? lock(basis, enumLabel(t, 'basis', basis ?? '')) : opts(FEE_BASES, 'basis')
            }
            value={basis}
            onChange={setBasis}
            emptyText={t('picker.empty')}
            disabled={pending || replacing}
            searchable={false}
            required
          />,
        )}
        {withErr(
          'trigger',
          <Combobox
            id="fee-rule-trigger"
            label={t('field.trigger')}
            options={opts(FEE_TRIGGERS, 'trigger')}
            value={trigger}
            onChange={setTrigger}
            emptyText={t('picker.empty')}
            disabled={pending}
            searchable={false}
            required
          />,
        )}
        <div className="grid grid-cols-2 gap-3">
          {number('fee-rule-rate', t('field.rate'), rate, setRate, err('rate'))}
          {number('fee-rule-fixed', t('field.fixed'), fixed, setFixed, err('fixed'))}
          {number('fee-rule-min', t('field.min'), min, setMin, err('min'))}
          {number('fee-rule-max', t('field.max'), max, setMax, err('max'))}
        </div>
        <div>
          <Label htmlFor="fee-rule-tax">{t('field.tax')}</Label>
          <Input
            id="fee-rule-tax"
            value={tax}
            disabled={pending}
            onChange={(e) => setTax(e.target.value)}
          />
          <p className="mt-1 text-xs text-ink3">{t('field.tax.help')}</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={taxInclusive}
            disabled={pending}
            onChange={(e) => setTaxInclusive(e.target.checked)}
          />
          {t('field.taxInclusive')}
        </label>
        <DateField
          id="fee-rule-valid-from"
          label={t('field.validFrom')}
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
      {failure && !needsReauth ? (
        <Banner tone="danger" className="mt-3">
          {messageForFailure(failure, tc)}
        </Banner>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('write.sending') : t(replacing ? 'confirm.replace' : 'confirm.create')}
        </Button>
      </div>
    </form>
  );
}
