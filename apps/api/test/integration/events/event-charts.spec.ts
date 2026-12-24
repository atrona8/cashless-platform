// Graphes d'un événement (mission 14o, ADR-409) : chaque total est recalculé ici depuis le jeu de ventes, jamais relu
// dans une autre réponse. Jeu : 120 ventes (n = 1 à 120) de 500 + n, vente 7 annulée, ventes n % 10 = 0 hors ligne et trois
// jours plus tôt, commerçant n % 2. Droits : le commerçant ne voit que ses ventes, jamais les recharges ni le terrain.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { Client } from 'pg';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';
import { seedSales, type SalesFixture } from '../backoffice/sales-seed';

const N = Array.from({ length: 120 }, (_, i) => i + 1);
const amount = (ns: number[]): number => ns.reduce((sum, n) => sum + 500 + n, 0);
const valid = N.filter((n) => n !== 7);
const offline = N.filter((n) => n % 10 === 0);

describe('graphes d’un événement', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fx: SalesFixture;
  let merchant0: TestPerson;
  let merchant1AndOtherOrganizer: TestPerson;
  let outsider: TestPerson;
  let otherOrganizer: TestPerson;
  let otherOperator: TestPerson;

  /** Mouvement d'UV sur le portefeuille du jeu (crédit négatif), sans les contreparties : lecture seule. */
  async function move(
    db: Client,
    type: string,
    credited: number,
    at: string,
    reverses: string | null = null,
  ): Promise<string> {
    const id = randomUUID();
    await db.query(
      `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key,
              request_hash, occurred_at, source, reverses_id)
       VALUES ($1::uuid, $2, $3, $4, $5, 'chart:' || $1::text, 'h', $6, 'ONLINE', $7)`,
      [id, w.ops.a, w.ids.ledgerA, fx.eventId, type, at, reverses],
    );
    await db.query(
      `INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
       SELECT $1, $2, $3, 1, id, $4 FROM account
        WHERE ledger_id = $2 AND purpose = 'WALLET_PAID' AND code LIKE 'WAL-%' LIMIT 1`,
      [w.ops.a, w.ids.ledgerA, id, -credited],
    );
    return id;
  }

  async function online(
    db: Client,
    method: string,
    status: string,
    reason: string | null,
    tx: string | null = null,
  ): Promise<void> {
    await db.query(
      `INSERT INTO psp_topup (psp_topup_id, operator_id, ledger_id, event_id, wallet_id, psp_configuration_id,
              method, provider, amount, currency, fee_amount, status, expires_at, requested_by_kind, customer_id,
              topup_tx_id, failure_reason, created_at, succeeded_at)
       VALUES ($1, $2, $3, $4, $1, $1, $5, 'TEST', 5000, 'XOF', $6, $7, '2026-06-01T12:00:00Z', 'CUSTOMER', $1,
               $8, $9, '2026-06-01T09:00:00Z', $10)`,
      [
        randomUUID(),
        w.ops.a,
        w.ids.ledgerA,
        fx.eventId,
        method,
        tx === null ? null : 0,
        status,
        tx,
        reason,
        tx === null ? null : '2026-06-01T09:01:00Z',
      ],
    );
  }

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      fx = await seedSales(db, w, { count: 120, rich: true });
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await move(db, 'TOPUP_CASH', 3000, '2026-06-01T09:10:00Z');
      // Achat « Autre » au guichet (ADR-351, ADR-411) : une recharge, comptée au moyen OTHER.
      await move(db, 'TOPUP_OTHER', 1500, '2026-06-01T09:11:00Z');
      const wave = await move(db, 'TOPUP', 5000, '2026-06-01T09:01:00Z');
      const cancelled = await move(db, 'TOPUP_CASH', 700, '2026-06-01T09:20:00Z');
      await move(db, 'REVERSAL', -700, '2026-06-01T09:21:00Z', cancelled);
      await move(db, 'PROMO_CREDIT', 1000, '2026-06-01T09:30:00Z');
      await move(db, 'ACTIVATION_FEE', -200, '2026-06-01T09:31:00Z');
      await online(db, 'WAVE', 'SUCCEEDED', null, wave);
      await online(db, 'WAVE', 'FAILED', 'PSP_FAILED');
      await online(db, 'WAVE', 'FAILED', 'PSP_FAILED');
      await online(db, 'ORANGE_MONEY', 'EXPIRED', 'EXPIRED');
      await db.query(
        `INSERT INTO anomaly (operator_id, ledger_id, kind, amount, status, created_at) VALUES
           ($1, $2, 'CLOCK_SKEW', 0, 'OPEN', '2026-06-01T11:00:00Z'),
           ($1, $2, 'CLOCK_SKEW', 0, 'RESOLVED', '2026-06-01T11:00:00Z'),
           ($1, $2, 'CASH_DIFF', 0, 'OPEN', '2026-05-29T11:00:00Z')`,
        [w.ops.a, w.ids.ledgerA],
      );
      await db.query('COMMIT');
      const organizer = randomUUID();
      const lonely = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
           ($1, 'ORGANIZER', $3, 'Organisateur 2', NULL), ($2, 'MERCHANT', $3, 'Commerçant isolé', $1)`,
        [organizer, lonely, w.ops.a],
      );
      const person = (
        operatorId: string,
        roles: Parameters<typeof w.idp.createPerson>[1]['roles'],
      ) => w.idp.createPerson(db, { operatorId, roles });
      const merchantRole = (scopeId: string) =>
        ({ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId }) as const;
      const organizerRole = {
        role: 'ORGANIZER_ADMIN',
        scopeType: 'ORGANIZER',
        scopeId: organizer,
      } as const;
      merchant0 = await person(w.ops.a, [merchantRole(fx.merchants[0])]);
      merchant1AndOtherOrganizer = await person(w.ops.a, [
        merchantRole(fx.merchants[1]),
        organizerRole,
      ]);
      outsider = await person(w.ops.a, [merchantRole(lonely)]);
      otherOrganizer = await person(w.ops.a, [organizerRole]);
      otherOperator = await person(w.ops.b, [
        { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b },
      ]);
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (person: TestPerson, chart: string, query = '') =>
    request(app.getHttpServer())
      .get(`/v1/events/${fx.eventId}/charts/${chart}${query}`)
      .set('Authorization', `Bearer ${person.token}`);
  const ok = async (person: TestPerson, chart: string, query = '') => {
    const res = await get(person, chart, query);
    expect(res.status).toBe(200);
    return res.body;
  };
  const JUNE_1 = '?period=DATES&from=2026-06-01&to=2026-06-01';
  const MAY_29 = '?period=DATES&from=2026-05-29&to=2026-05-29';

  describe('ventes et recharges dans le temps', () => {
    it('tout l’événement : au jour, vente annulée à part, recharge annulée exclue, conforme au contrat', async () => {
      const body = await ok(w.organizerAdminA, 'activity');
      expect(contractViolations('EventActivityChart', body)).toEqual([]);
      expect(body).toMatchObject({
        currency: 'XOF',
        timezone: 'Africa/Dakar',
        period: 'EVENT',
        from: null,
        to: null,
        granularity: 'DAY',
        sales: {
          count: 119,
          amount: amount(valid),
          average_amount: Math.round(amount(valid) / 119),
          reversed_count: 1,
          reversed_amount: 507,
        },
        topups: { count: 3, amount: 9500 },
      });
      expect(body.buckets).toEqual([
        {
          start: '2026-05-29T00:00',
          sales_count: 12,
          sales_amount: amount(offline),
          reversed_count: 0,
          topups_count: 0,
          topups_amount: 0,
        },
        ...['2026-05-30T00:00', '2026-05-31T00:00'].map((start) => ({
          start,
          sales_count: 0,
          sales_amount: 0,
          reversed_count: 0,
          topups_count: 0,
          topups_amount: 0,
        })),
        {
          start: '2026-06-01T00:00',
          sales_count: 107,
          sales_amount: amount(valid) - amount(offline),
          reversed_count: 1,
          topups_count: 3,
          topups_amount: 9500,
        },
      ]);
      expect(body.hours_of_day).toHaveLength(24);
      expect(body.hours_of_day[10]).toEqual({
        hour: 10,
        sales_count: 119,
        sales_amount: amount(valid),
      });
    });

    it('un jour : 24 pas d’une heure, seules les ventes de ce jour', async () => {
      const body = await ok(w.operatorAdminA, 'activity', MAY_29);
      expect(body.granularity).toBe('HOUR');
      expect(body.buckets).toHaveLength(24);
      expect(body.sales).toMatchObject({ count: 12, amount: amount(offline), reversed_count: 0 });
      expect(body.buckets[10]).toMatchObject({ start: '2026-05-29T10:00', sales_count: 12 });
      expect(body.topups).toEqual({ count: 0, amount: 0 });
    });

    it('pas demandé : HOUR sur quatre jours ; ramené à DAY au-delà de quatorze jours', async () => {
      const hourly = await ok(w.operatorAdminA, 'activity', '?granularity=HOUR');
      expect([hourly.granularity, hourly.buckets.length]).toEqual(['HOUR', 96]);
      const long = await ok(
        w.operatorAdminA,
        'activity',
        '?granularity=HOUR&period=DATES&from=2026-05-20&to=2026-06-03',
      );
      expect([long.granularity, long.buckets.length]).toEqual(['DAY', 15]);
      expect(long.sales.count).toBe(119);
    });

    it('aujourd’hui : jour du fuseau de l’événement, aucune vente, panier moyen nul', async () => {
      const body = await ok(w.operatorAdminA, 'activity', '?period=TODAY');
      expect(body.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(body.to).toBe(body.from);
      expect(body.sales).toMatchObject({ count: 0, amount: 0, average_amount: null });
      expect(body.buckets).toHaveLength(24);
    });

    it('les jours et les heures sont ceux du fuseau de l’événement', async () => {
      const zone = (tz: string) =>
        withOwner(async (db) => {
          await db.query('BEGIN');
          await db.query('SET LOCAL session_replication_role = replica');
          await db.query('UPDATE event SET timezone = $2 WHERE id = $1', [fx.eventId, tz]);
          await db.query('COMMIT');
        });
      await zone('Pacific/Kiritimati'); // UTC+14 : 10 h UTC le 1er juin = minuit le 2 juin
      try {
        const body = await ok(
          w.operatorAdminA,
          'activity',
          '?period=DATES&from=2026-06-02&to=2026-06-02',
        );
        expect(body.sales.count).toBe(107);
        expect(body.buckets[0]).toMatchObject({ start: '2026-06-02T00:00', sales_count: 107 });
        const day = await ok(w.operatorAdminA, 'activity', JUNE_1);
        // Les recharges de 9 h UTC tombent le 1er juin à 23 h ; aucune vente ce jour-là.
        expect(day.sales.count).toBe(0);
        expect(day.topups.count).toBe(3);
      } finally {
        await zone('Africa/Dakar');
      }
    });

    it('filtre par commerçant : ses ventes, recharges nulles', async () => {
      const body = await ok(w.operatorAdminA, 'activity', `?merchant_id=${fx.merchants[0]}`);
      const own = valid.filter((n) => n % 2 === 0);
      expect(body.sales).toMatchObject({ count: own.length, amount: amount(own) });
      expect(body.topups).toBeNull();
      expect(contractViolations('EventActivityChart', body)).toEqual([]);
    });
  });

  it('classements : montants, noms, articles et ventes sans article', async () => {
    const body = await ok(w.organizerAdminA, 'rankings');
    expect(contractViolations('EventRankingsChart', body)).toEqual([]);
    const of = (i: number) => valid.filter((n) => n % 2 === i);
    expect(body.merchants_total).toBe(2);
    expect(body.merchants.map((m: { merchant_id: string }) => m.merchant_id)).toEqual(
      [...fx.merchants].sort(
        (a, b) => amount(of(fx.merchants.indexOf(b))) - amount(of(fx.merchants.indexOf(a))),
      ),
    );
    for (const i of [0, 1]) {
      const expected = { sales_count: of(i).length, sales_amount: amount(of(i)) };
      expect(
        body.merchants.find((m: { merchant_id: string }) => m.merchant_id === fx.merchants[i]),
      ).toMatchObject(expected);
      const pos = body.points_of_sale.find((p: { pos_id: string }) => p.pos_id === fx.pos[i]);
      expect(pos).toMatchObject(expected);
      expect(pos.name).toMatch(/^PDV /);
      expect(pos.merchant_name).toMatch(/^Commerçant /);
    }
    expect(body.items_total).toBe(2);
    expect(body.items).toEqual([
      expect.objectContaining({
        label_fr: 'Bière',
        label_en: 'Beer',
        quantity: 2,
        sales_amount: 500,
      }),
      expect.objectContaining({ label_fr: 'Eau', quantity: 1, sales_amount: 100 }),
    ]);
    expect(body.sales_without_items).toEqual({ count: 118, amount: amount(valid) - 503 });
  });

  it('recharges : par moyen, issues des paiements en ligne, raisons des échecs', async () => {
    const body = await ok(w.organizerAdminA, 'topups');
    expect(contractViolations('EventTopupsChart', body)).toEqual([]);
    expect(body.methods).toEqual([
      { method: 'WAVE', count: 1, amount: 5000 },
      { method: 'CASH', count: 1, amount: 3000 },
      { method: 'OTHER', count: 1, amount: 1500 },
    ]);
    expect(body.online_attempts).toEqual([
      { method: 'ORANGE_MONEY', succeeded: 0, failed: 0, expired: 1, cancelled: 0, pending: 0 },
      { method: 'WAVE', succeeded: 1, failed: 2, expired: 0, cancelled: 0, pending: 0 },
    ]);
    expect(body.failure_reasons).toEqual([
      { reason: 'PSP_FAILED', count: 2 },
      { reason: 'EXPIRED', count: 1 },
    ]);
    const other = await ok(w.organizerAdminA, 'topups', MAY_29);
    expect([other.methods, other.online_attempts, other.failure_reasons]).toEqual([[], [], []]);
  });

  it('terrain : UV réconciliées, terminaux, ventes par mode, anomalies de la période', async () => {
    const body = await ok(w.organizerAdminA, 'field', JUNE_1);
    expect(contractViolations('EventFieldChart', body)).toEqual([]);
    const { sold, offered, spent, other, remaining } = body.uv;
    // Le jeu ne pose aucune écriture pour la vente annulée : ses UV restent dépensées au grand livre.
    expect({ sold, offered, spent, other }).toEqual({
      sold: 9500,
      offered: 1000,
      spent: amount(N),
      other: -200,
    });
    expect(remaining).toBe(sold + offered - spent + other);
    expect(body.devices).toEqual({ online: 0, offline: 2, inactive: 0 });
    const edge = N.filter((n) => n % 15 === 1);
    expect(body.sales_by_source).toEqual([
      {
        source: 'ONLINE',
        count: 107 - edge.length,
        amount: amount(valid) - amount(offline) - amount(edge),
      },
      { source: 'OFFLINE_SYNC', count: 0, amount: 0 },
      { source: 'EDGE_SYNC', count: edge.length, amount: amount(edge) },
    ]);
    expect(body.anomalies).toEqual([{ kind: 'CLOCK_SKEW', open: 1, resolved: 1 }]);
    const all = await ok(w.organizerAdminA, 'field');
    expect(all.anomalies).toHaveLength(2);
    expect(all.sales_by_source[1]).toEqual({
      source: 'OFFLINE_SYNC',
      count: 12,
      amount: amount(offline),
    });
  });

  describe('droits', () => {
    it('commerçant : ses ventes seulement, quel que soit le filtre, jamais les recharges', async () => {
      const own = valid.filter((n) => n % 2 === 0);
      const body = await ok(merchant0, 'activity');
      expect(body.sales).toMatchObject({
        count: own.length,
        amount: amount(own),
        reversed_count: 0,
      });
      expect(body.topups).toBeNull();
      expect(body.buckets.every((b: { topups_amount: unknown }) => b.topups_amount === null)).toBe(
        true,
      );
      const crossed = await ok(merchant0, 'activity', `?merchant_id=${fx.merchants[1]}`);
      expect(crossed.sales).toMatchObject({ count: 0, amount: 0, reversed_count: 0 });
      expect(crossed.buckets).toEqual([]);
    });

    it('commerçant : aucun nom, article ni point de vente d’un autre commerçant', async () => {
      const body = await ok(merchant0, 'rankings');
      expect(body.merchants.map((m: { merchant_id: string }) => m.merchant_id)).toEqual([
        fx.merchants[0],
      ]);
      expect(body.points_of_sale.map((p: { pos_id: string }) => p.pos_id)).toEqual([fx.pos[0]]);
      expect([body.merchants_total, body.points_of_sale_total, body.items_total]).toEqual([
        1, 1, 0,
      ]);
      const text = JSON.stringify(body);
      for (const secret of [fx.merchants[1], fx.pos[1], 'Bière'])
        expect(text).not.toContain(secret);
    });

    it.each(['topups', 'field'])('commerçant : %s refusé (403)', async (chart) => {
      expect((await get(merchant0, chart)).status).toBe(403);
    });

    it('commerçant ici, organisateur ailleurs : ses ventes, et 404 sur recharges et terrain', async () => {
      const body = await ok(merchant1AndOtherOrganizer, 'activity');
      expect(body.sales.count).toBe(valid.filter((n) => n % 2 === 1).length);
      expect(body.topups).toBeNull();
      for (const chart of ['topups', 'field'])
        expect((await get(merchant1AndOtherOrganizer, chart)).status).toBe(404);
    });

    it.each(['activity', 'rankings', 'topups', 'field'])(
      '%s : superviseur 403 ; autre organisateur et autre prestataire 404',
      async (chart) => {
        expect((await get(w.supervisorA, chart)).status).toBe(403);
        expect((await get(otherOrganizer, chart)).status).toBe(404);
        expect((await get(otherOperator, chart)).status).toBe(404);
      },
    );

    it.each(['activity', 'rankings'])('%s : commerçant sans participation 404', async (chart) => {
      expect((await get(outsider, chart)).status).toBe(404);
    });
  });

  it.each([
    '?period=WEEK',
    '?period=DATES',
    '?period=DATES&from=2026-06-01',
    '?period=TODAY&from=2026-06-01&to=2026-06-01',
    '?period=DATES&from=2026-06-02&to=2026-06-01',
    '?period=DATES&from=2026-02-30&to=2026-03-01',
    '?period=DATES&from=2026-01-01&to=2027-06-01',
    '?period=DATES&period=TODAY',
    '?granularity=MINUTE',
    '?merchant_id=abc',
  ])('paramètre invalide %s : 422', async (query) => {
    const res = await get(w.operatorAdminA, 'activity', query);
    expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
  });
});
