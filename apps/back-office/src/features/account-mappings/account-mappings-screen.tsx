'use client';
// OPE-19 : correspondances comptables du prestataire (FR-015). Version courante et historique en lecture pour
// l'`OPERATOR_ADMIN` et l'`ORGANIZER_ADMIN` ; « Nouvelle version » seulement si l'API admet
// `createAccountMappingVersion` (`x-roles` : `OPERATOR_ADMIN`). Libellés des comptes par `account-label.tsx`.
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { AccountLabel } from '@/features/accounts/account-label';
import { PayeeLabel } from '@/features/payouts/payee-label';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatDate } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ACCOUNT_MAPPINGS_MESSAGES } from './messages';
import { NewVersionDialog, type NewVersionResult } from './new-version-dialog';

type Version = components['schemas']['AccountMappingVersion'];
type Mapping = components['schemas']['AccountMapping'];

export function AccountMappingsScreen() {
  return (
    <RequireOperation op="listAccountMappings">
      <Guarded />
    </RequireOperation>
  );
}

// Aucune requête sans prestataire rattaché à la session.
function Guarded() {
  const t = useT(ACCOUNT_MAPPINGS_MESSAGES);
  const { operatorId } = useStaff();
  if (!operatorId) {
    return (
      <Banner tone="warn" className="mb-4">
        {t('noOperator')}
      </Banner>
    );
  }
  return <Body operatorId={operatorId} />;
}

/** Version en vigueur de chaque entité : la plus haute dont la date d'effet est passée. */
function currentOf(versions: readonly Version[], today: string): Set<Version> {
  const best = new Map<string, Version>();
  for (const v of versions) {
    if (v.valid_from > today) continue;
    const seen = best.get(v.entity_party_id);
    if (!seen || (v.version ?? 0) > (seen.version ?? 0)) best.set(v.entity_party_id, v);
  }
  return new Set(best.values());
}

function Body({ operatorId }: { operatorId: string }) {
  const t = useT(ACCOUNT_MAPPINGS_MESSAGES);
  const tc = useCommonT();
  const { can } = useStaff();
  const list = useCursorList<Version>('listAccountMappings', { operator_id: operatorId });
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<NewVersionResult | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const current = currentOf(list.items, today);
  const own = [...current].find((v) => v.entity_party_id === operatorId);
  const history = list.items.filter((v) => !current.has(v));
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('createAccountMappingVersion') ? (
            <Button
              type="button"
              onClick={() => {
                setNotice(null);
                setCreating(true);
              }}
            >
              {t('new')}
            </Button>
          ) : undefined
        }
      />
      {notice === 'created' ? (
        <Banner tone="success" className="mb-4">
          {t('created')}
        </Banner>
      ) : null}
      {creating ? (
        <NewVersionDialog
          operatorId={operatorId}
          base={own?.mappings ?? []}
          onDone={(r) => {
            setNotice(r);
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <div className="flex flex-col gap-6">
          <section aria-label={t('current.title')}>
            <h2 className="mb-2 text-base font-semibold">{t('current.title')}</h2>
            {current.size === 0 ? (
              <p className="text-sm text-ink2">{t('current.none')}</p>
            ) : (
              [...current].map((v) => (
                <VersionCard key={`${v.entity_party_id}-${v.version}`} v={v} isCurrent />
              ))
            )}
          </section>
          <section aria-label={t('history.title')}>
            <h2 className="mb-2 text-base font-semibold">{t('history.title')}</h2>
            {history.length === 0 ? (
              <p className="text-sm text-ink2">{t('history.empty')}</p>
            ) : (
              <div className="flex flex-col gap-4">
                {history.map((v) => (
                  <VersionCard key={`${v.entity_party_id}-${v.version}`} v={v} />
                ))}
              </div>
            )}
            <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
          </section>
        </div>
      ) : null}
    </>
  );
}

function VersionCard({ v, isCurrent = false }: { v: Version; isCurrent?: boolean }) {
  const t = useT(ACCOUNT_MAPPINGS_MESSAGES);
  const locale = useLocale();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>
          {t('version.label', {
            n: v.version ?? 0,
            date: formatDate(v.valid_from, undefined, locale),
          })}
        </CardTitle>
        {isCurrent ? <Badge tone="ok">{t('version.current')}</Badge> : null}
      </CardHeader>
      <CardContent>
        <p className="mb-2 text-sm text-ink2">
          {t('version.entity', { entity: '' })}
          <PayeeLabel kind={undefined} id={v.entity_party_id} />
        </p>
        <DataTable<Mapping>
          emptyText={t('lines.empty')}
          rows={v.mappings}
          rowKey={(m, i) => `${m.purpose}-${m.transaction_type ?? ''}-${i}`}
          columns={[
            {
              key: 'purpose',
              header: t('col.purpose'),
              cell: (m) => <AccountLabel value={m.purpose} />,
            },
            {
              key: 'type',
              header: t('col.transactionType'),
              cell: (m) => m.transaction_type ?? '—',
            },
            { key: 'debit', header: t('col.debit'), cell: (m) => m.debit_account },
            { key: 'credit', header: t('col.credit'), cell: (m) => m.credit_account },
          ]}
        />
      </CardContent>
    </Card>
  );
}
