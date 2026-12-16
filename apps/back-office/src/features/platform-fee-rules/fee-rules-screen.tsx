'use client';
// PLT-12 : redevances de plateforme d'un prestataire (règles de portée `PLATFORM_CONTRACT`). Lecture :
// `PLATFORM_ADMIN` et `OPERATOR_ADMIN` (le sien) ; création et remplacement : `PLATFORM_ADMIN` seul, sans règle à deux.
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { SidePanel } from '@/components/ui/side-panel';
import { AccountLabel, useAccountLabel } from '@/features/accounts/account-label';
import { FEE_RULES_MESSAGES, enumLabel } from '@/features/fee-rules/messages';
import { useBoundedItems } from '@/lib/api/bounded-count';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PlatformFeeRuleForm, draftOf, type Draft, type FeeRule } from './platform-fee-rule-form';
import { PLATFORM_FEE_RULES_MESSAGES } from './messages';

type Operator = { operator_id: string; legal_name: string };
type Contract = { contract_id: string; version: number; valid_from: string };

export function PlatformFeeRulesScreen() {
  return (
    <RequireOperation op="listPlatformFeeRules">
      <PlatformFeeRules />
    </RequireOperation>
  );
}

function PlatformFeeRules() {
  const t = useT(PLATFORM_FEE_RULES_MESSAGES);
  const { roles, operatorId: ownOperator } = useStaff();
  const isPlatform = roles.has('PLATFORM_ADMIN');
  const [picked, setPicked] = useState<string | null>(null);
  const operatorId = isPlatform ? picked : ownOperator || null;
  const operators = useBoundedItems<Operator>('listOperators', {}, { enabled: isPlatform });
  const operatorOptions = useMemo(
    () =>
      (operators.data?.items ?? [])
        .map((o) => ({ value: o.operator_id, label: o.legal_name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [operators.data],
  );
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {isPlatform ? (
        <div className="mb-4 max-w-xl">
          <Combobox
            id="pfr-operator"
            label={t('operator.label')}
            options={operatorOptions}
            value={picked}
            onChange={setPicked}
            loading={operators.isPending}
            error={operators.isError ? t('operator.error') : null}
            emptyText={t('operator.empty')}
            placeholder={t('operator.placeholder')}
          />
        </div>
      ) : null}
      {operatorId ? (
        <OperatorRules key={operatorId} operatorId={operatorId} isPlatform={isPlatform} />
      ) : (
        <Banner tone="info">{t('noOperator')}</Banner>
      )}
    </>
  );
}

function OperatorRules({ operatorId, isPlatform }: { operatorId: string; isPlatform: boolean }) {
  const t = useT(PLATFORM_FEE_RULES_MESSAGES);
  const tf = useT(FEE_RULES_MESSAGES);
  const tc = useCommonT();
  const accountLabel = useAccountLabel();
  const { can } = useStaff();
  const canWrite = can('createPlatformFeeRule');
  const canReplace = isPlatform && can('replaceFeeRule');
  const contracts = useBoundedItems<Contract>(
    'listPlatformContracts',
    { operator_id: operatorId },
    { enabled: canWrite },
  );
  const list = useCursorList<FeeRule>('listPlatformFeeRules', { operator_id: operatorId });
  const [form, setForm] = useState<{ rule: FeeRule | null; seed?: Draft } | null>(null);
  const [done, setDone] = useState<'created' | 'replaced' | null>(null);
  // Le contrat en vigueur : la version la plus haute déjà effective (`valid_from` passée), comme le moteur ;
  // une version à date d'effet future n'est pas encore le contrat sur lequel une règle s'applique.
  const contract = useMemo(() => {
    const now = Date.now();
    return [...(contracts.data?.items ?? [])]
      .filter((c) => Date.parse(c.valid_from) <= now)
      .sort((a, b) => b.version - a.version)[0];
  }, [contracts.data]);
  const inForce = (d: Draft): FeeRule | undefined =>
    list.items.find(
      (r) =>
        !r.valid_to &&
        r.payer_purpose === d.payer &&
        r.beneficiary_purpose === d.beneficiary &&
        r.basis === d.basis,
    );
  const calc = (r: FeeRule) => {
    const parts: React.ReactNode[] = [];
    if (r.rate_bps > 0) parts.push(`${r.rate_bps / 100} %`);
    if (r.fixed_amount > 0) parts.push(<Money key="f" minor={r.fixed_amount} currency="XOF" />);
    return parts.length ? parts.flatMap((p, i) => (i ? [' + ', p] : [p])) : '0';
  };

  return (
    <>
      {canWrite ? (
        <div className="mb-4">
          <Button
            disabled={!contract}
            onClick={() => {
              setDone(null);
              setForm({ rule: null });
            }}
          >
            {t('create.open')}
          </Button>
        </div>
      ) : null}
      {done ? (
        <Banner tone="success" className="mb-4">
          {t(done)}
        </Banner>
      ) : null}
      {canWrite && !contracts.isPending && !contract ? (
        <Banner tone={contracts.isError ? 'danger' : 'warn'} className="mb-4">
          {t(contracts.isError ? 'contract.error' : 'contract.missing')}
        </Banner>
      ) : null}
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
              key: 'payer',
              header: tf('col.payer'),
              cell: (r) => <AccountLabel value={r.payer_purpose} />,
            },
            {
              key: 'beneficiary',
              header: tf('col.beneficiary'),
              cell: (r) => <AccountLabel value={r.beneficiary_purpose} />,
            },
            {
              key: 'basis',
              header: tf('col.basis'),
              cell: (r) => enumLabel(tf, 'basis', r.basis),
            },
            {
              key: 'trigger',
              header: tf('col.trigger'),
              cell: (r) => enumLabel(tf, 'trigger', r.trigger),
            },
            { key: 'calc', header: tf('col.calc'), cell: calc },
            {
              key: 'period',
              header: tf('col.period'),
              cell: (r) => (
                <span className="flex items-center gap-2">
                  {r.valid_to ? (
                    <>
                      <DateTime iso={r.valid_from} long /> → <DateTime iso={r.valid_to} long />
                      <Badge tone="neutral">{tf('status.closed')}</Badge>
                    </>
                  ) : (
                    <>
                      {tf('period.from')} <DateTime iso={r.valid_from} long />
                    </>
                  )}
                </span>
              ),
            },
            {
              key: 'actions',
              header: tf('col.actions'),
              cell: (r) =>
                !r.valid_to && canReplace ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={t('replace.aria', {
                      payer: accountLabel(r.payer_purpose),
                      beneficiary: accountLabel(r.beneficiary_purpose),
                    })}
                    onClick={() => {
                      setDone(null);
                      setForm({ rule: r });
                    }}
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
        {form && operatorId ? (
          <PlatformFeeRuleForm
            key={form.rule?.fee_rule_id ?? 'new'}
            operatorId={operatorId}
            contractId={contract?.contract_id ?? ''}
            rule={form.rule}
            seed={form.seed ?? (form.rule ? draftOf(form.rule) : undefined)}
            inForce={inForce}
            onCancel={() => setForm(null)}
            onReplace={(rule, seed) => setForm({ rule, seed })}
            onDone={(kind) => {
              setForm(null);
              setDone(kind);
              list.reload();
            }}
          />
        ) : null}
      </SidePanel>
    </>
  );
}
