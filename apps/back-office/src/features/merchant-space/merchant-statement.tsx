'use client';
// MCH-07 : relevé du commerçant pour un événement. `party_id` est le commerçant de l'espace, jamais l'adresse.
import { useInfiniteQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { CsvDownloadButton } from '@/features/finance/csv-download';
import { financeMessages } from '@/features/finance/messages';
import { MerchantArticleStatement } from '@/features/merchant-payouts/merchant-article-statement';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { MERCHANT_SPACE_MESSAGES } from './messages';
import { useMerchantEvents, useMerchantId } from './use-merchant-space';

type Statement = Ok<'getPartyStatement'>;

export function MerchantStatement({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="getPartyStatement">
      <Screen eventId={eventId} />
    </RequireOperation>
  );
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const merchantId = useMerchantId();
  const { operatorId } = useStaff();
  if (!merchantId || operatorId === '') {
    return (
      <>
        <PageHeader title={t('statement.title')} />
        <Banner tone="info">
          {t(merchantId ? 'statement.noOperator' : 'statement.noMerchant')}
        </Banner>
      </>
    );
  }
  return <Loaded eventId={eventId} merchantId={merchantId} operatorId={operatorId} />;
}

function Loaded({
  eventId,
  merchantId,
  operatorId,
}: {
  eventId: string;
  merchantId: string;
  operatorId: string;
}) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const tf = useT(financeMessages);
  const locale = useLocale();
  const events = useMerchantEvents(merchantId);
  const ev = events.items.find((e) => e.event_id === eventId);
  const tz = ev?.timezone ?? undefined;
  const params: Record<string, string> = {
    operator_id: operatorId,
    event_id: eventId,
    party_kind: 'MERCHANT',
    party_id: merchantId,
  };
  const q = useInfiniteQuery({
    queryKey: ['getPartyStatement', params],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      bffGet<Statement>('getPartyStatement', { ...params, cursor: pageParam, limit: 50 }),
    getNextPageParam: (last) => (last.has_more && last.next_cursor ? last.next_cursor : undefined),
  });
  const lines = q.data?.pages.flatMap((p) => p.data) ?? [];
  const first = q.data?.pages[0];
  const currency = first?.currency ?? 'XOF';
  const typeLabel = (type: string) => {
    const label = tf(`statement.type.${type}`);
    return label === `statement.type.${type}` ? type : label;
  };
  return (
    <>
      <PageHeader
        title={ev ? `${t('statement.title')} · ${ev.name}` : t('statement.title')}
        subtitle={t('statement.subtitle')}
        back={{
          href: `/${locale}/merchant/events/${eventId}`,
          label: t('statement.back'),
        }}
        actions={
          <CsvDownloadButton
            op="getPartyStatement"
            params={{ ...params, format: 'csv' }}
            label={t('statement.csv')}
            fallbackName="releve.csv"
          />
        }
      />
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {first?.closing_balance !== undefined ? (
        <KeyFigures
          items={[
            {
              label: t('statement.closing'),
              value: <Money minor={first.closing_balance} currency={currency} figures />,
            },
          ]}
        />
      ) : null}
      {q.error ? null : (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>{t('statement.title')}</CardTitle>
          </CardHeader>
          {lines.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink2">
              {q.isPending ? '…' : t('statement.empty')}
            </p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>{t('statement.date')}</TH>
                  <TH>{t('statement.type')}</TH>
                  <TH>{t('statement.label')}</TH>
                  <TH className="text-right">{t('statement.amount')}</TH>
                </TR>
              </THead>
              <TBody>
                {lines.map((l, i) => (
                  <TR key={`${l.transaction_id}:${i}`}>
                    <TD>
                      <DateTime iso={l.occurred_at} timeZone={tz} />
                    </TD>
                    <TD>{typeLabel(l.type)}</TD>
                    <TD>{l.label ?? ''}</TD>
                    <TD className="text-right">
                      {l.amount > 0 ? '+' : ''}
                      <Money minor={l.amount} currency={currency} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      )}
      <LoadMore
        hasMore={q.hasNextPage}
        onLoadMore={() => void q.fetchNextPage()}
        loading={q.isFetchingNextPage}
      />
      <MerchantArticleStatement operator_id={operatorId} event_id={eventId} party_id={merchantId} />
    </>
  );
}
