// Par quel compte part le SMS d'une notification (mission AL, WP13 ; ADR-434, ADR-288) : par celui de la plateforme avant
// que le prestataire ait le sien, par le sien tant qu'il est actif, par la plateforme après le retrait, y compris pour les
// livraisons déjà en file. Faux locaux seuls (aucun réseau), rôle réel `cashless_notifier`.
import 'reflect-metadata';
import type { ModuleRef } from '@nestjs/core';
import { Pool } from 'pg';
import { loadConfig } from '../../../../src/config/config';
import { DeliveriesRepository } from '../../../../src/notifier/deliveries.repository';
import { NotificationDispatchWorker } from '../../../../src/notifier/notification-dispatch.worker';
import { FakeMailSender } from '../../../../src/operator-settings/mail/fake-mail-sender';
import {
  FakePlatformSmsSender,
  FakeSmsSender,
} from '../../../../src/operator-settings/sms/fake-sms-sender';
import { SmsVault } from '../../../../src/operator-settings/sms/sms-vault';
import { SmtpVault } from '../../../../src/operator-settings/smtp-vault';
import { WorkerRegistry } from '../../../../src/processes/worker';
import { FakeWhatsAppNotificationSender } from '../../../../src/whatsapp/whatsapp-notification-sender';
import { NOTIFIER_URL, withOwner } from '../../../support/db';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../../support/media-fixtures';

jest.setTimeout(120_000);

const PHONE = '+221771234588';

describe('envoi des SMS avant, pendant et après le compte du prestataire', () => {
  let w: MediaWorld;
  let pool: Pool;
  let own: FakeSmsSender;
  let platform: FakePlatformSmsSender;
  let worker: NotificationDispatchWorker;
  const config = loadConfig();
  const vault = new SmsVault(config);
  let counter = 0;

  beforeAll(async () => {
    w = await createMediaWorld();
    pool = new Pool({ connectionString: NOTIFIER_URL, max: 2 });
  });
  afterAll(async () => {
    await pool.end();
  });
  beforeEach(async () => {
    own = new FakeSmsSender();
    platform = new FakePlatformSmsSender();
    worker = new NotificationDispatchWorker(
      { get: () => new WorkerRegistry() } as unknown as ModuleRef,
      new DeliveriesRepository(pool),
      new SmtpVault(config),
      vault,
      new FakeMailSender(),
      own,
      platform,
      new FakeWhatsAppNotificationSender(),
      () => Promise.resolve([{ address: '93.184.216.34' }]),
      config,
    );
    await withOwner(async (db) => {
      await db.query('DELETE FROM notification_delivery');
      await db.query('DELETE FROM staff_notification');
      await db.query('DELETE FROM operator_sms_account');
      await db.query(`UPDATE platform_sms_policy SET sms_operator_choice = 'OPERATOR_CHOICE'`);
      await db.query('UPDATE app_user SET phone = $2 WHERE id = $1', [
        w.operatorAdminA.userId,
        PHONE,
      ]);
    });
  });

  /** Compte actif du prestataire, dont le secret a été saisi par `by` (sous son rôle réel). */
  async function activate(by: 'OPERATOR' | 'PLATFORM' = 'OPERATOR'): Promise<void> {
    const sealed = vault.sealSmsSecret(w.ops.a, 'secret-fictif-du-prestataire');
    await withOwner(async (db) => {
      await db.query('BEGIN');
      if (by === 'OPERATOR') {
        await db.query('SET LOCAL ROLE cashless_app');
        await db.query(`SELECT set_config('app.operator_id', $1, true)`, [w.ops.a]);
      }
      await db.query(
        `INSERT INTO operator_sms_account (operator_id, provider, sender_id, secret_sealed, secret_set_at)
         VALUES ($1, 'FAKE_A', 'ASMS', $2, now())`,
        [w.ops.a, sealed],
      );
      await db.query(
        `UPDATE operator_sms_account SET last_test_at = now(), last_test_ok = true,
           last_test_config_version = config_version, active = true WHERE operator_id = $1`,
        [w.ops.a],
      );
      await db.query('COMMIT');
    });
  }
  const withdraw = () =>
    withOwner((db) =>
      db.query(`UPDATE platform_sms_policy SET sms_operator_choice = 'PLATFORM_ONLY'`),
    );

  async function queue(): Promise<string> {
    counter += 1;
    return withOwner(async (db) => {
      const n = await db.query<{ id: string }>(
        `INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no)
         VALUES ($1, $2, 'CLOSING_REMINDER', $3, 'CLOSING', $4) RETURNING id`,
        [w.ops.a, w.operatorAdminA.userId, w.ids.eventA, counter],
      );
      const d = await db.query<{ id: string }>(
        `INSERT INTO notification_delivery (operator_id, notification_id, channel, next_attempt_at)
         VALUES ($1, $2, 'SMS', now() - interval '1 second') RETURNING id`,
        [w.ops.a, n.rows[0]!.id],
      );
      return d.rows[0]!.id;
    });
  }
  const delivery = async (id: string) =>
    (
      await ownerRows<{ status: string; attempts: number; failure_code: string | null }>(
        'SELECT status, attempts, failure_code FROM notification_delivery WHERE id = $1',
        [id],
      )
    )[0]!;
  const counts = () => [own.sent.length, platform.sent.length];

  it('avant : la plateforme ; pendant : son compte ; après le retrait : la plateforme', async () => {
    const before = await queue();
    await worker.runOnce();
    expect(counts()).toEqual([0, 1]);
    expect(platform.sent[0]).toMatchObject({ to: PHONE });
    await activate();
    const during = await queue();
    await worker.runOnce();
    expect(counts()).toEqual([1, 1]);
    expect(own.sent[0]).toMatchObject({ to: PHONE, senderId: 'ASMS' });
    await withdraw();
    const after = await queue();
    await worker.runOnce();
    expect(counts()).toEqual([1, 2]);
    for (const id of [before, during, after])
      expect(await delivery(id)).toMatchObject({ status: 'SENT', attempts: 1 });
  });

  it('en file au moment du retrait : partent par la plateforme, une fois chacune', async () => {
    await activate();
    const ids = [await queue(), await queue()];
    await withdraw();
    await worker.runOnce();
    await worker.runOnce();
    expect(counts()).toEqual([0, 2]);
    for (const id of ids) expect(await delivery(id)).toMatchObject({ status: 'SENT', attempts: 1 });
  });

  it('échec par son compte puis retrait : la reprise part par la plateforme, ni perte ni double', async () => {
    await activate();
    const id = await queue();
    own.failWith = 'TIMEOUT';
    await worker.runOnce();
    expect(await delivery(id)).toMatchObject({ status: 'PENDING', failure_code: 'TIMEOUT' });
    expect(counts()).toEqual([1, 0]);
    await withdraw();
    await withOwner((db) => db.query(`UPDATE notification_delivery SET next_attempt_at = now()`));
    await worker.runOnce();
    await worker.runOnce();
    expect(counts()).toEqual([1, 1]);
    expect(await delivery(id)).toMatchObject({ status: 'SENT', attempts: 2 });
  });

  it('déjà prise avant le retrait : terminée par le compte pris, jamais reprise par la plateforme', async () => {
    await activate();
    const id = await queue();
    const repository = new DeliveriesRepository(pool);
    const jobs = await repository.claim('en-vol', 5);
    expect(jobs[0]?.sms_account).not.toBeNull();
    await withdraw();
    await worker.runOnce();
    expect(counts()).toEqual([0, 0]);
    await repository.finish(id, 'SENT', null);
    await worker.runOnce();
    expect(counts()).toEqual([0, 0]);
  });

  it('en panne, son compte ne bascule pas vers la plateforme (ADR-288)', async () => {
    await activate();
    const id = await queue();
    own.failWith = 'AUTH_FAILED';
    await worker.runOnce();
    expect(counts()).toEqual([1, 0]);
    expect(await delivery(id)).toMatchObject({ status: 'PENDING', failure_code: 'SMS_ERROR' });
  });

  it('réglage fermé, ligne absente comprise : un compte saisi par le prestataire n’est jamais employé', async () => {
    await activate();
    // Ligne du réglage supprimée par le propriétaire : aucun déclencheur, le compte reste actif.
    await withOwner((db) => db.query('DELETE FROM platform_sms_policy'));
    await queue();
    await worker.runOnce();
    expect(counts()).toEqual([0, 1]);
    await withOwner((db) => db.query('INSERT INTO platform_sms_policy DEFAULT VALUES'));
  });

  it('le compte saisi par la plateforme reste employé quand le réglage est fermé (ADR-336)', async () => {
    await withdraw();
    await activate('PLATFORM');
    await queue();
    await worker.runOnce();
    expect(counts()).toEqual([1, 0]);
  });
});
