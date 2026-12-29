// Relevé d'un commerçant par article et par taux (`getMerchantArticleStatement`, mission AL,
// WP16 ; SPEC §8.1, §12.3). Lecture seule, sous la RLS du prestataire. Libellés, taux et montants
// sont les valeurs figées de `sale_line` ; un article renommé garde une ligne, sous le libellé de
// sa version de catalogue la plus récente, et un taux changé en ouvre une autre.
// Vente : une écriture `PURCHASE`, ou la vente tardive réglée par une résolution (`LATE_SALE`,
// « écrite comme une vente », ADR-433), qui n'a pas de lignes. L'indemnisation (§9.6) et la
// compensation (ADR-444) ne sont pas des ventes. Montant d'une vente : le crédit du compte du
// commerçant hors lignes de frais, comme « Ventes brutes » du relevé ; une annulation (toujours
// totale) le reprend en entier.
import { Injectable } from '@nestjs/common';
import { amountJson } from '../closing/closing-steps.dto';
import { Csv, type CsvColumn } from '../common/csv';
import type { TxClient } from '../db/tenant-tx';
import { PartyStatementService, type StatementEventRow } from './party-statement.service';

export interface MerchantArticleStatementLineDto {
  item_id: string | null;
  label_fr: string | null;
  label_en: string | null;
  vat_rate_bps: number | null;
  sold_quantity: number | null;
  sold_amount: number;
  voided_quantity: number | null;
  voided_amount: number;
  net_quantity: number | null;
  net_amount: number;
  net_tax_amount: number | null;
  net_amount_excl_tax: number | null;
}

export interface MerchantArticleStatementDto {
  event_id: string;
  party_id: string;
  currency: string;
  data: MerchantArticleStatementLineDto[];
}

const text = (key: keyof MerchantArticleStatementLineDto): CsvColumn => ({
  key,
  header: key,
  kind: 'text',
});
const number = (key: keyof MerchantArticleStatementLineDto): CsvColumn => ({
  key,
  header: key,
  kind: 'number',
});

const CSV_COLUMNS: readonly CsvColumn[] = [
  text('item_id'),
  text('label_fr'),
  text('label_en'),
  number('vat_rate_bps'),
  number('sold_quantity'),
  number('sold_amount'),
  number('voided_quantity'),
  number('voided_amount'),
  number('net_quantity'),
  number('net_amount'),
  number('net_tax_amount'),
  number('net_amount_excl_tax'),
];

interface Row {
  item_id: string | null;
  label_fr: string | null;
  label_en: string | null;
  vat_rate_bps: number | null;
  sold_quantity: string | null;
  sold_amount: string;
  voided_quantity: string | null;
  voided_amount: string;
  net_tax: string | null;
}

// Taxe d'une ligne de vente (ADR-445) : `line_total × taux / (10 000 + taux)`, arrondie au plus
// proche, la moitié vers le haut (montants positifs), en division entière exacte. Sans ligne de
// vente : NULL. Additionnée ensuite ; l'annulation retire la taxe de la même vente.
const LINE_TAX = `div(2 * l.line_total::numeric * l.vat_rate_bps + 10000 + l.vat_rate_bps,
               2 * (10000 + l.vat_rate_bps))`;

// Index suivis : écritures par (compte, numéro), transaction et lignes par leur clé, annulation et
// résolution par leur index unique. Les ventes sans ligne forment le groupe `item_id` nul. Les
// sommes sont rendues en texte : entiers exacts.
const SQL = `
  WITH sale AS MATERIALIZED (
    SELECT t.id, sum(-p.amount) AS amount, r.id IS NOT NULL AS voided
      FROM posting p
      JOIN journal_transaction t ON t.id = p.transaction_id AND t.ledger_id = p.ledger_id
      LEFT JOIN journal_transaction r ON r.reverses_id = t.id
     WHERE p.account_id = ANY($1::uuid[]) AND p.fee_rule_id IS NULL
       AND (t.type = 'PURCHASE'
            OR (t.type = 'ADJUSTMENT' AND EXISTS (
                  SELECT 1 FROM anomaly_resolution a
                   WHERE a.transaction_id = t.id AND a.form = 'LATE_SALE')))
     GROUP BY t.id, r.id),
  article AS (
    SELECT l.item_id, l.vat_rate_bps,
           (array_agg(l.label_fr ORDER BY l.catalog_version DESC))[1] AS label_fr,
           (array_agg(l.label_en ORDER BY l.catalog_version DESC))[1] AS label_en,
           sum(l.quantity) AS sold_quantity,
           sum(coalesce(l.line_total, s.amount)) AS sold_amount,
           sum(l.quantity) FILTER (WHERE s.voided) AS voided_quantity,
           sum(coalesce(l.line_total, s.amount)) FILTER (WHERE s.voided) AS voided_amount,
           sum(${LINE_TAX}) AS sold_tax,
           sum(${LINE_TAX}) FILTER (WHERE s.voided) AS voided_tax
      FROM sale s LEFT JOIN sale_line l ON l.transaction_id = s.id
     GROUP BY l.item_id, l.vat_rate_bps)
  SELECT item_id, label_fr, label_en, vat_rate_bps, sold_quantity::text, sold_amount::text,
         voided_quantity::text, coalesce(voided_amount, 0)::text AS voided_amount,
         (sold_tax - coalesce(voided_tax, 0))::text AS net_tax
    FROM article
   ORDER BY item_id IS NULL, label_fr, item_id, vat_rate_bps`;

function toLine(row: Row): MerchantArticleStatementLineDto {
  const sold = BigInt(row.sold_amount);
  const voided = BigInt(row.voided_amount);
  const detailed = row.item_id !== null;
  const soldQuantity = BigInt(row.sold_quantity ?? 0);
  const voidedQuantity = BigInt(row.voided_quantity ?? 0);
  const net = sold - voided;
  const tax = row.net_tax === null ? null : BigInt(row.net_tax);
  return {
    item_id: row.item_id,
    label_fr: row.label_fr,
    label_en: row.label_en,
    vat_rate_bps: row.vat_rate_bps,
    sold_quantity: detailed ? amountJson(soldQuantity) : null,
    sold_amount: amountJson(sold),
    voided_quantity: detailed ? amountJson(voidedQuantity) : null,
    voided_amount: amountJson(voided),
    net_quantity: detailed ? amountJson(soldQuantity - voidedQuantity) : null,
    net_amount: amountJson(net),
    net_tax_amount: tax === null ? null : amountJson(tax),
    net_amount_excl_tax: tax === null ? null : amountJson(net - tax),
  };
}

@Injectable()
export class MerchantArticleStatementService {
  constructor(private readonly statements: PartyStatementService) {}

  /** L'appelant a déjà passé `authorizeStatement` pour ce commerçant et cet événement. */
  async read(
    client: TxClient,
    event: StatementEventRow,
    merchantId: string,
  ): Promise<MerchantArticleStatementDto> {
    const accounts = await this.statements.accounts(client, 'MERCHANT', event, merchantId);
    // La compilation à la volée coûtait 1,3 s sur 33 000 ventes, pour 0,3 s de lecture.
    await client.query('SET LOCAL jit = off');
    const { rows } = await client.query<Row>(SQL, [accounts.map((a) => a.id)]);
    return {
      event_id: event.id,
      party_id: merchantId,
      currency: event.currency,
      data: rows.map(toLine),
    };
  }

  csv(statement: MerchantArticleStatementDto): string {
    return Csv.write(
      statement.data.map((line) => ({ ...line })),
      CSV_COLUMNS,
    );
  }
}
