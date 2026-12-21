'use client';
// OPE-17 : règles de frais du prestataire. Lecture filtrée par portée ; création, et remplacement d'une règle en
// vigueur (jamais de modification en place). Pendant un événement LIVE, l'API répond 202 : demande à deux personnes,
// rien n'est présenté comme fait.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { SidePanel } from '@/components/ui/side-panel';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { AccountLabel, useAccountLabel } from '@/features/accounts/account-label';
import { useStaff } from '@/lib/staff/staff-context';
import { FeeRuleForm, type FeeRule, type FormResult } from './fee-rule-form';
import { FEE_RULES_MESSAGES, enumLabel } from './messages';
import { FEE_SCOPES, canReplaceScope } from './purposes';
import { ObjectLabel } from '@/components/object-label';
import { ScopePicker } from './scope-picker';

const ALL = 'ALL';

export function FeeRulesScreen() {
  return (
    <RequireOperation op="listFeeRules">
      <FeeRules />
    </RequireOperation>
  );
}

function FeeRules() {
  const t = useT(FEE_RULES_MESSAGES);
  const accountLabel = useAccountLabel();
  const tc = useCommonT();
  const locale = useLocale();
  const { can, operatorId, roles } = useStaff();
  const [scopeType, setScopeType] = useState<string>(ALL);
  const [scopeId, setScopeId] = useState<string | null>(null);
  const params: Record<string, string | undefined> = { operator_id: operatorId || undefined };
  if (scopeType !== ALL) {
    params.scope_type = scopeType;
    if (scopeId) params.scope_id = scopeId;
  }
  const list = useCursorList<FeeRule>('listFeeRules', params);
  const [form, setForm] = useState<{ rule: FeeRule | null } | null>(null);
  const [outcome, setOutcome] = useState<FormResult | null>(null);
  const scopeOptions = useMemo<ComboboxOption[]>(
    () => [
      { value: ALL, label: t('filter.scope.all') },
      ...FEE_SCOPES.map((s) => ({ value: s, label: enumLabel(t, 'scope', s) })),
    ],
    [t],
  );
  if (!operatorId) return <Banner tone="info">{t('noOperator')}</Banner>;
  const open = (rule: FeeRule | null): void => {
    setOutcome(null);
    setForm({ rule });
  };
  const period = (r: FeeRule): React.ReactNode =>
    r.valid_to ? (
      <>
        <DateTime iso={r.valid_from} long /> → <DateTime iso={r.valid_to} long />
      </>
    ) : (
      <>
        {t('period.from')} <DateTime iso={r.valid_from} long />
      </>
    );
  const calc = (r: FeeRule): string => {
    const parts: string[] = [];
    if (r.rate_bps > 0) parts.push(`${r.rate_bps / 100} %`);
    if (r.fixed_amount > 0) parts.push(String(r.fixed_amount));
    return parts.length ? parts.join(' + ') : '0';
  };
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('createFeeRule') ? (
            <Button onClick={() => open(null)}>{t('create.open')}</Button>
          ) : undefined
        }
      />
      {outcome?.kind === 'pending' ? (
        <Banner tone="gold" className="mb-4">
          {t('pending')}{' '}
          <Link className="underline" href={`/${locale}/approvals`}>
            {t('pending.link')}
          </Link>
        </Banner>
      ) : null}
      {outcome && outcome.kind !== 'pending' ? (
        <Banner tone="success" className="mb-4">
          {t(outcome.kind === 'created' ? 'created' : 'replaced')}
        </Banner>
      ) : null}
      <div className="mb-4 grid max-w-xl gap-3">
        <Combobox
          id="fee-rules-filter-scope"
          label={t('filter.scope')}
          options={scopeOptions}
          value={scopeType}
          onChange={(v) => {
            setScopeType(v ?? ALL);
            setScopeId(null);
          }}
          emptyText={t('scope.none')}
          searchable={false}
        />
        {scopeType !== ALL ? (
          <ScopePicker
            key={scopeType}
            idPrefix="fee-rules-filter"
            scopeType={scopeType}
            value={scopeId}
            onChange={setScopeId}
          />
        ) : null}
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<FeeRule>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(r) => r.fee_rule_id}
          columns={[
            {
              key: 'scope',
              header: t('col.scope'),
              cell: (r) => (
                <>
                  {enumLabel(t, 'scope', r.scope_type)} ·{' '}
                  {r.scope_type === 'EVENT' || r.scope_type === 'PARTICIPATION' ? (
                    <ObjectLabel
                      type={r.scope_type === 'EVENT' ? 'event' : 'participation'}
                      id={r.scope_id}
                    />
                  ) : (
                    <span title={r.scope_id}>{r.scope_id.slice(0, 8)}</span>
                  )}
                </>
              ),
            },
            {
              key: 'payer',
              header: t('col.payer'),
              cell: (r) => <AccountLabel value={r.payer_purpose} />,
            },
            {
              key: 'beneficiary',
              header: t('col.beneficiary'),
              cell: (r) => <AccountLabel value={r.beneficiary_purpose} />,
            },
            { key: 'basis', header: t('col.basis'), cell: (r) => enumLabel(t, 'basis', r.basis) },
            {
              key: 'trigger',
              header: t('col.trigger'),
              cell: (r) => enumLabel(t, 'trigger', r.trigger),
            },
            { key: 'calc', header: t('col.calc'), cell: calc },
            {
              key: 'period',
              header: t('col.period'),
              cell: (r) => (
                <span className="flex items-center gap-2">
                  {period(r)}
                  {r.valid_to ? <Badge tone="neutral">{t('status.closed')}</Badge> : null}
                </span>
              ),
            },
            {
              key: 'actions',
              header: t('col.actions'),
              cell: (r) =>
                !r.valid_to && can('replaceFeeRule') && canReplaceScope(roles, r.scope_type) ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={t('replace.aria', {
                      payer: accountLabel(r.payer_purpose),
                      beneficiary: accountLabel(r.beneficiary_purpose),
                    })}
                    onClick={() => open(r)}
                  >
                    {t('replace.open')}
                  </Button>
                ) : null,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      <SidePanel
        title={t(form?.rule ? 'form.title.replace' : 'form.title.create')}
        open={form !== null}
        onClose={() => setForm(null)}
        width="lg"
      >
        {form ? (
          <FeeRuleForm
            rule={form.rule}
            onCancel={() => setForm(null)}
            onDone={(r) => {
              setForm(null);
              setOutcome(r);
            }}
          />
        ) : null}
      </SidePanel>
    </>
  );
}
