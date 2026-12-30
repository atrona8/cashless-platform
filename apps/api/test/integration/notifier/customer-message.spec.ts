// Message au festivalier après la correction ou l'annulation d'une recharge en espèces (mission RE,
// WP06 ; ADR-475, ADR-476 ; SPEC §13.5) : la correction passe par l'API, l'envoi par le travailleur
// `customer-message-dispatch` sous le rôle `cashless_notifier`. Aucun envoi réel.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { ModuleRef } from '@nestjs/core';
import { Pool } from 'pg';
import { AuditService } from '../../../src/audit/audit.service';
import { loadConfig } from '../../../src/config/config';
import { CustomerMessageDispatchWorker } from '../../../src/notifier/customer-message-dispatch.worker';
import { CustomerMessagesRepository } from '../../../src/notifier/customer-messages.repository';
import {
  FakePlatformSmsSender,
  FakeSmsSender,
} from '../../../src/operator-settings/sms/fake-sms-sender';
import { SmsVault } from '../../../src/operator-settings/sms/sms-vault';
import { WorkerRegistry } from '../../../src/processes/worker';
import { FakeWhatsAppNotificationSender } from '../../../src/whatsapp/whatsapp-notification-sender';
import { freshPhone } from '../../support/customer-auth';
import { NOTIFIER_URL, withOwner } from '../../support/db';
import {
  createCorrectionWorld,
  type CorrectionWorld,
  type Recharge,
} from '../../support/desk-correction-fixtures';
import { ownerRows } from '../../support/media-fixtures';

jest.setTimeout(180_000);

interface Row {
  channel: string;
  status: string;
  attempts: number;
  failure_code: string | null;
}

describe('message au festivalier après une correction', () => {
  let x: CorrectionWorld;
  let pool: Pool;
  let eventName: string;
  const smsVault = new SmsVault(loadConfig());

  beforeAll(async () => {
    x = await createCorrectionWorld();
    pool = new Pool({ connectionString: NOTIFIER_URL, max: 4 });
    eventName = (
      await ownerRows<{ name: string }>('SELECT name FROM event WHERE id = $1', [x.c.w.ids.eventA])
    )[0]!.name;
  });
  afterAll(async () => {
    await pool.end();
    await x.c.app.close();
  });
  beforeEach(() => withOwner((db) => db.query('DELETE FROM customer_message')));

  /** Compte rattaché au portefeuille, au numéro vérifié ou non. */
  async function account(walletId: string, verified = true): Promise<string> {
    const phone = freshPhone();
    const id = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name)
         VALUES ($1, 'CUSTOMER', $2, 'Fatou Diop')`,
        [id, x.c.w.ops.a],
      );
      if (verified)
        await db.query(
          'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
          [id, x.c.w.ops.a, phone],
        );
      await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [walletId, id]);
    });
    return phone;
  }

  function makeWorker() {
    const sms = new FakeSmsSender();
    const platformSms = new FakePlatformSmsSender();
    const whatsapp = new FakeWhatsAppNotificationSender();
    const worker = new CustomerMessageDispatchWorker(
      { get: () => new WorkerRegistry() } as unknown as ModuleRef,
      new CustomerMessagesRepository(pool),
      smsVault,
      sms,
      platformSms,
      whatsapp,
    );
    return { worker, sms, platformSms, whatsapp };
  }

  const messages = () =>
    ownerRows<Row>('SELECT channel, status, attempts, failure_code FROM customer_message', []);
  const due = () =>
    withOwner((db) =>
      db.query(
        `UPDATE customer_message SET next_attempt_at = now() - interval '1 second',
                claimed_until = NULL WHERE status = 'PENDING'`,
      ),
    );

  async function corrected(amount: number | null, on?: Recharge) {
    const r = on ?? (await x.recharge(100_000));
    const phone = await account(r.walletId);
    const res = await x.correct(r.txId, x.body(r.media, amount));
    expect(res.status).toBe(201);
    return { r, phone };
  }

  it('correction : un seul message WhatsApp, ancien et nouveau montants, rien d’autre', async () => {
    const { phone } = await corrected(10_000);
    const { worker, whatsapp, sms, platformSms } = makeWorker();
    await worker.runOnce();
    await worker.runOnce();
    expect(whatsapp.corrections).toEqual([
      {
        to: phone,
        eventName,
        oldAmount: '100 000 FCFA',
        outcome: 'corrigée à 10 000 FCFA',
      },
    ]);
    expect([...sms.sent, ...platformSms.sent]).toEqual([]);
    expect(await messages()).toEqual([
      { channel: 'WHATSAPP', status: 'SENT', attempts: 1, failure_code: null },
    ]);
  });

  it('WhatsApp non configuré : un SMS « annulée » de 160 caractères au plus', async () => {
    const { phone } = await corrected(null);
    const { worker, whatsapp, platformSms } = makeWorker();
    whatsapp.behavior = 'UNCONFIGURED';
    await worker.runOnce();
    await worker.runOnce();
    await worker.runOnce();
    expect(platformSms.sent).toHaveLength(1);
    const [sent] = platformSms.sent;
    expect(sent!.to).toBe(phone);
    expect(sent!.text).toContain('100 000 FCFA');
    expect(sent!.text).toContain('annulée');
    expect(sent!.text).not.toMatch(/http|Fatou|solde/i);
    expect([...sent!.text].length).toBeLessThanOrEqual(160);
    expect(await messages()).toEqual([
      { channel: 'SMS', status: 'SENT', attempts: 1, failure_code: null },
    ]);
  });

  it('numéro sans WhatsApp : SMS aussitôt', async () => {
    await corrected(10_000);
    const { worker, whatsapp, platformSms } = makeWorker();
    whatsapp.behavior = 'FAIL';
    whatsapp.failWith = 'REJECTED';
    await worker.runOnce();
    await worker.runOnce();
    expect(whatsapp.corrections).toHaveLength(1);
    expect(platformSms.sent).toHaveLength(1);
  });

  it('aucun message pour un bracelet anonyme ni un compte sans numéro vérifié', async () => {
    const anonymous = await x.recharge(100_000);
    expect((await x.correct(anonymous.txId, x.body(anonymous.media, 10_000))).status).toBe(201);
    const unverified = await x.recharge(100_000);
    await account(unverified.walletId, false);
    expect((await x.correct(unverified.txId, x.body(unverified.media, 10_000))).status).toBe(201);
    expect(await messages()).toEqual([]);
  });

  it('transaction annulée après la mise en file : aucun message', async () => {
    const r = await x.recharge(100_000);
    await account(r.walletId);
    const audit = x.c.app.get(AuditService, { strict: false });
    const record = audit.record.bind(audit);
    const spy = jest.spyOn(audit, 'record').mockImplementation((client, entry) => {
      if (entry.action === 'CASH_TOPUP_CORRECTED') return Promise.reject(new Error('panne'));
      return record(client, entry);
    });
    try {
      const res = await x.correct(r.txId, x.body(r.media, 10_000));
      expect(res.status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(await messages()).toEqual([]);
  });

  it('rejeu idempotent de la correction : un seul message', async () => {
    const r = await x.recharge(100_000);
    await account(r.walletId);
    const sent = x.body(r.media, 10_000);
    const key = x.c.seqKey(x.c.device);
    const first = await x.correct(r.txId, sent, { key });
    const again = await x.correct(r.txId, sent, { key });
    expect([first.status, again.status]).toEqual([201, 201]);
    expect(again.body).toEqual(first.body);
    expect(await messages()).toHaveLength(1);
  });

  it('deux travailleurs en même temps : un seul envoi', async () => {
    await corrected(10_000);
    const a = makeWorker();
    const b = makeWorker();
    await Promise.all([a.worker.runOnce(), b.worker.runOnce()]);
    expect([...a.whatsapp.corrections, ...b.whatsapp.corrections]).toHaveLength(1);
  });

  it('fournisseurs en panne : correction intacte, 5 essais par canal, alerte sans numéro', async () => {
    const { r, phone } = await corrected(10_000);
    const paid = await x.paid(r.walletId);
    const lines: string[] = [];
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation((...args) => void lines.push(args.join(' '))),
    );
    const { worker, whatsapp, platformSms } = makeWorker();
    whatsapp.behavior = 'FAIL';
    whatsapp.failWith = 'TIMEOUT';
    platformSms.failWith = 'CONNECTION_FAILED';
    try {
      for (let i = 0; i < 12; i += 1) {
        await due();
        await worker.runOnce();
      }
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    expect(whatsapp.corrections).toHaveLength(5);
    expect(platformSms.sent).toHaveLength(5);
    expect(await messages()).toEqual([
      { channel: 'SMS', status: 'FAILED', attempts: 5, failure_code: 'SMS_ERROR' },
    ]);
    const alerts = lines.filter((line) => line.includes('CUSTOMER_MESSAGE_FAILED'));
    expect(alerts).toHaveLength(1);
    expect(JSON.parse(alerts[0]!)).toMatchObject({ level: 'ALERT', channel: 'SMS' });
    expect(lines.join('\n')).not.toContain(phone.slice(4));
    expect(await x.paid(r.walletId)).toBe(paid);
  });
});
