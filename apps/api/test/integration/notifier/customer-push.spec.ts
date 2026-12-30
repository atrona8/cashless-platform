// Alerte sur le téléphone après une correction (mission RE, WP06 ; ADR-476) : la correction passe par
// l'API, l'envoi par le travailleur `customer-push-dispatch` sous le rôle `cashless_notifier`. Aucun
// envoi réel : faux port.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { ModuleRef } from '@nestjs/core';
import { Pool } from 'pg';
import { CustomerPushDispatchWorker } from '../../../src/notifier/customer-push-dispatch.worker';
import { CustomerPushesRepository } from '../../../src/notifier/customer-pushes.repository';
import { DisabledPushSender, FakePushSender } from '../../../src/notifier/push-sender.port';
import type { PushSender } from '../../../src/notifier/push-sender.port';
import { WorkerRegistry } from '../../../src/processes/worker';
import { connect, NOTIFIER_URL, OWNER_URL, withOwner } from '../../support/db';
import {
  createCorrectionWorld,
  type CorrectionWorld,
} from '../../support/desk-correction-fixtures';
import { ownerRows } from '../../support/media-fixtures';

jest.setTimeout(180_000);

describe('alerte sur le téléphone après une correction', () => {
  let x: CorrectionWorld;
  let pool: Pool;

  beforeAll(async () => {
    x = await createCorrectionWorld();
    pool = new Pool({ connectionString: NOTIFIER_URL, max: 4 });
  });
  afterAll(async () => {
    await pool.end();
    await x.c.app.close();
  });
  beforeEach(() =>
    withOwner(async (db) => {
      await db.query('DELETE FROM customer_push_token');
    }),
  );

  const worker = (sender: PushSender) =>
    new CustomerPushDispatchWorker(
      { get: () => new WorkerRegistry() } as unknown as ModuleRef,
      new CustomerPushesRepository(pool),
      sender,
    );

  /** Compte au téléphone enregistré, puis correction d'une de ses recharges. */
  async function corrected(token = `tok-${randomUUID()}`): Promise<string> {
    const r = await registered(token);
    expect((await x.correct(r.txId, x.body(r.media, 10_000))).status).toBe(201);
    return token;
  }

  /** Recharge à corriger, d'un compte dont un téléphone est enregistré. */
  async function registered(token = `tok-${randomUUID()}`) {
    const r = await x.recharge(100_000);
    const id = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name)
         VALUES ($1, 'CUSTOMER', $2, 'Fatou Diop')`,
        [id, x.c.w.ops.a],
      );
      await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [r.walletId, id]);
      await db.query(
        `INSERT INTO customer_push_token (operator_id, customer_id, installation_id, platform, token)
         VALUES ($1, $2, 'tel-1', 'ANDROID', $3)`,
        [x.c.w.ops.a, id, token],
      );
    });
    return { ...r, customerId: id };
  }

  const deliveries = () =>
    ownerRows<{ status: string; attempts: number; failure_code: string | null }>(
      'SELECT status, attempts, failure_code FROM customer_push_delivery',
      [],
    );
  const tokenCount = async () =>
    (await ownerRows<{ n: number }>('SELECT count(*)::int AS n FROM customer_push_token', []))[0]!
      .n;

  it('une seule alerte, texte général : ni montant, ni événement, ni nom', async () => {
    const token = await corrected();
    const sender = new FakePushSender();
    const a = worker(sender);
    await Promise.all([a.runOnce(), worker(sender).runOnce()]);
    await a.runOnce();
    expect(sender.sent).toHaveLength(1);
    const [sent] = sender.sent;
    expect([sent!.token, sent!.platform]).toEqual([token, 'ANDROID']);
    expect(`${sent!.title} ${sent!.body}`).not.toMatch(/\d|FCFA|Fatou/);
    expect(await deliveries()).toEqual([{ status: 'SENT', attempts: 1, failure_code: null }]);
  });

  it('téléphone retiré au même instant : la correction passe, sans attendre ni alerte', async () => {
    const r = await registered();
    const other = await connect(OWNER_URL);
    try {
      await other.query('BEGIN');
      await other.query('DELETE FROM customer_push_token WHERE customer_id = $1', [r.customerId]);
      const correction = x.correct(r.txId, x.body(r.media, 10_000)).then((res) => res.status);
      const first = await Promise.race([
        correction,
        new Promise((resolve) => setTimeout(() => resolve('en attente'), 5_000)),
      ]);
      await other.query('COMMIT');
      expect([first, await correction]).toEqual([201, 201]);
    } finally {
      await other.end();
    }
    expect(await deliveries()).toEqual([]);
    expect(
      await ownerRows('SELECT kind FROM customer_notification WHERE customer_id = $1', [
        r.customerId,
      ]),
    ).toEqual([{ kind: 'CASH_TOPUP_CORRECTED' }]);
  });

  it('jeton périmé : retiré, avec son alerte', async () => {
    await corrected();
    const sender = new FakePushSender();
    sender.result = { ok: false, code: 'REJECTED', stale: true };
    await worker(sender).runOnce();
    expect(await tokenCount()).toBe(0);
    expect(await deliveries()).toEqual([]);
  });

  it('sans clés : rien n’est envoyé, l’alerte est écartée', async () => {
    await corrected();
    await worker(new DisabledPushSender()).runOnce();
    expect(await deliveries()).toEqual([
      { status: 'SKIPPED', attempts: 1, failure_code: 'NOT_CONFIGURED' },
    ]);
    expect(await tokenCount()).toBe(1);
  });

  it('cinq échecs : une ligne d’alerte sans jeton, l’argent ne bouge pas', async () => {
    const token = await corrected();
    const money = () =>
      ownerRows<{ n: string; total: string }>(
        'SELECT count(*)::text AS n, coalesce(sum(balance), 0)::text AS total FROM account_balance',
        [],
      );
    const before = await money();
    const sender = new FakePushSender();
    sender.failure = true;
    const lines: string[] = [];
    const spy = jest.spyOn(console, 'error').mockImplementation((line: string) => {
      lines.push(String(line));
    });
    try {
      for (let i = 0; i < 7; i += 1) {
        await worker(sender).runOnce();
        await withOwner((db) =>
          db.query(
            `UPDATE customer_push_delivery SET next_attempt_at = now() - interval '1 second'
              WHERE status = 'PENDING'`,
          ),
        );
      }
    } finally {
      spy.mockRestore();
    }
    expect(await deliveries()).toEqual([
      { status: 'FAILED', attempts: 5, failure_code: 'UNKNOWN' },
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('CUSTOMER_PUSH_FAILED');
    expect(lines[0]).not.toContain(token);
    expect(await money()).toEqual(before);
  });
});
