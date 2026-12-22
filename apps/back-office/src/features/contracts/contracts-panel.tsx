'use client';
// Versions d'un contrat (plateforme–prestataire ou prestataire–organisateur), premier contrat et nouvelle version
// à deux personnes. Une nouvelle version répond 202 : l'écran n'affiche jamais la version comme faite, il renvoie
// vers la demande et laisse la liste inchangée.
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { ContractForm, type Contract, type ContractKind, type FormResult } from './contract-form';
import { CONTRACT_MESSAGES, enumLabel } from './messages';

export type { ContractKind };

export function ContractsPanel({
  kind,
  operatorId,
  organizerId,
}: {
  kind: ContractKind;
  operatorId: string;
  organizerId?: string; // obligatoire si kind = 'organizer'
}) {
  const t = useT(CONTRACT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const plural = new Intl.PluralRules(locale);
  const { can } = useStaff();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState(0);
  const [outcome, setOutcome] = useState<FormResult | null>(null);
  const platform = kind === 'platform';
  const list = useCursorList<Contract>(
    platform ? 'listPlatformContracts' : 'listOrganizerContracts',
    platform ? { operator_id: operatorId } : { operator_id: operatorId, organizer_id: organizerId },
  );
  // La liste va de la plus récente à la plus ancienne (contrat de l'API).
  const latest = list.items[0];
  const none = t('none');
  const createOp = platform ? 'createPlatformContract' : 'createOrganizerContract';
  const versionOp = platform ? 'createPlatformContractVersion' : 'createOrganizerContractVersion';
  const loaded = !list.loading && !list.error;
  const canCreate = loaded && latest === undefined && can(createOp);
  const canVersion = loaded && latest !== undefined && can(versionOp);
  const bearer = (v: string | null | undefined) => (v ? enumLabel(t, 'bearer', v) : none);

  const columns = [
    { key: 'version', header: t('col.version'), cell: (c: Contract) => c.version },
    {
      key: 'from',
      header: t('col.validFrom'),
      cell: (c: Contract) => <DateTime iso={c.valid_from} long />,
    },
    ...(platform
      ? [
          {
            key: 'fee',
            header: t('col.feeMode'),
            cell: (c: Contract) =>
              c.platform_fee_mode ? enumLabel(t, 'feeMode', c.platform_fee_mode) : none,
          },
        ]
      : [
          {
            key: 'loss',
            header: t('col.offlineLoss'),
            cell: (c: Contract) => bearer(c.offline_loss_bearer),
          },
          {
            key: 'cash',
            header: t('col.cashDiff'),
            cell: (c: Contract) => bearer(c.cash_diff_bearer),
          },
          {
            key: 'breakage',
            header: t('col.breakage'),
            cell: (c: Contract) =>
              c.breakage_organizer_bps === null || c.breakage_organizer_bps === undefined
                ? none
                : t('bps', {
                    pct: c.breakage_organizer_bps / 100,
                    bps: c.breakage_organizer_bps,
                  }),
          },
          {
            key: 'delay',
            header: t('col.payoutDelay'),
            cell: (c: Contract) =>
              c.payout_delay === null || c.payout_delay === undefined
                ? t('payoutDelay.default')
                : t(
                    `payoutDelay.${c.payout_day_type ?? 'value'}.${plural.select(c.payout_delay)}`,
                    { n: c.payout_delay },
                  ),
          },
        ]),
    {
      key: 'basis',
      header: t('col.feeBasis'),
      cell: (c: Contract) => enumLabel(t, 'basis', c.operator_fee_basis),
    },
    {
      key: 'chargeback',
      header: t('col.chargeback'),
      cell: (c: Contract) => bearer(c.chargeback_bearer),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{t('title')}</CardTitle>
        {canCreate || canVersion ? (
          <Button
            type="button"
            onClick={() => {
              setOutcome(null);
              setSession((n) => n + 1);
              setOpen(true);
            }}
          >
            {t(canCreate ? 'create.open' : 'version.open')}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {outcome?.kind === 'pending' ? (
          <Banner tone="gold" className="mb-4">
            {t('pending')}{' '}
            <Link className="underline" href={`/${locale}/approvals/${outcome.approvalRequestId}`}>
              {t('pending.link')}
            </Link>
          </Banner>
        ) : null}
        {outcome?.kind === 'created' ? (
          <Banner tone="info" className="mb-4">
            {t('created')}
          </Banner>
        ) : null}
        {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
        {list.loading && list.items.length === 0 ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : !list.error ? (
          <DataTable<Contract>
            emptyText={t('empty')}
            rows={list.items}
            rowKey={(c) => c.contract_id}
            columns={columns}
          />
        ) : null}
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </CardContent>
      {open ? (
        <ContractForm
          // Une clé d'idempotence par ouverture.
          key={session}
          kind={kind}
          operatorId={operatorId}
          organizerId={organizerId}
          latest={latest}
          onDone={(r) => {
            setOutcome(r);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </Card>
  );
}
