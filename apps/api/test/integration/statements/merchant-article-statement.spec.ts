// Relevé d'un commerçant par article et par taux (mission AL, lot WP16 ; FR-027 ; SPEC §8.1,
// §12.3). Les ventes passent par les routes : en ligne avec lignes, hors ligne sans détail, vente
// tardive et manque réglés par une résolution, annulations. Le total du relevé égale les ventes du
// grand livre.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Csv, type CsvColumn } from '../../../src/common/csv';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { asOperator } from '../vendors/vendor-fixtures';
import { ResolutionApiWorld } from '../anomalies/resolution-fixtures';
import type { PayMedia, PayTerminal } from '../payments/payments-fixtures';
import { ReversalWorld } from '../reversals/reversal-fixtures';

jest.setTimeout(600_000);

interface Line {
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

const COLUMNS: CsvColumn[] = [
  'item_id',
  'label_fr',
  'label_en',
  'vat_rate_bps',
  'sold_quantity',
  'sold_amount',
  'voided_quantity',
  'voided_amount',
  'net_quantity',
  'net_amount',
  'net_tax_amount',
  'net_amount_excl_tax',
].map((key) => ({ key, header: key, kind: 'text' }));

describe('relevé d’un commerçant par article et par taux (WP16)', () => {
  let w: ResolutionApiWorld;
  let reversals: ReversalWorld;
  let term: PayTerminal;
  let merchantId: string;
  let beer: string;
  let sandwich: string;
  let m: PayMedia;

  const url = (query = '', merchant = merchantId) =>
    `/operators/${w.op}/events/${w.eventId}/statements/merchant-articles?party_id=${merchant}${query}`;
  const statement = async () => {
    const res = await w.call('GET', url(), w.author);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantArticleStatement', res.body)).toEqual([]);
    expect(res.body).toMatchObject({ event_id: w.eventId, party_id: merchantId, currency: 'XOF' });
    return res.body.data as Line[];
  };
  const find = (lines: Line[], item: string | null, rate: number | null = 1800) =>
    lines.find((l) => l.item_id === item && (item === null || l.vat_rate_bps === rate));
  const noDetail = async () => find(await statement(), null)?.sold_amount ?? 0;

  const sell = async (sale: Array<[number, number]>): Promise<string> => {
    const { pw } = w.pw;
    const res = await pw.pay(term, pw.catalogBody(term, { tap: pw.tap(m) }, sale));
    if (res.status !== 201) throw new Error(`vente refusée : ${res.status} ${res.text}`);
    return String(res.body.transaction_id);
  };
  const updateBeer = async (labelFr: string, labelEn: string, rate: number) => {
    await withOwner((db) =>
      asOperator(db, w.op, () =>
        db.query('SELECT * FROM update_catalog_item($1, NULL, $2, $3, NULL, $4, NULL, $5)', [
          beer,
          labelFr,
          labelEn,
          rate,
          w.author.userId,
        ]),
      ),
    );
    await w.pw.pw.serveCatalog(term.t.deviceId);
  };
  /** Ventes (et ventes tardives réglées) du commerçant au grand livre, et leurs annulations. */
  const ledger = async () => {
    const [row] = await ownerRows<{ sold: string; voided: string }>(
      `SELECT coalesce(sum(-p.amount), 0)::text AS sold,
              coalesce(sum(-p.amount) FILTER (WHERE EXISTS (
                SELECT 1 FROM journal_transaction r WHERE r.reverses_id = t.id)), 0)::text AS voided
         FROM posting p
         JOIN journal_transaction t ON t.id = p.transaction_id
         JOIN account a ON a.id = p.account_id AND a.purpose = 'MERCHANT'
         JOIN merchant_participation mp ON mp.id = a.participation_id AND mp.merchant_id = $1
        WHERE p.fee_rule_id IS NULL AND (t.type = 'PURCHASE' OR EXISTS (
                SELECT 1 FROM anomaly_resolution ar
                 WHERE ar.transaction_id = t.id AND ar.form = 'LATE_SALE'))`,
      [merchantId],
    );
    return { sold: Number(row!.sold), voided: Number(row!.voided) };
  };
  const expectTotals = async () => {
    const lines = await statement();
    const sum = (key: 'sold_amount' | 'voided_amount' | 'net_amount') =>
      lines.reduce((total, l) => total + l[key], 0);
    const want = await ledger();
    expect({ sold: sum('sold_amount'), voided: sum('voided_amount') }).toEqual(want);
    expect(sum('net_amount')).toBe(want.sold - want.voided);
  };

  beforeAll(async () => {
    w = await ResolutionApiWorld.create();
    reversals = new ReversalWorld(w.pw.pw);
    const { pw } = w.pw;
    // Commission et taxe : elles ne doivent entrer dans aucun montant du relevé.
    await w.force(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                             beneficiary_purpose, basis, rate_bps, fixed_amount, tax_code,
                             tax_inclusive, trigger, valid_from, version)
       VALUES ($1, 'PARTICIPATION', $2, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', 1200, 0, 'VAT', true,
               'REALTIME', '2026-01-01', 1)`,
      [w.op, pw.pos.participationId],
    );
    await w.force(
      `UPDATE jurisdiction_profile SET rules = '{"taxes": {"VAT": {"rate_bps": 1800}}}'
        WHERE id = (SELECT jurisdiction_id FROM event WHERE id = $1)`,
      [w.eventId],
    );
    merchantId = pw.pos.merchantId;
    [beer, sandwich] = [pw.items[0]!.id, pw.items[1]!.id];
    term = await pw.terminal();
    m = (await pw.media(1, 200_000))[0]!;
  });
  afterAll(async () => {
    await w?.close();
  });

  it('commerçant sans vente : aucune ligne', async () => {
    expect(await statement()).toEqual([]);
  });

  it('total égal aux ventes détaillées, annulation déduite, quantités comprises', async () => {
    await sell([
      [0, 2],
      [1, 1],
    ]);
    const cancelled = await sell([[0, 1]]);
    expect((await reversals.reverse(term, cancelled)).status).toBe(201);
    const lines = await statement();
    expect(find(lines, beer)).toEqual({
      item_id: beer,
      label_fr: 'Bière',
      label_en: 'Beer',
      vat_rate_bps: 1800,
      sold_quantity: 3,
      sold_amount: 9000,
      voided_quantity: 1,
      voided_amount: 3000,
      net_quantity: 2,
      net_amount: 6000,
      net_tax_amount: 915,
      net_amount_excl_tax: 5085,
    });
    expect(find(lines, sandwich)).toMatchObject({ sold_quantity: 1, net_amount: 1500 });
    expect(find(lines, null)).toBeUndefined();
    await expectTotals();
  });

  it('article renommé : une seule ligne ; taux changé : une ligne par taux, valeurs figées', async () => {
    await updateBeer('Bière blonde', 'Lager', 1800);
    await sell([[0, 1]]);
    let lines = await statement();
    expect(lines.filter((l) => l.item_id === beer)).toHaveLength(1);
    expect(find(lines, beer)).toMatchObject({
      label_fr: 'Bière blonde',
      label_en: 'Lager',
      sold_quantity: 4,
      net_amount: 9000,
    });
    await updateBeer('Bière blonde', 'Lager', 1000);
    await sell([[0, 2]]);
    lines = await statement();
    expect(find(lines, beer, 1800)).toMatchObject({ sold_quantity: 4, net_amount: 9000 });
    expect(find(lines, beer, 1000)).toMatchObject({ sold_quantity: 2, net_amount: 6000 });
    await expectTotals();
  });

  it('taxe par ligne de vente : arrondi avant la somme, moitié exacte, taux, annulation', async () => {
    const { pw } = w.pw;
    const prices = [100, 1001, 700];
    const shop = await pw.newPos(prices.map((p) => [`A ${p}`, `A ${p}`, p]));
    const t = await pw.terminal({ posId: shop.pos.posId, vendorId: shop.vendorId });
    const [a, b, c] = shop.items.map((i) => i.id) as [string, string, string];
    const rate = (item: string, bps: number) =>
      withOwner((db) =>
        asOperator(db, w.op, () =>
          db.query('SELECT * FROM update_catalog_item($1, NULL, NULL, NULL, NULL, $2, NULL, $3)', [
            item,
            bps,
            w.author.userId,
          ]),
        ),
      );
    await rate(a, 1800); // 100 × 1800 / 11800 = 15,25 : 15 par vente, 46 sur le total de 300
    await rate(b, 10000); // 1001 × 10000 / 20000 = 500,5 : la moitié monte, 501
    await rate(c, 0);
    await w.pw.pw.serveCatalog(t.t.deviceId);
    const buy = async (lines: Array<[number, number]>) => {
      const res = await pw.pay(t, {
        ...pw.keypadBody(
          t,
          { tap: pw.tap(m) },
          lines.reduce((n, [i, q]) => n + prices[i]! * q, 0),
        ),
        lines: lines.map(([i, q]) => ({
          product_id: [a, b, c][i]!,
          quantity: q,
          unit_price: prices[i]!,
        })),
      });
      if (res.status !== 201) throw new Error(`vente refusée : ${res.status} ${res.text}`);
      return String(res.body.transaction_id);
    };
    const read = async () =>
      (await w.call('GET', url('', shop.pos.merchantId), w.author)).body.data as Line[];
    const tax = async (item: string) => {
      const l = (await read()).find((x) => x.item_id === item)!;
      return [l.net_amount, l.net_tax_amount, l.net_amount_excl_tax];
    };
    await buy([[0, 1]]);
    await buy([[0, 1]]);
    const third = await buy([
      [0, 1],
      [1, 1],
      [2, 1],
    ]);
    expect(await tax(a)).toEqual([300, 45, 255]);
    expect(await tax(b)).toEqual([1001, 501, 500]);
    expect(await tax(c)).toEqual([700, 0, 700]);
    // Une seule ligne de 3 unités : la taxe de la ligne, 45,76, arrondie à 46.
    const grouped = await buy([[0, 3]]);
    expect(await tax(a)).toEqual([600, 91, 509]);
    expect((await reversals.reverse(t, third)).status).toBe(201);
    expect(await tax(a)).toEqual([500, 76, 424]);
    expect(await tax(b)).toEqual([0, 0, 0]);
    expect((await reversals.reverse(t, grouped)).status).toBe(201);
    expect(await tax(a)).toEqual([200, 30, 170]);
  });

  it('un autre commerçant du même événement n’entre pas dans le relevé', async () => {
    const { pw } = w.pw;
    const before = await statement();
    const other = await pw.newPos();
    const t2 = await pw.terminal({ posId: other.pos.posId, vendorId: other.vendorId });
    const res = await pw.pay(t2, {
      ...pw.keypadBody(t2, { tap: pw.tap(m) }, 1000),
      lines: [{ product_id: other.items[0]!.id, quantity: 1, unit_price: 1000 }],
    });
    expect(res.status).toBe(201);
    expect(await statement()).toEqual(before);
    const theirs = await w.call('GET', url('', other.pos.merchantId), w.author);
    expect(theirs.body.data).toEqual([
      expect.objectContaining({ item_id: other.items[0]!.id, net_amount: 1000 }),
    ]);
  });

  it('vente sans détail d’article : comptée à part, sans quantités ni libellés', async () => {
    const { t, m: media, version } = await w.terminalAndMedia(20_000);
    await w.submit(t, [w.pw.sale(t, media, 2500, version)]);
    expect(find(await statement(), null)).toEqual({
      item_id: null,
      label_fr: null,
      label_en: null,
      vat_rate_bps: null,
      sold_quantity: null,
      sold_amount: 2500,
      voided_quantity: null,
      voided_amount: 0,
      net_quantity: null,
      net_amount: 2500,
      net_tax_amount: null,
      net_amount_excl_tax: null,
    });
    await expectTotals();
  });

  it('vente tardive : comptée sans détail seulement une fois réglée par la résolution', async () => {
    const before = await noDetail();
    const { anomalyId } = await w.lateSale(5000, 9000);
    expect(await noDetail()).toBe(before);
    await w.resolve(anomalyId);
    expect(await noDetail()).toBe(before + 9000);
    await expectTotals();
  });

  it('indemnisation d’une opération refusée : ce n’est pas une vente, rien n’est compté', async () => {
    const before = await statement();
    const { anomalyId } = await w.nonCompliant(2000, 'ORGANIZER');
    const done = await w.resolve(anomalyId);
    expect(done.executed_tx_id).toEqual(expect.any(String));
    expect(await statement()).toEqual(before);
  });

  it('manque soldé puis vente annulée : vendue puis annulée, une seule fois', async () => {
    const before = find(await statement(), null)!;
    const { anomalyId, saleTx } = await w.shortfall(6000, 9000);
    await w.resolve(anomalyId);
    expect(await noDetail()).toBe(before.sold_amount + 9000);
    const organizer = await w.person('ORGANIZER_ADMIN');
    const asked = await w.call('POST', `/payments/${saleTx}/reversal`, organizer, {
      reason: 'CUSTOMER_CANCELLED',
      comment: 'Client parti',
    });
    expect(asked.status).toBe(202);
    const done = await w.approve(
      asked.body.approval_request_id as string,
      await w.person('ORGANIZER_ADMIN'),
    );
    expect(done.body.status).toBe('EXECUTED');
    expect(find(await statement(), null)).toMatchObject({
      sold_amount: before.sold_amount + 9000,
      voided_amount: before.voided_amount + 9000,
      net_amount: before.net_amount,
    });
    await expectTotals();
  });

  it('CSV : colonnes du contrat, mêmes valeurs que le JSON, formules neutralisées, export tracé', async () => {
    const names = ['=1+1', '+33', '-2', '@SUM(A1)', '\tcmd', '\rcmd'];
    for (const [i, name] of names.entries()) {
      await updateBeer(name, name, 2000 + i);
      await sell([[0, 1]]);
    }
    const lines = await statement();
    const res = await w.call('GET', url('&format=csv'), w.author);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="statement-merchant-articles-${w.eventId}.csv"`,
    );
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text.split('\r\n')[0]).toBe(COLUMNS.map((c) => c.header).join(','));
    const rows = Csv.parse(res.text, COLUMNS);
    const cell = (value: string | number | null) => (value === null ? '' : String(value));
    const safe = (value: string | null) =>
      value !== null && /^[=+\-@\t\r]/.test(value) ? `'${value}` : cell(value);
    expect(rows).toEqual(
      lines.map((l) =>
        Object.fromEntries(
          COLUMNS.map(({ key }) => {
            const value = l[key as keyof Line];
            return [key, key.startsWith('label') ? safe(value as string | null) : cell(value)];
          }),
        ),
      ),
    );
    for (const name of names) expect(rows.some((r) => r.label_fr === `'${name}`)).toBe(true);
    const [audit] = await ownerRows<{ after: Record<string, unknown> }>(
      `SELECT after FROM audit_log WHERE operator_id = $1 AND action = 'PARTY_STATEMENT_EXPORTED'
        ORDER BY id DESC LIMIT 1`,
      [w.op],
    );
    expect(audit!.after).toEqual({
      party_kind: 'MERCHANT',
      party_id: merchantId,
      lines: lines.length,
      view: 'ARTICLES',
    });
  });

  it('lecture seule : aucun mouvement ; format et commerçant inconnus refusés', async () => {
    const count = () =>
      ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM journal_transaction WHERE operator_id = $1',
        [w.op],
      ).then((r) => r[0]!.n);
    const before = await count();
    await statement();
    expect(await count()).toBe(before);
    expect((await w.call('GET', url('&format=xml'), w.author)).status).toBe(422);
    expect((await w.call('GET', url('', randomUUID()), w.author)).status).toBe(404);
    expect((await w.call('GET', url('', 'pas-un-uuid'), w.author)).status).toBe(404);
  });
});
