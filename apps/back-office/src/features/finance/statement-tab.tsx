'use client';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Combobox } from '@/components/ui/combobox';
import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CsvDownloadButton } from './csv-download';
import { financeMessages } from './messages';
import { FinanceTable } from './finance-table';
import type { FinanceEvent } from './use-finance-event';

type Statement = Ok<'getPartyStatement'>;
type Line = Statement['data'][number];
type Kind = Statement['party_kind'];
interface PartyChoice {
  id: string;
  kind: Kind;
  partyId?: string;
}

export function StatementTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const { operatorId, profile, roles } = useStaff();

  const parties = useMemo<PartyChoice[]>(() => {
    const list: PartyChoice[] = [
      { id: 'ORGANIZER', kind: 'ORGANIZER', partyId: event.organizer_id },
      { id: 'OPERATOR', kind: 'OPERATOR' },
      { id: 'PLATFORM', kind: 'PLATFORM' },
    ];
    // Seuls les commerçants des affectations MERCHANT_ADMIN : aucune autre source (liste fermée).
    for (const a of profile.assignments) {
      if (a.role === 'MERCHANT_ADMIN' && a.scope_type === 'MERCHANT' && a.scope_id) {
        list.push({ id: `MERCHANT:${a.scope_id}`, kind: 'MERCHANT', partyId: a.scope_id });
      }
    }
    return list;
  }, [event.organizer_id, profile.assignments]);

  const defaultId = roles.has('ORGANIZER_ADMIN')
    ? 'ORGANIZER'
    : roles.has('OPERATOR_ADMIN')
      ? 'OPERATOR'
      : (parties.find((p) => p.kind === 'MERCHANT')?.id ?? 'ORGANIZER');
  const [choice, setChoice] = useState<string | null>(null);
  const party = parties.find((p) => p.id === (choice ?? defaultId)) ?? parties[0]!;

  const params: Record<string, string> = {
    operator_id: operatorId,
    event_id: event.event_id,
    party_kind: party.kind,
    ...(party.partyId ? { party_id: party.partyId } : {}),
  };

  const q = useInfiniteQuery({
    queryKey: ['getPartyStatement', params],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      bffGet<Statement>('getPartyStatement', { ...params, cursor: pageParam, limit: 50 }),
    getNextPageParam: (last) => (last.has_more && last.next_cursor ? last.next_cursor : undefined),
  });
  const lines = q.data?.pages.flatMap((p) => p.data) ?? [];
  const closing = q.data?.pages[0]?.closing_balance;

  const typeLabel = (type: string) => {
    // Modèle `PLATFORM` : une recharge est l'argent reçu converti en UV (écriture `C-CONVERSION`).
    if (type === 'TOPUP' && event.funds_model === 'PLATFORM') return t('statement.type.TOPUP.uv');
    const label = t(`statement.type.${type}`);
    return label === `statement.type.${type}` ? type : label;
  };
  const partyLabel = (p: PartyChoice) =>
    p.kind === 'MERCHANT'
      ? t('statement.party.MERCHANT', { id: p.partyId ?? '' })
      : t(`statement.party.${p.kind}`);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-72">
          <Combobox
            id="statement-party"
            label={t('statement.party')}
            options={parties.map((p) => ({ value: p.id, label: partyLabel(p) }))}
            value={party.id}
            onChange={(v) => (v ? setChoice(v) : undefined)}
            required
            emptyText={t('combo.empty')}
          />
        </div>
        <CsvDownloadButton
          op="getPartyStatement"
          params={{ ...params, format: 'csv' }}
          fallbackName="releve.csv"
        />
      </div>
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {closing !== undefined ? (
        <KeyFigures
          items={[
            {
              label: t('statement.closing'),
              value: <Money minor={closing} currency={event.currency} figures />,
            },
          ]}
        />
      ) : null}
      {q.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{t('statement.title')}</CardTitle>
          </CardHeader>
          <FinanceTable<Line>
            columns={[
              {
                key: 'date',
                header: t('statement.date'),
                cell: (l) => <DateTime iso={l.occurred_at} timeZone={event.timezone} />,
              },
              {
                key: 'type',
                header: t('statement.type'),
                cell: (l) =>
                  l.type === 'TOPUP' && event.funds_model === 'PLATFORM' ? (
                    <PaymentMethodBadge kind="UV" label={typeLabel(l.type)} />
                  ) : (
                    typeLabel(l.type)
                  ),
              },
              { key: 'label', header: t('statement.label'), cell: (l) => l.label ?? '' },
              {
                key: 'amount',
                align: 'right',
                header: t('statement.amount'),
                cell: (l) => (
                  <>
                    {l.amount > 0 ? '+' : ''}
                    <Money minor={l.amount} currency={event.currency} />
                  </>
                ),
              },
            ]}
            rows={lines}
            emptyText={q.isPending ? '…' : t('statement.empty')}
            rowKey={(l, i) => `${l.transaction_id}:${i}`}
          />
        </Card>
      )}
      <LoadMore
        hasMore={q.hasNextPage}
        onLoadMore={() => void q.fetchNextPage()}
        loading={q.isFetchingNextPage}
      />
    </section>
  );
}
