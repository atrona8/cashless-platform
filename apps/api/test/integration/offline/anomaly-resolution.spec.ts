// Résolution d'une anomalie, bornes tenues par la base (mission AL, lot WP07 ; FR-003 à FR-005 ;
// ADR-433 ; SPEC §3.4, §9.6, §12.1). Les anomalies naissent par la route des lots hors ligne et le
// vrai processeur ; la résolution passe par le plan de la base, le moteur et
// `record_anomaly_resolution`, comme le fera WP08. Les attaques passent par la connexion
// applicative, sans l'API.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { TenantTx, type TxClient } from '../../../src/db/tenant-tx';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import {
  readResolutionPlan,
  recordResolution,
} from '../../../src/offline/anomalies/anomaly-resolution';
import { APP_URL, connect, withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { ProcessingWorld, type OfflineTerminal } from './processing-fixtures';
import type { PayMedia } from '../payments/payments-fixtures';

jest.setTimeout(240_000);

const REASON = 'Ecart vérifié avec le commerçant';
type Op = Record<string, unknown> & { type: string; occurred_at: string };

interface Anomaly {
  id: string;
  status: string;
  amount: string;
  transaction_id: string | null;
  resolution_tx_id: string | null;
  loss_bearer: string | null;
  detail: Record<string, unknown> | null;
}

/** Monde d'une suite : prestataire, événement en service, deux administrateurs du prestataire. */
class ResolutionWorld {
  pw!: ProcessingWorld;
  engine!: LedgerEngineService;
  tenant!: TenantTx;
  author!: string;
  approver!: string;

  static async create(): Promise<ResolutionWorld> {
    const r = new ResolutionWorld();
    r.pw = await ProcessingWorld.create();
    r.engine = r.pw.pw.api.app.get(LedgerEngineService, { strict: false });
    r.tenant = r.pw.pw.api.app.get(TenantTx, { strict: false });
    r.author = r.pw.pw.w.operatorAdminA.userId;
    r.approver = await r.admin();
    return r;
  }

  get op(): string {
    return this.pw.operatorId;
  }
  get eventId(): string {
    return this.pw.pw.w.ids.eventA;
  }

  async admin(): Promise<string> {
    const person = await withOwner((db) =>
      this.pw.pw.w.idp.createPerson(db, {
        operatorId: this.op,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: this.op }],
      }),
    );
    return person.userId;
  }

  /** Écriture de montage par le propriétaire, déclencheurs désactivés. */
  async force(sql: string, params: unknown[]): Promise<void> {
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(sql, params);
    });
  }

  eventStatus(status: string): Promise<void> {
    return this.force('UPDATE event SET status = $2 WHERE id = $1', [this.eventId, status]);
  }

  /** Connexion applicative, sans l'API : une transaction du prestataire, validée à la fin. */
  async asApp<T>(fn: (db: Client) => Promise<T>): Promise<T> {
    const db = await connect(APP_URL);
    try {
      await db.query('BEGIN');
      await db.query("SELECT set_config('app.operator_id', $1, true)", [this.op]);
      const result = await fn(db);
      await db.query('COMMIT');
      return result;
    } finally {
      await db.end();
    }
  }

  async anomaly(id: string): Promise<Anomaly> {
    const [row] = await ownerRows<Anomaly>(
      `SELECT id, status, amount::text, transaction_id, resolution_tx_id, loss_bearer, detail
         FROM anomaly WHERE id = $1`,
      [id],
    );
    return row!;
  }

  async request(
    anomalyId: string,
    options: {
      action?: string;
      target?: string;
      author?: string;
      approver?: string | null;
      payload?: Record<string, unknown>;
    } = {},
  ): Promise<string> {
    const anomaly = await this.anomaly(anomalyId);
    const [kind] = await ownerRows<{ kind: string }>('SELECT kind FROM anomaly WHERE id = $1', [
      anomaly.id,
    ]);
    const action =
      options.action ?? (kind!.kind === 'OFFLINE_SHORTFALL' ? 'ANOMALY_RESOLUTION' : 'ADJUSTMENT');
    const id = randomUUID();
    await this.asApp(async (db) => {
      await db.query(
        `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          this.op,
          action,
          options.target ?? anomalyId,
          JSON.stringify(options.payload ?? { reason: REASON }),
          options.author ?? this.author,
        ],
      );
      if (options.approver !== null)
        await db.query('SELECT decide_approval_request($1, $2, true, NULL)', [
          id,
          options.approver ?? this.approver,
        ]);
    });
    return id;
  }

  /** Ce que fera WP08 : plan verrouillé, écriture du moteur, enregistrement ; une transaction. */
  resolve(
    anomalyId: string,
    requestId: string,
    softwareFault = false,
    beforeCommit?: () => Promise<void>,
    afterWrite?: () => Promise<void>,
  ): Promise<{ transactionId: string | null }> {
    return this.tenant.run(this.op, async (client: TxClient) => {
      const plan = await readResolutionPlan(client, anomalyId, { lock: true, softwareFault });
      let transactionId: string | null = null;
      if (plan.lines.length > 0) {
        const written = await this.engine.execute(client, {
          type: plan.type,
          source: 'BACKOFFICE',
          idempotencyKey: plan.idempotencyKey,
          occurredAt: plan.occurredAt ?? new Date(),
          ledgerId: plan.ledgerId,
          eventId: plan.eventId,
          currency: plan.currency,
          createdBy: this.author,
          approvedBy: this.approver,
          metadata: { anomaly_id: anomalyId, approval_request_id: requestId, reason: REASON },
          payload:
            plan.type === 'ANOMALY_RESOLUTION' ? { amount: plan.amount } : { lines: plan.lines },
        });
        transactionId = written.transactionId!;
      }
      await afterWrite?.();
      await recordResolution(client, anomalyId, requestId, transactionId);
      await beforeCommit?.();
      return { transactionId };
    });
  }

  lines(txId: string): Promise<string[]> {
    return ownerRows<{ l: string }>(
      `SELECT a.purpose || ':' || p.amount AS l FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 ORDER BY p.line_no`,
      [txId],
    ).then((rows) => rows.map((r) => r.l));
  }

  resolutions(anomalyId: string) {
    return ownerRows<Record<string, unknown>>(
      `SELECT form, amount::text, debited_party, wallet_debit::text, software_fault, transaction_id,
              created_by, approved_by
         FROM anomaly_resolution WHERE anomaly_id = $1`,
      [anomalyId],
    );
  }

  async account(purpose: string, walletId?: string): Promise<string> {
    const [row] = await ownerRows<{ id: string }>(
      `SELECT id FROM account WHERE ledger_id = $1 AND purpose = $2
          AND ($3::uuid IS NULL OR wallet_id = $3) LIMIT 1`,
      [this.pw.ledgerId, purpose, walletId ?? null],
    );
    return row!.id;
  }

  /** `post_transaction` appelé directement par la connexion applicative. */
  async post(
    db: Client,
    type: string,
    key: string,
    lines: Array<{ account_id: string; amount: number }>,
    extra: { metadata?: Record<string, unknown>; reverses?: string; source?: string } = {},
  ): Promise<string> {
    const { rows } = await db.query<{ id: string }>(
      `SELECT post_transaction($1, $2, $3, now(), $4, $5::jsonb, $6, $7, $8, $9, NULL, NULL, NULL,
                               $10::jsonb) AS id`,
      [
        this.pw.ledgerId,
        type,
        key,
        extra.source ?? 'BACKOFFICE',
        JSON.stringify(lines),
        this.eventId,
        extra.reverses ?? null,
        this.author,
        this.approver,
        JSON.stringify(extra.metadata ?? {}),
      ],
    );
    return rows[0]!.id;
  }

  async terminalAndMedia(funds: number, policy: Record<string, number> = {}) {
    const t = await this.pw.terminal({ max_snapshot_age_seconds: 7200, ...policy });
    const media = await this.pw.pw.media(1, funds);
    const version = await this.pw.snapshot(t, media, { generatedAgo: 600 });
    return { t, m: media[0]!, version };
  }

  async submit(t: OfflineTerminal, ops: Array<Record<string, unknown>>) {
    const res = await this.pw.submit(t, ops as Op[]);
    return this.pw.results(res);
  }

  /** Manque hors ligne : vente de `amount` pour `funds` au portefeuille. */
  async shortfall(funds = 6000, amount = 9000) {
    const ctx = await this.terminalAndMedia(funds);
    const [r] = await this.submit(ctx.t, [this.pw.sale(ctx.t, ctx.m, amount, ctx.version)]);
    return { ...ctx, anomalyId: r!.anomaly_id as string, saleTx: r!.transaction_id as string };
  }

  /** Vente arrivée après la date limite (événement en `SETTLING` à la réception). */
  async lateSale(
    funds = 5000,
    amount = 9000,
    after: { keepSettling?: boolean; before?: (m: PayMedia) => Promise<void> } = {},
  ) {
    const ctx = await this.terminalAndMedia(funds);
    const sale = this.pw.sale(ctx.t, ctx.m, amount, ctx.version);
    await after.before?.(ctx.m);
    await this.eventStatus('SETTLING');
    const [r] = await this.submit(ctx.t, [sale]);
    if (!after.keepSettling) await this.eventStatus('LIVE');
    expect(r).toMatchObject({ status: 'REJECTED', reject_reason: 'SYNC_DEADLINE_PASSED' });
    return { ...ctx, sale, anomalyId: r!.anomaly_id as string };
  }

  /** Vente refusée pour non-conformité (plafond par vente dépassé). */
  async nonCompliant(amount = 2000) {
    const ctx = await this.terminalAndMedia(20_000, { max_per_sale: 1000 });
    const [r] = await this.submit(ctx.t, [this.pw.sale(ctx.t, ctx.m, amount, ctx.version)]);
    expect(r).toMatchObject({ status: 'REJECTED' });
    return { ...ctx, anomalyId: r!.anomaly_id as string };
  }

  spendable(m: PayMedia): Promise<number> {
    return this.pw.spendable(m.walletId);
  }
}

const code = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => 'ACCEPTÉ',
    (error: { code?: string; message?: string }) => error.code ?? String(error.message),
  );

describe('résolution d’une anomalie, bornes de la base (WP07)', () => {
  let w: ResolutionWorld;

  beforeAll(async () => {
    w = await ResolutionWorld.create();
    // Commission de 12 % TTC et taxe de 18 % : la vente tardive les porte, comme une vente.
    await w.force(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                             beneficiary_purpose, basis, rate_bps, fixed_amount, tax_code,
                             tax_inclusive, trigger, valid_from, version)
       VALUES ($1, 'PARTICIPATION', $2, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', 1200, 0, 'VAT', true,
               'REALTIME', '2026-01-01', 1)`,
      [w.op, w.pw.pw.pos.participationId],
    );
    await w.force(
      `UPDATE jurisdiction_profile SET rules = '{"taxes": {"VAT": {"rate_bps": 1800}}}'
        WHERE id = (SELECT jurisdiction_id FROM event WHERE id = $1)`,
      [w.eventId],
    );
  });
  afterAll(async () => {
    await w?.pw.close();
  });

  describe('les trois formes', () => {
    it('manque : reste dû, au débit de la partie d’offline_loss_bearer, à deux', async () => {
      const { anomalyId } = await w.shortfall();
      const { transactionId } = await w.resolve(anomalyId, await w.request(anomalyId));
      expect(await w.lines(transactionId!)).toEqual(['ORG_PERTES:3000', 'SUSPENSE:-3000']);
      expect(await w.anomaly(anomalyId)).toMatchObject({
        status: 'RESOLVED',
        resolution_tx_id: transactionId,
      });
      expect(await w.resolutions(anomalyId)).toEqual([
        {
          form: 'SHORTFALL',
          amount: '3000',
          debited_party: 'ORGANIZER',
          wallet_debit: '0',
          software_fault: false,
          transaction_id: transactionId,
          created_by: w.author,
          approved_by: w.approver,
        },
      ]);
    });

    it('vente tardive : solde du portefeuille, reste au porteur, commission', async () => {
      const { anomalyId, m, t } = await w.lateSale(5000, 9000);
      const [device] = await ownerRows<{ pos_id: string; merchant_id: string }>(
        `SELECT d.pos_id, mp.merchant_id FROM device d
           JOIN point_of_sale pos ON pos.id = d.pos_id
           JOIN merchant_participation mp ON mp.id = pos.participation_id WHERE d.id = $1`,
        [t.t.deviceId],
      );
      expect((await w.anomaly(anomalyId)).detail).toMatchObject({
        operation: 'PURCHASE',
        merchant_id: device!.merchant_id,
        pos_id: device!.pos_id,
        wallet_id: m.walletId,
        occurred_at: expect.any(String),
        currency: 'XOF',
      });
      const { transactionId } = await w.resolve(anomalyId, await w.request(anomalyId));
      expect(await w.lines(transactionId!)).toEqual([
        'WALLET_PAID:5000',
        'ORG_PERTES:4000',
        'MERCHANT:-9000',
        'MERCHANT:1080',
        'ORG_COM:-915',
        'ORG_TAX:-165',
      ]);
      expect(await w.spendable(m)).toBe(0);
      expect((await w.resolutions(anomalyId))[0]).toMatchObject({
        form: 'LATE_SALE',
        amount: '9000',
        wallet_debit: '5000',
      });
    });

    it('deux règles de commission en vigueur : même choix que la vente ordinaire', async () => {
      await w.force(
        `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                               beneficiary_purpose, basis, rate_bps, fixed_amount, tax_code,
                               tax_inclusive, trigger, valid_from, version)
         VALUES ($1, 'PARTICIPATION', $2, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', 2000, 0, 'VAT',
                 true, 'REALTIME', '2026-01-01', 2)`,
        [w.op, w.pw.pw.pos.participationId],
      );
      try {
        const late = await w.lateSale(5000, 1000);
        const { transactionId } = await w.resolve(late.anomalyId, await w.request(late.anomalyId));
        const ordinary = await w.terminalAndMedia(5000);
        const [r] = await w.submit(ordinary.t, [
          w.pw.sale(ordinary.t, ordinary.m, 1000, ordinary.version),
        ]);
        const fee = async (tx: string) =>
          (await w.lines(tx)).filter((l) => l.startsWith('MERCHANT:') && !l.includes('-'));
        expect(await fee(transactionId!)).toEqual(await fee(r!.transaction_id as string));
      } finally {
        await w.force('DELETE FROM fee_rule WHERE scope_id = $1 AND version = 2', [
          w.pw.pw.pos.participationId,
        ]);
      }
    });

    it('vente tardive couverte par le solde : rien au porteur de la perte', async () => {
      const { anomalyId, m } = await w.lateSale(20_000, 1000);
      const { transactionId } = await w.resolve(anomalyId, await w.request(anomalyId));
      expect(await w.lines(transactionId!)).toEqual([
        'WALLET_PAID:1000',
        'MERCHANT:-1000',
        'MERCHANT:120',
        'ORG_COM:-102',
        'ORG_TAX:-18',
      ]);
      expect(await w.spendable(m)).toBe(19_000);
    });

    it('indemnisation : deux lignes sans commission, partie de loss_bearer', async () => {
      const { anomalyId, m } = await w.nonCompliant(2000);
      const { transactionId } = await w.resolve(anomalyId, await w.request(anomalyId));
      expect(await w.lines(transactionId!)).toEqual(['OPE_PERTES:2000', 'MERCHANT:-2000']);
      expect(await w.spendable(m)).toBe(20_000);
    });

    it('perte au commerçant : aucune écriture ; une écriture serait refusée', async () => {
      const ctx = await w.terminalAndMedia(20_000, { max_per_sale: 1000 });
      await w.force(`UPDATE device SET provided_by = 'MERCHANT' WHERE id = $1`, [ctx.t.t.deviceId]);
      const [r] = await w.submit(ctx.t, [w.pw.sale(ctx.t, ctx.m, 2000, ctx.version)]);
      const anomalyId = r!.anomaly_id as string;
      expect((await w.anomaly(anomalyId)).loss_bearer).toBe('MERCHANT');
      const request = await w.request(anomalyId);
      const loss = await w.account('OPE_PERTES');
      const [merchant] = await ownerRows<{ id: string }>(
        `SELECT id FROM account WHERE ledger_id = $1 AND participation_id = $2`,
        [w.pw.ledgerId, w.pw.pw.pos.participationId],
      );
      expect(
        await code(
          w.asApp(async (db) => {
            const tx = await w.post(
              db,
              'ADJUSTMENT',
              `anomaly-resolution:${anomalyId}`,
              [
                { account_id: loss, amount: 2000 },
                { account_id: merchant!.id, amount: -2000 },
              ],
              { metadata: { anomaly_id: anomalyId, approval_request_id: request } },
            );
            await recordResolution(db as unknown as TxClient, anomalyId, request, tx);
          }),
        ),
      ).toBe('CL001');
      const { transactionId } = await w.resolve(anomalyId, request);
      expect(transactionId).toBeNull();
      expect(await w.anomaly(anomalyId)).toMatchObject({
        status: 'RESOLVED',
        resolution_tx_id: null,
      });
      expect((await w.resolutions(anomalyId))[0]).toMatchObject({
        form: 'INDEMNITY',
        debited_party: 'MERCHANT',
        transaction_id: null,
      });
    });

    it('défaut du logiciel : la perte passe au prestataire ; sans écriture, refusé', async () => {
      const ctx = await w.terminalAndMedia(20_000, { max_per_sale: 1000 });
      await w.force(`UPDATE device SET provided_by = 'MERCHANT' WHERE id = $1`, [ctx.t.t.deviceId]);
      const [r] = await w.submit(ctx.t, [w.pw.sale(ctx.t, ctx.m, 2000, ctx.version)]);
      const anomalyId = r!.anomaly_id as string;
      const request = await w.request(anomalyId, {
        payload: { reason: REASON, software_fault: true },
      });
      expect(
        await code(
          w.asApp((db) => recordResolution(db as unknown as TxClient, anomalyId, request, null)),
        ),
      ).toBe('CL001');
      const { transactionId } = await w.resolve(anomalyId, request, true);
      expect(await w.lines(transactionId!)).toEqual(['OPE_PERTES:2000', 'MERCHANT:-2000']);
      expect((await w.resolutions(anomalyId))[0]).toMatchObject({
        debited_party: 'OPERATOR',
        software_fault: true,
      });
    });
  });

  const refused = async (anomalyId: string) =>
    code(w.asApp((db) => readResolutionPlan(db as unknown as TxClient, anomalyId)));

  describe('ce qui n’est pas une vente à écrire', () => {
    it('recharge en espèces rejetée : aucune indemnisation', async () => {
      const ctx = await w.terminalAndMedia(1000);
      const [r] = await w.submit(ctx.t, [
        {
          type: 'TOPUP_CASH',
          occurred_at: new Date().toISOString(),
          amount: 5000,
          currency: 'XOF',
        },
      ]);
      expect(await refused(r!.anomaly_id as string)).toBe('CL001');
    });

    it('vente annulée puis arrivée trop tard : ni la vente ni l’annulation', async () => {
      const ctx = await w.terminalAndMedia(5000);
      const sale = w.pw.sale(ctx.t, ctx.m, 1000, ctx.version);
      await w.eventStatus('SETTLING');
      const results = await w.submit(ctx.t, [
        sale,
        {
          type: 'REVERSAL',
          occurred_at: new Date().toISOString(),
          reverses_seq: 1,
          snapshot_version: ctx.version,
          vendor_session_id: ctx.t.sessionId,
          config_id: ctx.t.configId,
          online_status: 'NOT_ATTEMPTED',
        },
      ]);
      await w.eventStatus('LIVE');
      expect(await refused(results[0]!.anomaly_id as string)).toBe('CL001');
      expect(await refused(results[1]!.anomaly_id as string)).toBe('CL001');
    });

    it('vente déjà écrite sous la clé du terminal : jamais réécrite', async () => {
      const { anomalyId, t } = await w.lateSale(5000, 1000);
      await w.force(
        `INSERT INTO journal_transaction (operator_id, ledger_id, type, idempotency_key,
                                          request_hash,
                                          occurred_at, source)
         VALUES ($1, $2, 'PURCHASE', $3, 'x', now(), 'ONLINE')`,
        [w.op, w.pw.ledgerId, `${t.t.serial}:0001`],
      );
      expect(await refused(anomalyId)).toBe('CL001');
    });

    it('anomalie sans les données de T031 (ancien événement) : non résolvable', async () => {
      const { anomalyId } = await w.lateSale(5000, 1000);
      await w.force(`UPDATE anomaly SET detail = NULL WHERE id = $1`, [anomalyId]);
      expect(await refused(anomalyId)).toBe('CL001');
    });

    it('anomalie sans refus au registre : non résolvable, commerçant imposé', async () => {
      const { t } = await w.terminalAndMedia(1000);
      const forged = await w.asApp(async (db) => {
        const { rows } = await db.query<{ id: string; merchant_id: string }>(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, device_id, seq, amount, loss_bearer,
                                detail)
           VALUES ($1, $2, 'NON_COMPLIANT_OPERATION', $3, 77, 1000000, 'MERCHANT', $4)
           RETURNING id, detail ->> 'merchant_id' AS merchant_id`,
          [
            w.op,
            w.pw.ledgerId,
            t.t.deviceId,
            JSON.stringify({
              operation: 'PURCHASE',
              currency: 'XOF',
              occurred_at: new Date().toISOString(),
              merchant_id: randomUUID(),
              pos_id: randomUUID(),
              wallet_id: randomUUID(),
            }),
          ],
        );
        return rows[0]!;
      });
      const [own] = await ownerRows<{ merchant_id: string }>(
        `SELECT mp.merchant_id FROM merchant_participation mp WHERE mp.id = $1`,
        [w.pw.pw.pos.participationId],
      );
      expect(forged.merchant_id).toBe(own!.merchant_id);
      expect((await w.anomaly(forged.id)).detail).not.toHaveProperty('wallet_id');
      expect((await w.anomaly(forged.id)).loss_bearer).toBe('OPERATOR');
      expect(await refused(forged.id)).toBe('CL001');
    });

    it('refus d’autre chose qu’une vente, données complètes : non résolvable', async () => {
      const { anomalyId } = await w.lateSale(5000, 1000);
      const forged = await w.asApp(async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, media_id, device_id, seq, amount,
                                loss_bearer, detail)
           SELECT operator_id, ledger_id, kind, media_id, device_id, seq, amount, loss_bearer,
                  jsonb_set(detail, '{operation}', '"TOPUP_CASH"')
             FROM anomaly WHERE id = $1 RETURNING id`,
          [anomalyId],
        );
        return rows[0]!.id;
      });
      expect(await refused(forged)).toBe('CL001');
      expect(await refused(anomalyId)).toBe('ACCEPTÉ');
    });
  });

  describe('vente tardive : le tableau du §9.6', () => {
    const block = (id: string, table: 'media' | 'media_batch', status: string, at: Date) =>
      w.force(
        table === 'media'
          ? `INSERT INTO media_status_history (operator_id, media_id, to_status, at)
             VALUES ($1, $2, $3, $4)`
          : `INSERT INTO media_batch_status_history (operator_id, batch_id, to_status, at)
             SELECT $1, batch_id, $3, $4 FROM media WHERE id = $2`,
        [w.op, id, status, at.toISOString()],
      );
    const ago = (sale: { occurred_at: string }, seconds: number) =>
      new Date(Date.parse(sale.occurred_at) - seconds * 1000);

    /** Vente tardive de 1 000 pour 5 000 au portefeuille : ce que la résolution prélève. */
    const debited = async (ctx: Awaited<ReturnType<ResolutionWorld['lateSale']>>) => {
      const { transactionId } = await w.resolve(ctx.anomalyId, await w.request(ctx.anomalyId));
      const lines = await w.lines(transactionId!);
      const paid = 5000 - (await w.spendable(ctx.m));
      expect(lines).toContain('MERCHANT:-1000');
      expect(lines.includes('ORG_PERTES:1000')).toBe(paid === 0);
      // La commission reste celle d'une vente.
      expect(lines).toContain('MERCHANT:120');
      return paid;
    };

    it.each([
      ['bracelet bloqué après la vente', 'BLACKLISTED', -30, 1000],
      ['bloqué 60 s avant la vente, dans la tolérance', 'SUSPENDED', 60, 1000],
      ['bloqué 300 s avant la vente', 'BLACKLISTED', 300, 0],
    ])('%s', async (_case, status, secondsBefore, expected) => {
      const ctx = await w.lateSale(5000, 1000);
      await block(ctx.m.media.id, 'media', status, ago(ctx.sale, secondsBefore));
      expect(await debited(ctx)).toBe(expected);
    });

    it('bloqué avant la vente puis débloqué depuis : rien prélevé', async () => {
      const ctx = await w.lateSale(5000, 1000);
      await block(ctx.m.media.id, 'media', 'SUSPENDED', ago(ctx.sale, 300));
      await block(ctx.m.media.id, 'media', 'ACTIVE', new Date());
      expect(await debited(ctx)).toBe(0);
    });

    it('bloqué et débloqué avant la vente : solde prélevé', async () => {
      const ctx = await w.lateSale(5000, 1000);
      await block(ctx.m.media.id, 'media', 'SUSPENDED', ago(ctx.sale, 600));
      await block(ctx.m.media.id, 'media', 'ACTIVE', ago(ctx.sale, 300));
      expect(await debited(ctx)).toBe(1000);
    });

    it('lot de bracelets suspendu avant la vente : rien prélevé', async () => {
      const ctx = await w.lateSale(5000, 1000);
      // Le lot des montages vient d'être activé : son historique est récrit pour ce cas.
      await w.force(
        `DELETE FROM media_batch_status_history
          WHERE batch_id = (SELECT batch_id FROM media WHERE id = $1)`,
        [ctx.m.media.id],
      );
      await block(ctx.m.media.id, 'media_batch', 'SUSPENDED', ago(ctx.sale, 300));
      expect(await debited(ctx)).toBe(0);
      await block(ctx.m.media.id, 'media_batch', 'ACTIVE', new Date());
    });

    it.each(['BLOCKED', 'CLOSED'])('portefeuille %s : rien prélevé', async (status) => {
      const ctx = await w.lateSale(5000, 1000);
      await w.force('UPDATE wallet SET status = $2 WHERE id = $1', [ctx.m.walletId, status]);
      expect(await debited(ctx)).toBe(0);
    });

    it.each<[string, (m: PayMedia) => Promise<void>]>([
      [
        'copie suspectée (compteur déjà lu ailleurs)',
        (m) =>
          w.force(
            `INSERT INTO media_tap (operator_id, media_id, counter, nfc_uid, occurred_at, mode)
             SELECT operator_id, id, $2, nfc_uid, now(), 'OFFLINE' FROM media WHERE id = $1`,
            [m.media.id, m.counter],
          ),
      ],
      [
        'UID différent',
        (m) =>
          w.force(`UPDATE media SET nfc_uid = '\\x04aabbccddeeff' WHERE id = $1`, [m.media.id]),
      ],
      [
        'signature différente',
        (m) =>
          w.force(`UPDATE media SET originality_sig_sha256 = sha256('autre') WHERE id = $1`, [
            m.media.id,
          ]),
      ],
    ])('%s : rien prélevé, faits gardés au refus', async (_case, before) => {
      const ctx = await w.lateSale(5000, 1000, { before });
      expect(await debited(ctx)).toBe(0);
    });

    it('bracelet retiré à la réception et UID différent : rien prélevé', async () => {
      const ctx = await w.lateSale(5000, 1000, {
        before: (m) =>
          w.force(
            `UPDATE media SET status = 'RETIRED', nfc_uid = '\\x04aabbccddee01' WHERE id = $1`,
            [m.media.id],
          ),
      });
      expect(await debited(ctx)).toBe(0);
    });

    it('bracelet non activé à la réception : non réglable', async () => {
      const ctx = await w.lateSale(5000, 1000, {
        before: (m) => w.force(`UPDATE media SET status = 'ISSUED' WHERE id = $1`, [m.media.id]),
      });
      expect(await refused(ctx.anomalyId)).toBe('CL001');
    });
  });

  describe('montant figé à la réception et plafond par règlement', () => {
    const plan = (anomalyId: string) =>
      code(w.asApp((db) => readResolutionPlan(db as unknown as TxClient, anomalyId)));
    const cap = (value: number | null) =>
      value === null
        ? w.force(`DELETE FROM edge_platform_setting WHERE key = $1`, [
            'anomaly_settlement_max.XOF',
          ])
        : w.force(
            `INSERT INTO edge_platform_setting (key, value, updated_by_label)
             VALUES ('anomaly_settlement_max.XOF', $1, 'test')
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
            [value],
          );

    /** Numéro et anomalie forgés par la connexion applicative, sans lot reçu. */
    const forge = (deviceId: string, mediaId: string, seq: number, amount: number) =>
      w.asApp(async (db) => {
        await db.query(
          `SELECT record_device_seq($1, $2::bigint, sha256('forge'), 'REJECTED', 'ONLINE', NULL,
                                    'SYNC_DEADLINE_PASSED', NULL)`,
          [deviceId, seq],
        );
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, media_id, device_id, seq, amount,
                                detail)
           VALUES ($1, $2, 'LATE_OFFLINE_SYNC', $3, $4, $5, $6, $7) RETURNING id`,
          [
            w.op,
            w.pw.ledgerId,
            mediaId,
            deviceId,
            seq,
            amount,
            JSON.stringify({
              operation: 'PURCHASE',
              currency: 'XOF',
              occurred_at: new Date().toISOString(),
            }),
          ],
        );
        return rows[0]!.id;
      });

    const twinOf = (id: string, amount: number) =>
      w.asApp(async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, media_id, device_id, seq, amount,
                                loss_bearer, detail)
           SELECT operator_id, ledger_id, kind, media_id, device_id, seq, $2, loss_bearer, detail
             FROM anomaly WHERE id = $1 RETURNING id`,
          [id, amount],
        );
        return rows[0]!.id;
      });

    it('anomalie forgée de 10 000 000 : refusée', async () => {
      const ctx = await w.terminalAndMedia(5000);
      const id = await forge(ctx.t.t.deviceId, ctx.m.media.id, 900, 10_000_000);
      expect(await plan(id)).toBe('CL001');
    });

    it('jumelle à 50 000 d’une vente de 1 000 : refusée', async () => {
      const ctx = await w.lateSale(60_000, 1000);
      const twin = await twinOf(ctx.anomalyId, 50_000);
      expect(await plan(twin)).toBe('CL001');
      expect(await plan(ctx.anomalyId)).toBe('ACCEPTÉ');
    });

    it('jumelle au même montant, non désignée par le résultat : refusée', async () => {
      const ctx = await w.lateSale(5000, 1000);
      expect(await plan(await twinOf(ctx.anomalyId, 1000))).toBe('CL001');
    });

    it('montant de l’anomalie différent de celui figé à la réception : refusé', async () => {
      const ctx = await w.lateSale(5000, 1000);
      await w.force('UPDATE anomaly SET amount = 1001 WHERE id = $1', [ctx.anomalyId]);
      expect(await plan(ctx.anomalyId)).toBe('CL001');
    });

    it('les faits d’une opération ancienne ne s’écrivent pas après coup, ni deux fois', async () => {
      const ctx = await w.lateSale(5000, 1000);
      const [r] = await ownerRows<{ batch_id: string; seq: string }>(
        `SELECT batch_id, seq::text FROM device_seq_registry WHERE device_id = $1`,
        [ctx.t.t.deviceId],
      );
      const write = () =>
        code(
          w.asApp((db) =>
            db.query('SELECT record_offline_operation_fact($1, $2, 1)', [r!.batch_id, r!.seq]),
          ),
        );
      expect(await write()).toBe('CL001');
      await w.force('DELETE FROM offline_operation_fact WHERE device_id = $1', [ctx.t.t.deviceId]);
      expect(await plan(ctx.anomalyId)).toBe('CL001');
      expect(await write()).toBe('CL001');
    });

    // Les deux bornes de l'écriture des faits se couvrent l'une l'autre sur une opération réelle :
    // chaque cas pose l'état où une seule des deux refuse.
    const rejectedWithoutFact = async () => {
      const ctx = await w.lateSale(5000, 1000);
      const [r] = await ownerRows<{ batch_id: string; seq: string }>(
        `SELECT batch_id, seq::text FROM device_seq_registry WHERE device_id = $1`,
        [ctx.t.t.deviceId],
      );
      await w.force('DELETE FROM offline_operation_fact WHERE device_id = $1', [ctx.t.t.deviceId]);
      return { deviceId: ctx.t.t.deviceId, batchId: r!.batch_id, seq: r!.seq };
    };

    it('résultat déjà écrit, même dans la transaction de la trace : aucun fait', async () => {
      const op = await rejectedWithoutFact();
      const written = withOwner(async (db) => {
        await db.query('BEGIN');
        await db.query(`SELECT set_config('app.operator_id', $1, true)`, [w.op]);
        await db.query('SET LOCAL session_replication_role = replica');
        await db.query(
          `UPDATE device_seq_registry SET recorded_xid = pg_current_xact_id()
            WHERE device_id = $1 AND seq = $2`,
          [op.deviceId, op.seq],
        );
        await db.query('SET LOCAL session_replication_role = origin');
        await db.query('SELECT record_offline_operation_fact($1, $2, 1)', [op.batchId, op.seq]);
        await db.query('COMMIT');
      });
      expect(await code(written)).toBe('CL001');
    });

    it('trace d’une transaction passée, sans résultat écrit : aucun fait', async () => {
      const op = await rejectedWithoutFact();
      await w.force('DELETE FROM offline_op_result WHERE batch_id = $1 AND seq = $2', [
        op.batchId,
        op.seq,
      ]);
      const written = w.asApp((db) =>
        db.query('SELECT record_offline_operation_fact($1, $2, 1)', [op.batchId, op.seq]),
      );
      expect(await code(written)).toBe('CL001');
    });

    /** L’horloge du serveur de base est simulée par le défaut de `recorded_at`, puis rétablie. */
    const withClock = async <T>(shift: string, run: () => Promise<T>): Promise<T> => {
      const set = (value: string) =>
        w.force(
          `ALTER TABLE device_seq_registry ALTER COLUMN recorded_at SET DEFAULT ${value}`,
          [],
        );
      await set(`clock_timestamp() + interval '${shift}'`);
      try {
        return await run();
      } finally {
        await set('clock_timestamp()');
      }
    };

    it('horloge qui recule pendant la réception : les faits sont écrits quand même', async () => {
      const ctx = await withClock('-1 minute', () => w.lateSale(5000, 1000));
      expect(await plan(ctx.anomalyId)).toBe('ACCEPTÉ');
    });

    it('trace datée du futur, transaction passée : toujours aucun fait après coup', async () => {
      const ctx = await withClock('1 hour', () => w.lateSale(5000, 1000));
      const [r] = await ownerRows<{ batch_id: string; seq: string }>(
        `SELECT batch_id, seq::text FROM device_seq_registry WHERE device_id = $1`,
        [ctx.t.t.deviceId],
      );
      await w.force('DELETE FROM offline_operation_fact WHERE device_id = $1', [ctx.t.t.deviceId]);
      const written = await code(
        w.asApp((db) =>
          db.query('SELECT record_offline_operation_fact($1, $2, 1)', [r!.batch_id, r!.seq]),
        ),
      );
      expect(written).toBe('CL001');
    });

    it('50 000 réglé, 50 001 refusé ; indemnisation de même', async () => {
      const at = await w.lateSale(100, 50_000);
      const over = await w.lateSale(100, 50_001);
      expect(await plan(at.anomalyId)).toBe('ACCEPTÉ');
      expect(await plan(over.anomalyId)).toBe('CL001');
      expect(await plan((await w.nonCompliant(50_001)).anomalyId)).toBe('CL001');
    });

    it('devise sans plafond : refusée', async () => {
      const ctx = await w.lateSale(5000, 1000);
      await cap(null);
      try {
        expect(await plan(ctx.anomalyId)).toBe('CL001');
      } finally {
        await cap(50_000);
      }
    });

    it('manque hors ligne : non plafonné', async () => {
      await cap(100);
      try {
        const ctx = await w.shortfall();
        expect(await plan(ctx.anomalyId)).toBe('ACCEPTÉ');
      } finally {
        await cap(50_000);
      }
    });

    it('plafond hors de portée de la connexion applicative', async () => {
      for (const sql of [
        `SELECT set_edge_setting('anomaly_settlement_max.XOF', 10000000, 'attaque')`,
        `UPDATE edge_platform_setting SET value = 10000000`,
      ])
        expect(await code(w.asApp((db) => db.query(sql)))).toBe('42501');
    });
  });

  describe('la demande à deux personnes', () => {
    let anomalyId: string;
    beforeAll(async () => {
      anomalyId = (await w.shortfall()).anomalyId;
    });

    it('même personne : refus, la demande reste en attente', async () => {
      const request = await w.request(anomalyId, { approver: null });
      expect(
        await code(
          w.asApp((db) =>
            db.query('SELECT decide_approval_request($1, $2, true, NULL)', [request, w.author]),
          ),
        ),
      ).toBe('CL023');
      const [row] = await ownerRows<{ status: string }>(
        'SELECT status FROM approval_request WHERE id = $1',
        [request],
      );
      expect(row!.status).toBe('PENDING');
      expect(await code(w.resolve(anomalyId, request))).toBe('CL023');
    });

    it.each([
      ['autre action', () => ({ action: 'ADJUSTMENT' })],
      ['autre anomalie', () => ({ target: randomUUID() })],
      ['motif absent', () => ({ payload: {} })],
      ['motif vide', () => ({ payload: { reason: '   ' } })],
    ])('%s : CL023, rien n’est écrit', async (_name, options) => {
      const request = await w.request(anomalyId, options());
      expect(await code(w.resolve(anomalyId, request))).toBe('CL023');
      expect((await w.anomaly(anomalyId)).status).toBe('OPEN');
    });

    it('auteur ou valideur sans le rôle OPERATOR_ADMIN du prestataire : CL023', async () => {
      const supervisor = w.pw.pw.w.supervisorA.userId;
      for (const options of [{ author: supervisor }, { approver: supervisor }]) {
        const request = await w.request(anomalyId, options);
        expect(
          await code(
            w.asApp(async (db) => {
              const loss = await w.account('ORG_PERTES');
              const suspense = await w.account('SUSPENSE');
              const tx = await w.post(
                db,
                'ANOMALY_RESOLUTION',
                `anomaly-resolution:${anomalyId}`,
                [
                  { account_id: loss, amount: 3000 },
                  { account_id: suspense, amount: -3000 },
                ],
                { metadata: { anomaly_id: anomalyId, approval_request_id: request } },
              );
              await recordResolution(db as unknown as TxClient, anomalyId, request, tx);
            }),
          ),
        ).toBe('CL023');
      }
    });
  });

  describe('attaques par la connexion applicative, sans l’API', () => {
    it('ADJUSTMENT et ANOMALY_RESOLUTION sans résolution : refusées au COMMIT', async () => {
      const { m } = await w.terminalAndMedia(5000);
      const other = (await w.pw.pw.media(1, 100))[0]!;
      const paid = await w.account('WALLET_PAID', m.walletId);
      const otherPaid = await w.account('WALLET_PAID', other.walletId);
      const loss = await w.account('ORG_PERTES');
      const suspense = await w.account('SUSPENSE');
      const attempts: Array<[string, string, string, number]> = [
        ['ADJUSTMENT', paid, otherPaid, 1000], // transfert entre portefeuilles
        ['ADJUSTMENT', paid, loss, 1000], // débit hors vente tardive
        ['ADJUSTMENT', suspense, loss, 500],
        ['ANOMALY_RESOLUTION', loss, suspense, 500],
      ];
      for (const [type, debit, credit, amount] of attempts) {
        expect(
          await code(
            w.asApp((db) =>
              w.post(db, type, `attaque:${randomUUID()}`, [
                { account_id: debit, amount },
                { account_id: credit, amount: -amount },
              ]),
            ),
          ),
        ).toBe('CL001');
      }
      expect(await w.spendable(m)).toBe(5000);
    });

    it('écriture différente du calcul (montant, partie, débit) : refusée', async () => {
      const { anomalyId, m } = await w.lateSale(5000, 9000);
      const request = await w.request(anomalyId);
      const plan = await w.asApp((db) => readResolutionPlan(db as unknown as TxClient, anomalyId));
      const ids = await ownerRows<{ purpose: string; id: string }>(
        `SELECT DISTINCT ON (purpose) purpose, id FROM account
          WHERE ledger_id = $1 AND purpose <> 'WALLET_PAID' ORDER BY purpose, id`,
        [w.pw.ledgerId],
      );
      const id = async (purpose: string) =>
        purpose === 'WALLET_PAID'
          ? w.account('WALLET_PAID', m.walletId)
          : ids.find((r) => r.purpose === purpose)!.id;
      expect(plan.walletDebit).toBe(5000n);
      const base: Array<[string, number]> = [
        ['WALLET_PAID', 5000],
        ['ORG_PERTES', 4000],
        ['MERCHANT', -9000],
        ['MERCHANT', 1080],
        ['ORG_COM', -915],
        ['ORG_TAX', -165],
      ];
      const variants: Array<Array<[string, number]>> = [
        [
          ['WALLET_PAID', 9000],
          ['MERCHANT', -9000],
        ], // au-delà du solde
        [
          ['ORG_PERTES', 9000],
          ['MERCHANT', -9000],
        ], // sans commission, sans le portefeuille
        base.map(([p, a]) => [p === 'ORG_PERTES' ? 'OPE_PERTES' : p, a]), // autre partie
        [...base, ['ORG_PERTES', 1], ['MERCHANT', -1]], // montant différent
      ];
      for (const lines of variants) {
        expect(
          await code(
            w.asApp(async (db) => {
              const resolved = [];
              for (const [purpose, amount] of lines)
                resolved.push({ account_id: await id(purpose), amount });
              const tx = await w.post(db, 'ADJUSTMENT', plan.idempotencyKey, resolved, {
                metadata: { anomaly_id: anomalyId, approval_request_id: request },
              });
              await recordResolution(db as unknown as TxClient, anomalyId, request, tx);
            }),
          ),
        ).toMatch(/^CL00[17]$/);
      }
      expect((await w.anomaly(anomalyId)).status).toBe('OPEN');
      expect(await w.spendable(m)).toBe(5000);
    });

    it('ni ligne de résolution, ni anomalie, ni calcul interne en direct', async () => {
      const { anomalyId } = await w.shortfall();
      const request = await w.request(anomalyId);
      for (const sql of [
        `INSERT INTO anomaly_resolution (operator_id, ledger_id, anomaly_id, approval_request_id,
           form,
           amount, debited_party, created_by, approved_by)
         VALUES ('${w.op}', '${w.pw.ledgerId}', '${anomalyId}', '${request}', 'INDEMNITY', 1,
                 'MERCHANT', '${w.author}', '${w.approver}')`,
        `UPDATE anomaly SET status = 'RESOLVED' WHERE id = '${anomalyId}'`,
        `SELECT anomaly_resolution_compute('${anomalyId}', false, NULL, false)`,
      ])
        expect(await code(w.asApp((db) => db.query(sql)))).toBe('42501');
    });

    it('une écriture de résolution ne se contre-passe pas', async () => {
      const { anomalyId } = await w.shortfall();
      const { transactionId } = await w.resolve(anomalyId, await w.request(anomalyId));
      const loss = await w.account('ORG_PERTES');
      const suspense = await w.account('SUSPENSE');
      expect(
        await code(
          w.asApp((db) =>
            w.post(
              db,
              'REVERSAL',
              `attaque:${randomUUID()}`,
              [
                { account_id: suspense, amount: 3000 },
                { account_id: loss, amount: -3000 },
              ],
              { reverses: transactionId!, source: 'ONLINE' },
            ),
          ),
        ),
      ).toBe('CL001');
    });
  });

  describe('une seule résolution, au montant réel', () => {
    it('seconde résolution et demande déjà utilisée : refusées', async () => {
      const { anomalyId } = await w.shortfall();
      const request = await w.request(anomalyId);
      await w.resolve(anomalyId, request);
      expect(await code(w.resolve(anomalyId, request))).toBe('CL068');
      expect(await code(w.resolve(anomalyId, await w.request(anomalyId)))).toBe('CL068');
    });

    it('20 résolutions simultanées : une seule écriture', async () => {
      const { anomalyId } = await w.lateSale(5000, 1000);
      const requests = [];
      for (let i = 0; i < 20; i += 1) requests.push(await w.request(anomalyId));
      const outcomes = await Promise.all(requests.map((r) => code(w.resolve(anomalyId, r))));
      expect(outcomes.filter((o) => o === 'ACCEPTÉ')).toHaveLength(1);
      expect(await w.resolutions(anomalyId)).toHaveLength(1);
      const [count] = await ownerRows<{ n: number }>(
        `SELECT count(*)::int AS n FROM journal_transaction
          WHERE ledger_id = $1 AND idempotency_key = $2`,
        [w.pw.ledgerId, `anomaly-resolution:${anomalyId}`],
      );
      expect(count!.n).toBe(1);
    });

    it('deux anomalies pour le même manque ou la même opération : payé une fois', async () => {
      const short = await w.shortfall();
      const late = await w.lateSale(5000, 1000);
      const copy = (id: string) =>
        w.asApp(async (db) => {
          const { rows } = await db.query<{ id: string }>(
            `INSERT INTO anomaly (operator_id, ledger_id, kind, media_id, device_id, seq,
                                  transaction_id,
                                  amount, loss_bearer, detail)
             SELECT operator_id, ledger_id, kind, media_id, device_id, seq, transaction_id, amount,
                    loss_bearer, detail FROM anomaly WHERE id = $1 RETURNING id`,
            [id],
          );
          return rows[0]!.id;
        });
      for (const original of [short.anomalyId, late.anomalyId]) {
        const twin = await copy(original);
        await w.resolve(original, await w.request(original));
        expect(await code(w.resolve(twin, await w.request(twin)))).toMatch(/^CL0(01|68)$/);
        expect(await w.resolutions(twin)).toEqual([]);
      }
    });

    it('manque réduit ou annulé entre-temps : la résolution suit le reste dû', async () => {
      const reduced = await w.shortfall();
      await w.asApp((db) =>
        db.query('SELECT reduce_offline_shortfall($1, 1000, $1)', [reduced.saleTx]),
      );
      // Réduction sans annulation réelle : l'anomalie dit 2 000, le compte d'attente 3 000.
      expect(await code(w.resolve(reduced.anomalyId, await w.request(reduced.anomalyId)))).toBe(
        'CL001',
      );

      const reversed = await w.shortfall();
      await w.submit(reversed.t, [
        {
          type: 'REVERSAL',
          occurred_at: new Date().toISOString(),
          reverses_seq: 1,
          snapshot_version: reversed.version,
          vendor_session_id: reversed.t.sessionId,
          config_id: reversed.t.configId,
          online_status: 'NOT_ATTEMPTED',
        },
      ]);
      expect((await w.anomaly(reversed.anomalyId)).status).toBe('RESOLVED');
      expect(await code(w.resolve(reversed.anomalyId, await w.request(reversed.anomalyId)))).toBe(
        'CL068',
      );
    });
  });

  describe('annulation d’une vente dont le manque est déjà soldé', () => {
    const reversal = (ctx: Awaited<ReturnType<ResolutionWorld['shortfall']>>) => ({
      type: 'REVERSAL',
      occurred_at: new Date().toISOString(),
      reverses_seq: 1,
      snapshot_version: ctx.version,
      vendor_session_id: ctx.t.sessionId,
      config_id: ctx.t.configId,
      online_status: 'NOT_ATTEMPTED',
    });

    const mirrored = (saleTx: string) =>
      ownerRows<{ account_id: string; amount: number }>(
        `SELECT account_id, -amount::int AS amount FROM posting WHERE transaction_id = $1`,
        [saleTx],
      );

    /** Net de la vente, de sa résolution et de leurs contre-passations, par compte. */
    const net = async (saleTx: string, anomalyId: string): Promise<string[]> => {
      const rows = await ownerRows<{ l: string }>(
        `WITH base AS (
           SELECT $1::uuid AS id UNION
           SELECT transaction_id FROM anomaly_resolution WHERE anomaly_id = $2)
         SELECT a.purpose || ':' || sum(p.amount) AS l
           FROM journal_transaction t
           JOIN posting p ON p.transaction_id = t.id JOIN account a ON a.id = p.account_id
          WHERE t.id IN (SELECT id FROM base) OR t.reverses_id IN (SELECT id FROM base)
          GROUP BY a.purpose HAVING sum(p.amount) <> 0`,
        [saleTx, anomalyId],
      );
      return rows.map((r) => r.l);
    };
    const reversalsOfResolution = async (anomalyId: string): Promise<number> => {
      const rows = await ownerRows(
        `SELECT 1 FROM journal_transaction t JOIN anomaly_resolution r
             ON t.reverses_id = r.transaction_id WHERE r.anomaly_id = $1`,
        [anomalyId],
      );
      return rows.length;
    };
    const resolved = async () => {
      const ctx = await w.shortfall();
      await w.resolve(ctx.anomalyId, await w.request(ctx.anomalyId));
      return ctx;
    };
    const reverse = (db: Client, saleTx: string, lines: Array<Record<string, unknown>>) =>
      w.post(db, 'REVERSAL', `annulation:${randomUUID()}`, lines as never, {
        reverses: saleTx,
        source: 'ONLINE',
      });

    it('lot hors ligne : vente et résolution contre-passées ensemble, attente nulle', async () => {
      const ctx = await resolved();
      const before = await w.spendable(ctx.m);
      const [r] = await w.submit(ctx.t, [reversal(ctx)]);
      expect(r).toMatchObject({ status: 'ACCEPTED' });
      expect(await net(ctx.saleTx, ctx.anomalyId)).toEqual([]);
      expect(await reversalsOfResolution(ctx.anomalyId)).toBe(1);
      expect(await w.spendable(ctx.m)).toBe(before + 6000);
    });

    it('connexion applicative, sans l’API : la base écrit la résolution inverse', async () => {
      const ctx = await resolved();
      await w.asApp(async (db) => reverse(db, ctx.saleTx, await mirrored(ctx.saleTx)));
      expect(await net(ctx.saleTx, ctx.anomalyId)).toEqual([]);
    });

    // Voies en ligne, demande hors délai et back-office : toutes passent par le moteur.
    it.each(['ONLINE', 'BACKOFFICE'] as const)(
      'moteur, source %s : miroir de la vente et de la résolution',
      async (source) => {
        const ctx = await resolved();
        await w.tenant.run(w.op, (client: TxClient) =>
          w.engine.execute(client, {
            type: 'REVERSAL',
            source,
            idempotencyKey: `voie:${randomUUID()}`,
            occurredAt: new Date(),
            ledgerId: w.pw.ledgerId,
            eventId: w.eventId,
            currency: 'XOF',
            reversesId: ctx.saleTx,
            createdBy: w.author,
            approvedBy: w.approver,
            payload: {},
          }),
        );
        expect(await net(ctx.saleTx, ctx.anomalyId)).toEqual([]);
        expect(await reversalsOfResolution(ctx.anomalyId)).toBe(1);
      },
    );

    it('lignes libres à la place du miroir de la vente : refusées au COMMIT', async () => {
      const ctx = await resolved();
      const lines = await mirrored(ctx.saleTx);
      const merchant = await w.account('MERCHANT');
      const loss = await w.account('OPE_PERTES');
      const forged = [
        ...lines,
        { account_id: loss, amount: 5 },
        { account_id: merchant, amount: -5 },
      ];
      expect(await code(w.asApp((db) => reverse(db, ctx.saleTx, forged)))).toBe('CL001');
    });

    it('résolution inverse écrite par l’appelant : miroir exact, une seule fois', async () => {
      const ctx = await resolved();
      const [r] = await w.resolutions(ctx.anomalyId);
      const resolution = r!.transaction_id as string;
      const attempt = async (amount: number, times = 1) =>
        code(
          w.asApp(async (db) => {
            await reverse(db, ctx.saleTx, await mirrored(ctx.saleTx));
            const lines = (await mirrored(resolution)).map((l) => ({
              ...l,
              amount: Math.sign(l.amount) * amount,
            }));
            for (let i = 0; i < times; i += 1) await reverse(db, resolution, lines);
          }),
        );
      expect(await attempt(1)).toBe('CL001');
      expect(await attempt(3000, 2)).toBe('23505');
      expect(await attempt(3000)).toBe('ACCEPTÉ');
      expect(await reversalsOfResolution(ctx.anomalyId)).toBe(1);
      expect(await net(ctx.saleTx, ctx.anomalyId)).toEqual([]);
    });

    it('résolution inverse sans la vente : refusée', async () => {
      const ctx = await resolved();
      const [r] = await w.resolutions(ctx.anomalyId);
      const resolution = r!.transaction_id as string;
      expect(
        await code(w.asApp(async (db) => reverse(db, resolution, await mirrored(resolution)))),
      ).toBe('CL001');
    });

    it('réduction du manque après la résolution : sans effet', async () => {
      const ctx = await resolved();
      await w.asApp((db) =>
        db.query('SELECT reduce_offline_shortfall($1, 1000, $1)', [ctx.saleTx]),
      );
      expect((await w.anomaly(ctx.anomalyId)).amount).toBe('3000');
    });

    it('vente avec un manque : les soldes des comptes de pertes sont pris d’avance', async () => {
      const ctx = await w.shortfall();
      const lines = await mirrored(ctx.saleTx);
      const loss = await w.account('ORG_PERTES');
      let done = false;
      let pending!: Promise<string>;
      await withOwner(async (db) => {
        await db.query('BEGIN');
        await db.query(
          `INSERT INTO account_balance (account_id, operator_id) VALUES ($1, $2)
           ON CONFLICT (account_id) DO NOTHING`,
          [loss, w.op],
        );
        await db.query('SELECT 1 FROM account_balance WHERE account_id = $1 FOR UPDATE', [loss]);
        pending = code(w.asApp((app) => reverse(app, ctx.saleTx, lines))).finally(() => {
          done = true;
        });
        await new Promise((resolve) => setTimeout(resolve, 700));
        expect(done).toBe(false);
        await db.query('COMMIT');
      });
      expect(await pending).toBe('ACCEPTÉ');
    });

    it('annulation lancée avant la validation : contre-passe aussi la résolution', async () => {
      const ctx = await w.shortfall();
      const request = await w.request(ctx.anomalyId);
      const lines = await mirrored(ctx.saleTx);
      let pending!: Promise<string>;
      await w.resolve(ctx.anomalyId, request, false, async () => {
        // L'annulation ne voit pas encore la résolution, puis attend le compte d'attente.
        pending = code(w.asApp((db) => reverse(db, ctx.saleTx, lines)));
        await new Promise((resolve) => setTimeout(resolve, 500));
      });
      expect(await pending).toBe('ACCEPTÉ');
      expect(await net(ctx.saleTx, ctx.anomalyId)).toEqual([]);
    });
  });

  describe('verrous : terminal, puis bracelet, avant les soldes', () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 700));
    const kinds = {
      LATE_SALE: () => w.lateSale(5000, 1000),
      INDEMNITY: () => w.nonCompliant(2000),
    };

    it.each(['LATE_SALE', 'INDEMNITY'] as const)(
      '%s en cours, puis un lot du même terminal : les deux aboutissent',
      async (kind) => {
        const ctx = await kinds[kind]();
        const request = await w.request(ctx.anomalyId);
        let lot!: ReturnType<ResolutionWorld['submit']>;
        const done = code(
          w.resolve(ctx.anomalyId, request, false, undefined, async () => {
            lot = w.submit(ctx.t, [w.pw.sale(ctx.t, ctx.m, 100, ctx.version)]);
            await pause();
          }),
        );
        expect(await done).toBe('ACCEPTÉ');
        expect((await lot)[0]).toMatchObject({ status: 'ACCEPTED' });
      },
    );

    it.each(['LATE_SALE', 'INDEMNITY'] as const)(
      'un lot du même terminal en cours, puis %s : les deux aboutissent',
      async (kind) => {
        const ctx = await kinds[kind]();
        const request = await w.request(ctx.anomalyId);
        const merchant = await w.account('MERCHANT');
        let lot!: ReturnType<ResolutionWorld['submit']>;
        let done!: Promise<string>;
        await withOwner(async (db) => {
          await db.query('BEGIN');
          await db.query('SELECT 1 FROM account_balance WHERE account_id = $1 FOR UPDATE', [
            merchant,
          ]);
          lot = w.submit(ctx.t, [w.pw.sale(ctx.t, ctx.m, 100, ctx.version)]);
          await pause();
          done = code(w.resolve(ctx.anomalyId, request));
          await pause();
          await db.query('COMMIT');
        });
        expect(await done).toBe('ACCEPTÉ');
        expect((await lot)[0]).toMatchObject({ status: 'ACCEPTED' });
      },
    );
  });

  describe('statut de l’événement et du grand livre (SPEC §12.1)', () => {
    afterEach(async () => {
      await w.eventStatus('LIVE');
      await w.force(`UPDATE ledger SET status = 'OPEN' WHERE id = $1`, [w.pw.ledgerId]);
    });

    it.each([
      ['DRAFT', 'CL001', 'CL001'],
      ['CLOSING', 'CL001', 'CL001'],
      ['RECONCILING', 'ACCEPTÉ', 'ACCEPTÉ'],
      ['SETTLING', 'CL001', 'ACCEPTÉ'],
      ['CLOSED', 'CL001', 'CL001'],
    ])('%s : manque %s, vente tardive %s', async (status, shortfall, late) => {
      const a = await w.shortfall();
      const b = await w.lateSale(5000, 1000);
      const ra = await w.request(a.anomalyId);
      const rb = await w.request(b.anomalyId);
      await w.eventStatus(status);
      expect(await code(w.resolve(a.anomalyId, ra))).toBe(shortfall);
      expect(await code(w.resolve(b.anomalyId, rb))).toBe(late);
    });

    it('grand livre LOCKED : CL003', async () => {
      const { anomalyId } = await w.shortfall();
      const request = await w.request(anomalyId);
      await w.force(`UPDATE ledger SET status = 'LOCKED' WHERE id = $1`, [w.pw.ledgerId]);
      expect(await code(w.resolve(anomalyId, request))).toBe('CL003');
      expect(
        await code(w.asApp((db) => readResolutionPlan(db as unknown as TxClient, anomalyId))),
      ).toBe('CL003');
    });
  });
});

describe('clôture après résolution d’un écart (WP07)', () => {
  let w: ResolutionWorld;
  beforeAll(async () => {
    w = await ResolutionWorld.create();
  });
  afterAll(async () => {
    await w?.pw.close();
  });

  it('SETTLING refusé tant que le manque est ouvert, puis atteint', async () => {
    const { anomalyId } = await w.shortfall();
    await w.force(`UPDATE event SET ends_at = now() - interval '30 days' WHERE id = $1`, [
      w.eventId,
    ]);
    const to = (status: string) =>
      w.asApp((db) =>
        db.query('SELECT set_event_status($1, $2, $3)', [w.eventId, status, w.author]),
      );
    await to('CLOSING');
    await to('RECONCILING');
    await expect(to('SETTLING')).rejects.toMatchObject({ code: 'CL019' });
    await w.resolve(anomalyId, await w.request(anomalyId));
    await to('SETTLING');
    const [event] = await ownerRows<{ status: string }>('SELECT status FROM event WHERE id = $1', [
      w.eventId,
    ]);
    expect(event!.status).toBe('SETTLING');
  });
});
