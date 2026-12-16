'use client';
// OPE-09 : justificatif du versement unique au prestataire (FR-009, ADR-313). Une ligne par droit soldé ; le total
// est celui de la réponse (jamais recalculé ici). Visible pour l'`OPERATOR_ADMIN` seulement : l'API le refuse à la
// plateforme (OP-N237, A10) ; l'écran ne fait que ne pas proposer ce qu'elle refuse.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { AccountLabel } from '@/features/accounts/account-label';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SidePanel } from '@/components/ui/side-panel';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { payoutsMessages } from './messages';
import { PartyLabel } from './payee-label';

type Payout = components['schemas']['Payout'];
type Justification = Ok<'getOperatorPayoutJustification'>;
type Line = Justification['lines'][number];

/** Versements dont le bénéficiaire est le prestataire de la session, avec « Justificatif » (OPERATOR_ADMIN). */
export function OperatorPayoutJustifications({ ledgerId }: { ledgerId: string }) {
  const { can, roles, operatorId } = useStaff();
  if (!operatorId || !roles.has('OPERATOR_ADMIN') || !can('getOperatorPayoutJustification')) {
    return null;
  }
  return <Own ledgerId={ledgerId} operatorId={operatorId} />;
}

function Own({ ledgerId, operatorId }: { ledgerId: string; operatorId: string }) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const list = useCursorList<Payout>('listPayouts', { ledger_id: ledgerId });
  const [open, setOpen] = useState<Payout | null>(null);
  const own = list.items.filter((p) => p.beneficiary_party_id === operatorId);
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{t('justification.list')}</CardTitle>
      </CardHeader>
      <CardContent>
        {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
        {list.loading && list.items.length === 0 ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : !list.error ? (
          <DataTable<Payout>
            emptyText={t('justification.empty')}
            rows={own}
            rowKey={(p) => p.payout_id}
            columns={[
              {
                key: 'date',
                header: t('justification.col.date'),
                cell: (p) => <DateTime iso={p.initiated_at} />,
              },
              {
                key: 'amount',
                header: t('justification.col.amount'),
                cell: (p) => <Money minor={p.amount} currency={p.currency} />,
              },
              {
                key: 'status',
                header: t('justification.col.status'),
                cell: (p) => <Badge tone="neutral">{t(`justification.status.${p.status}`)}</Badge>,
              },
              {
                key: 'open',
                header: '',
                cell: (p) => (
                  <Button size="sm" variant="ghost" onClick={() => setOpen(p)}>
                    {t('justification.open')}
                  </Button>
                ),
              },
            ]}
          />
        ) : null}
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </CardContent>
      {open ? <JustificationPanel payout={open} onClose={() => setOpen(null)} /> : null}
    </Card>
  );
}

export function JustificationPanel({ payout, onClose }: { payout: Payout; onClose: () => void }) {
  const t = useT(payoutsMessages);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getOperatorPayoutJustification', payout.ledger_id, payout.payout_id],
    queryFn: () =>
      bffGet<Justification>('getOperatorPayoutJustification', {
        ledger_id: payout.ledger_id,
        payout_id: payout.payout_id,
      }),
  });
  return (
    <SidePanel open title={t('justification.title')} onClose={onClose} width="lg">
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? (
        <>
          <DataTable<Line>
            emptyText={t('justification.lines.empty')}
            rows={q.data.lines}
            rowKey={(l) => `${l.party_id}-${l.account_code}`}
            columns={[
              {
                key: 'party',
                header: t('justification.col.party'),
                cell: (l) => <PartyLabel kind={l.party_kind} id={l.party_id} />,
              },
              {
                key: 'account',
                header: t('justification.col.account'),
                cell: (l) => <AccountLabel value={l.account_code} />,
              },
              {
                key: 'amount',
                header: t('justification.col.amount.line'),
                cell: (l) => <Money minor={l.amount} currency={payout.currency} />,
              },
            ]}
          />
          <p className="mt-4 text-sm font-semibold">
            {t('justification.total')} : <Money minor={q.data.total} currency={payout.currency} />
          </p>
        </>
      ) : null}
    </SidePanel>
  );
}
