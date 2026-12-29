'use client';
// Relevé du commerçant par article et par taux (FR-027), sous le relevé des écritures. Le serveur
// le calcule en entier à chaque demande : il n'est lu que sur un clic. Les valeurs, taxe comprise
// (ADR-445), viennent du serveur ; l'écran n'additionne que la ligne de total.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { RequireOperation } from '@/components/require-operation';
import { CsvDownloadButton } from '@/features/finance/csv-download';
import { bffGet } from '@/lib/api/bff-client';
import { BUSY_RETRIES, busyDelayMs, isBusy } from '@/lib/api/busy-retry';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { MERCHANT_PAYOUTS_MESSAGES } from './messages';

type Statement = Ok<'getMerchantArticleStatement'>;
type Line = Statement['data'][number];
interface Params extends Record<string, string> {
  operator_id: string;
  event_id: string;
  party_id: string;
}

export function MerchantArticleStatement(props: Params) {
  return (
    <RequireOperation op="getMerchantArticleStatement">
      {/* Un autre commerçant ou événement redemande un clic. */}
      <Articles key={`${props.event_id}:${props.party_id}`} params={{ ...props }} />
    </RequireOperation>
  );
}

function Articles({ params }: { params: Params }) {
  const t = useT(MERCHANT_PAYOUTS_MESSAGES);
  const locale = useLocale();
  const [asked, setAsked] = useState(false);
  const q = useQuery({
    queryKey: ['getMerchantArticleStatement', params],
    queryFn: () => bffGet<Statement>('getMerchantArticleStatement', params),
    enabled: asked,
    // Aucune relecture non demandée, sauf après un `503` : le calcul attendait son tour.
    retry: (failures, error) => isBusy(error) && failures < BUSY_RETRIES,
    retryDelay: (_, error) => busyDelayMs(error),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const lines = q.data?.data ?? [];
  const currency = q.data?.currency ?? 'XOF';
  const total = (key: 'sold_amount' | 'voided_amount' | 'net_amount') =>
    lines.reduce((sum, line) => sum + line[key], 0);
  // Une vente sans détail n'a pas de taux : le total de la taxe serait incomplet, il n'est pas donné.
  const taxComplete = lines.every((line) => line.net_tax_amount !== null);
  const taxTotal = (key: 'net_tax_amount' | 'net_amount_excl_tax') =>
    taxComplete ? lines.reduce((sum, line) => sum + (line[key] ?? 0), 0) : null;
  const tax = (minor: number | null) => (
    <TD className="text-right align-top">
      {minor === null ? '—' : <Money minor={minor} currency={currency} />}
    </TD>
  );
  const amount = (minor: number, quantity: number | null) => (
    <TD className="text-right align-top">
      <Money minor={minor} currency={currency} />
      {quantity === null ? null : (
        <span className="block text-xs text-ink2">
          {t('articles.quantity', { n: quantity.toLocaleString(locale) })}
        </span>
      )}
    </TD>
  );
  const name = (line: Line) =>
    line.item_id === null
      ? t('articles.noDetail')
      : locale === 'fr'
        ? line.label_fr
        : line.label_en;
  return (
    <section className="mt-6" aria-labelledby="articles-title">
      <Card>
        <CardHeader>
          <CardTitle id="articles-title">{t('articles.title')}</CardTitle>
          <p className="text-sm text-ink2">{t('articles.subtitle')}</p>
        </CardHeader>
        {!asked ? (
          <div className="p-8 text-center">
            <Button variant="secondary" onClick={() => setAsked(true)}>
              {t('articles.show')}
            </Button>
          </div>
        ) : q.isFetching && !q.data ? (
          <p role="status" className="p-8 text-center text-sm text-ink2">
            {t(q.failureCount > 0 ? 'articles.preparing' : 'articles.loading')}
          </p>
        ) : q.error ? (
          <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
        ) : lines.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink2">{t('articles.empty')}</p>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>{t('articles.col.item')}</TH>
                <TH className="text-right">{t('articles.col.sold')}</TH>
                <TH className="text-right">{t('articles.col.voided')}</TH>
                <TH className="text-right">{t('articles.col.net')}</TH>
                <TH className="text-right">{t('articles.col.tax')}</TH>
                <TH className="text-right">{t('articles.col.exclTax')}</TH>
              </TR>
            </THead>
            <TBody>
              {lines.map((line) => (
                <TR key={`${line.item_id}:${line.vat_rate_bps}`}>
                  <TD className="align-top">
                    {name(line)}
                    {line.vat_rate_bps === null ? null : (
                      <span className="block text-xs text-ink2">
                        {t('articles.rate', {
                          pct: (line.vat_rate_bps / 100).toLocaleString(locale),
                        })}
                      </span>
                    )}
                  </TD>
                  {amount(line.sold_amount, line.sold_quantity)}
                  {amount(line.voided_amount, line.voided_quantity)}
                  {amount(line.net_amount, line.net_quantity)}
                  {tax(line.net_tax_amount)}
                  {tax(line.net_amount_excl_tax)}
                </TR>
              ))}
              <TR>
                <TD className="font-medium">{t('articles.total')}</TD>
                {amount(total('sold_amount'), null)}
                {amount(total('voided_amount'), null)}
                {amount(total('net_amount'), null)}
                {tax(taxTotal('net_tax_amount'))}
                {tax(taxTotal('net_amount_excl_tax'))}
              </TR>
            </TBody>
          </Table>
        )}
        {lines.length > 0 && !taxComplete ? (
          <p className="px-5 py-3 text-xs text-ink2">{t('articles.taxIncomplete')}</p>
        ) : null}
      </Card>
      <div className="mt-3">
        <CsvDownloadButton
          op="getMerchantArticleStatement"
          params={{ ...params, format: 'csv' }}
          label={t('articles.csv')}
          fallbackName="releve-articles.csv"
          disabled={q.data !== undefined && lines.length === 0}
        />
      </div>
    </section>
  );
}
