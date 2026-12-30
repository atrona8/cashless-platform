// Processus `notifier` (mission 14m, WP07 ; COM-08, FR-008, C-004, C-005 ; research R3) sur la base du lot, sous le rôle
// `cashless_notifier` (aucun droit de table) : envoi par canaux indépendants, compte inactif ignoré, reprise après bail
// expiré, 5 essais au plus (dont le bail expiré à la 5e prise, migration 0121), décisions concurrentes à deux
// connexions (`FOR UPDATE SKIP LOCKED`), secrets scellés, garde anti-SSRF, aucun texte sensible journalisé.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { ModuleRef } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Pool, type Client } from 'pg';
import { loadConfig } from '../../../src/config/config';
import { NotificationDispatchWorker } from '../../../src/notifier/notification-dispatch.worker';
import { DeliveriesRepository } from '../../../src/notifier/deliveries.repository';
import { FakeMailSender } from '../../../src/operator-settings/mail/fake-mail-sender';
import { MAIL_SENDER } from '../../../src/operator-settings/mail/mail-sender.port';
import type { HostResolver } from '../../../src/operator-settings/mail/smtp-host-guard';
import {
  FakePlatformSmsSender,
  FakeSmsSender,
} from '../../../src/operator-settings/sms/fake-sms-sender';
import { SMS_SENDER } from '../../../src/operator-settings/sms/sms-sender.port';
import { SmsVault } from '../../../src/operator-settings/sms/sms-vault';
import { SmtpVault } from '../../../src/operator-settings/smtp-vault';
import { assertProcessIsSafe } from '../../../src/processes/bootstrap';
import { NotifierProcessModule } from '../../../src/processes/notifier.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import { FakeWhatsAppNotificationSender } from '../../../src/whatsapp/whatsapp-notification-sender';
import { connect, NOTIFIER_URL, withOwner } from '../../support/db';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(120_000);

const SMTP_PASSWORD = 'Mot-de-passe-SMTP-Tres-Unique-5151';
const SMS_SECRET = 'Cle-SMS-Tres-Unique-6262';
const PROVIDER_TEXT = 'TEXTE-DU-FOURNISSEUR-A-NE-JAMAIS-JOURNALISER';
const EMAIL = 'responsable@exemple.sn';
const PHONE = '+221771234599';
const PUBLIC_RESOLVER: HostResolver = () => Promise.resolve([{ address: '93.184.216.34' }]);

interface DeliveryRow {
  id: string;
  channel: string;
  status: string;
  attempts: number;
  failure_code: string | null;
  claimed_until: Date | null;
}

describe('processus notifier (COM-08)', () => {
  let w: MediaWorld;
  let pool: Pool;
  const config = loadConfig();
  const smtpVault = new SmtpVault(config);
  const smsVault = new SmsVault(config);
  let counter = 0;

  beforeAll(async () => {
    w = await createMediaWorld();
    pool = new Pool({ connectionString: NOTIFIER_URL, max: 4 });
    process.env.NOTIFIER_BACKOFFICE_URL = 'https://bo.exemple.sn';
  });
  afterAll(async () => {
    delete process.env.NOTIFIER_BACKOFFICE_URL;
    await pool.end();
  });

  beforeEach(async () => {
    await withOwner(async (db) => {
      await db.query('DELETE FROM notification_delivery');
      await db.query('DELETE FROM staff_notification');
      await db.query('DELETE FROM operator_email_settings WHERE operator_id = $1', [w.ops.a]);
      await db.query('DELETE FROM operator_sms_account WHERE operator_id = $1', [w.ops.a]);
      await db.query(
        'UPDATE app_user SET email = $2, phone = $3, status = $4, disabled_at = NULL WHERE id = $1',
        [w.operatorAdminA.userId, EMAIL, PHONE, 'ACTIVE'],
      );
    });
  });

  async function seedEmailAccount(
    over: { sealedFor?: string; lastTestOk?: boolean; host?: string } = {},
  ): Promise<void> {
    const sealed = smtpVault.sealSmtpPassword(over.sealedFor ?? w.ops.a, SMTP_PASSWORD);
    await withOwner((db) =>
      db.query(
        `INSERT INTO operator_email_settings (operator_id, from_address, display_name, smtp_host, smtp_port,
           smtp_username, password_sealed, password_set_at, last_test_at, last_test_ok)
         VALUES ($1, 'envoi@exemple.sn', 'Festival', $2, 587, 'utilisateur', $3, now(), now(), $4)`,
        [w.ops.a, over.host ?? 'smtp.exemple.sn', sealed, over.lastTestOk ?? true],
      ),
    );
  }

  async function seedSmsAccount(
    over: { active?: boolean; secretSealed?: string } = {},
  ): Promise<void> {
    const sealed = over.secretSealed ?? smsVault.sealSmsSecret(w.ops.a, SMS_SECRET);
    const active = over.active ?? true;
    await withOwner((db) =>
      db.query(
        `INSERT INTO operator_sms_account (operator_id, provider, sender_id, secret_sealed, secret_set_at, active,
           config_version, last_test_at, last_test_ok, last_test_config_version)
         VALUES ($1, 'FAKE_A', 'CASHLESS', $2, now(), $3, 1, now(), true, 1)`,
        [w.ops.a, sealed, active],
      ),
    );
  }

  /** Une notification et ses deux livraisons (e-mail et SMS), à l'échéance. Rend les identifiants par canal. */
  async function seedNotification(
    over: { user?: string; eventName?: string; whatsapp?: boolean } = {},
  ): Promise<{ EMAIL: string; SMS: string; WHATSAPP: string }> {
    counter += 1;
    return withOwner(async (db) => {
      if (over.eventName)
        await db.query('UPDATE event SET name = $2 WHERE id = $1', [w.ids.eventA, over.eventName]);
      const {
        rows: [n],
      } = await db.query<{ id: string }>(
        `INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no)
         VALUES ($1, $2, 'CLOSING_REMINDER', $3, 'CLOSING', $4) RETURNING id`,
        [w.ops.a, over.user ?? w.operatorAdminA.userId, w.ids.eventA, counter],
      );
      const ids = { EMAIL: '', SMS: '', WHATSAPP: '' };
      const channels = over.whatsapp
        ? (['EMAIL', 'SMS', 'WHATSAPP'] as const)
        : (['EMAIL', 'SMS'] as const);
      for (const channel of channels) {
        const {
          rows: [d],
        } = await db.query<{ id: string }>(
          `INSERT INTO notification_delivery (operator_id, notification_id, channel, next_attempt_at)
           VALUES ($1, $2, $3, now() - interval '1 second') RETURNING id`,
          [w.ops.a, n!.id, channel],
        );
        ids[channel] = d!.id;
      }
      return ids;
    });
  }

  const delivery = async (id: string): Promise<DeliveryRow> =>
    (
      await ownerRows<DeliveryRow>(
        `SELECT id, channel, status, attempts, failure_code, claimed_until FROM notification_delivery WHERE id = $1`,
        [id],
      )
    )[0]!;
  const makeDue = (id: string) =>
    withOwner((db) =>
      db.query(
        `UPDATE notification_delivery SET next_attempt_at = now() - interval '1 second', claimed_until = NULL WHERE id = $1`,
        [id],
      ),
    );

  function makeWorker(
    over: {
      mail?: FakeMailSender;
      sms?: FakeSmsSender;
      platformSms?: FakePlatformSmsSender;
      whatsapp?: FakeWhatsAppNotificationSender;
      resolver?: HostResolver;
    } = {},
  ) {
    const mail = over.mail ?? new FakeMailSender();
    const sms = over.sms ?? new FakeSmsSender();
    const whatsapp = over.whatsapp ?? new FakeWhatsAppNotificationSender();
    const platformSms = over.platformSms ?? new FakePlatformSmsSender();
    const worker = new NotificationDispatchWorker(
      { get: () => new WorkerRegistry() } as unknown as ModuleRef,
      new DeliveriesRepository(pool),
      smtpVault,
      smsVault,
      mail,
      sms,
      platformSms,
      whatsapp,
      over.resolver ?? PUBLIC_RESOLVER,
      config,
    );
    return { worker, mail, sms, platformSms, whatsapp };
  }

  it('envoie l’e-mail et le SMS : textes fr, nom de l’événement, SMS ≤ 160, aucune donnée de festivalier', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    const ids = await seedNotification({ eventName: 'Festival du Lac' });
    const { worker, mail, sms } = makeWorker();
    expect(await worker.runOnce()).toBe(2);
    expect(await delivery(ids.EMAIL)).toMatchObject({
      status: 'SENT',
      attempts: 1,
      failure_code: null,
    });
    expect(await delivery(ids.SMS)).toMatchObject({
      status: 'SENT',
      attempts: 1,
      failure_code: null,
    });
    expect(mail.messages).toHaveLength(1);
    const message = mail.messages[0]!;
    expect(message).toMatchObject({
      to: EMAIL,
      from: 'envoi@exemple.sn',
      host: 'smtp.exemple.sn',
      ip: '93.184.216.34',
      port: 587,
    });
    expect(message.subject).toContain('Festival du Lac');
    expect(message.text).toContain('la clôture');
    expect(message.text).toContain('https://bo.exemple.sn/fr/notifications');
    expect(JSON.stringify(message)).not.toContain(SMTP_PASSWORD);
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]).toMatchObject({ provider: 'FAKE_A', senderId: 'CASHLESS', to: PHONE });
    expect([...sms.sent[0]!.text].length).toBeLessThanOrEqual(160);
    expect(sms.sent[0]!.text).toContain('Festival du Lac');
    expect(JSON.stringify(sms.sent)).not.toContain(SMS_SECRET);
    // Rien d'autre à prendre : le registre cesse de repasser.
    expect(await worker.runOnce()).toBe(0);
  });

  it('un canal en échec n’empêche pas l’autre (e-mail en échec, puis SMS en échec)', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    const first = await seedNotification();
    const mailDown = new FakeMailSender();
    mailDown.failWith = 'CONNECTION_FAILED';
    await makeWorker({ mail: mailDown }).worker.runOnce();
    expect(await delivery(first.EMAIL)).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      failure_code: 'SMTP_ERROR',
    });
    expect(await delivery(first.SMS)).toMatchObject({ status: 'SENT' });

    await withOwner((db) => db.query('DELETE FROM notification_delivery'));
    const second = await seedNotification();
    const smsDown = new FakeSmsSender();
    smsDown.failWith = 'TIMEOUT';
    const run = makeWorker({ sms: smsDown });
    await run.worker.runOnce();
    expect(await delivery(second.SMS)).toMatchObject({
      status: 'PENDING',
      attempts: 1,
      failure_code: 'TIMEOUT',
    });
    expect(await delivery(second.EMAIL)).toMatchObject({ status: 'SENT' });
  });

  // SPEC §3.2, ADR-288, ADR-434 : sans compte du prestataire actif, le SMS part par la plateforme
  // (avant : SKIPPED NOT_CONFIGURED). L'e-mail, qui n'a pas de compte de la plateforme, reste SKIPPED.
  it('sans compte actif : e-mail SKIPPED ; SMS par le compte de la plateforme, jamais par le compte inactif', async () => {
    await seedEmailAccount({ lastTestOk: false });
    await seedSmsAccount({ active: false });
    const ids = await seedNotification();
    const { worker, mail, sms, platformSms } = makeWorker();
    await worker.runOnce();
    expect(await delivery(ids.EMAIL)).toMatchObject({
      status: 'SKIPPED',
      failure_code: 'NOT_CONFIGURED',
    });
    expect(await delivery(ids.SMS)).toMatchObject({ status: 'SENT', failure_code: null });
    expect(mail.messages).toHaveLength(0);
    expect(sms.sent).toHaveLength(0);
    expect(platformSms.sent).toHaveLength(1);
  });

  it('une personne sans adresse ni téléphone, ou désactivée : SKIPPED NO_RECIPIENT', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    await withOwner((db) =>
      db.query(`UPDATE app_user SET email = NULL WHERE id = $1`, [w.operatorAdminA.userId]),
    );
    const noMail = await seedNotification();
    const { worker, mail, sms } = makeWorker();
    await worker.runOnce();
    expect(await delivery(noMail.EMAIL)).toMatchObject({
      status: 'SKIPPED',
      failure_code: 'NO_RECIPIENT',
    });
    expect(await delivery(noMail.SMS)).toMatchObject({ status: 'SENT' });
    const gone = w.cashierA.userId;
    await withOwner(async (db) => {
      await db.query('UPDATE app_user SET email = $2, phone = $3 WHERE id = $1', [
        gone,
        EMAIL,
        PHONE,
      ]);
      await db.query(`UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = $1`, [
        gone,
      ]);
    });
    const disabled = await seedNotification({ user: gone });
    await worker.runOnce();
    expect(await delivery(disabled.EMAIL)).toMatchObject({
      status: 'SKIPPED',
      failure_code: 'NO_RECIPIENT',
    });
    expect(await delivery(disabled.SMS)).toMatchObject({
      status: 'SKIPPED',
      failure_code: 'NO_RECIPIENT',
    });
    expect(mail.messages).toHaveLength(0);
    expect(sms.sent).toHaveLength(1);
  });

  it('reprise après bail expiré : sous bail rien n’est repris, bail expiré la livraison repart', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    const ids = await seedNotification();
    // Un premier notifier a pris la livraison puis a planté : bail de 2 minutes posé, 1 essai compté.
    const crashed = await pool.query('SELECT delivery_id FROM ops_claim_deliveries($1, $2)', [
      'plante',
      10,
    ]);
    expect(crashed.rowCount).toBe(2);
    const { worker, mail, sms } = makeWorker();
    expect(await worker.runOnce()).toBe(0);
    expect(mail.messages).toHaveLength(0);
    await withOwner((db) =>
      db.query(`UPDATE notification_delivery SET claimed_until = now() - interval '1 second'`),
    );
    expect(await worker.runOnce()).toBe(2);
    expect(await delivery(ids.EMAIL)).toMatchObject({ status: 'SENT', attempts: 2 });
    expect(await delivery(ids.SMS)).toMatchObject({ status: 'SENT', attempts: 2 });
    expect(mail.messages).toHaveLength(1);
    expect(sms.sent).toHaveLength(1);
  });

  it('5 tentatives au plus : la 5e échec est définitive, aucun 6e envoi', async () => {
    await seedEmailAccount();
    const ids = await seedNotification();
    const mail = new FakeMailSender();
    mail.failWith = 'AUTH_FAILED';
    const { worker } = makeWorker({ mail });
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await makeDue(ids.EMAIL);
      await worker.runOnce();
      expect(await delivery(ids.EMAIL)).toMatchObject({
        attempts: attempt,
        status: attempt < 5 ? 'PENDING' : 'FAILED',
        failure_code: 'SMTP_ERROR',
      });
    }
    expect(mail.messages).toHaveLength(5);
    await makeDue(ids.EMAIL);
    expect(await worker.runOnce()).toBe(0);
    expect(mail.messages).toHaveLength(5);
  });

  it('un bail expiré à la 5e prise passe en FAILED (TIMEOUT) au lieu de rester PENDING', async () => {
    await seedEmailAccount();
    const ids = await seedNotification();
    await withOwner((db) =>
      db.query(
        `UPDATE notification_delivery SET attempts = 5, claimed_until = now() - interval '1 second' WHERE id = $1`,
        [ids.EMAIL],
      ),
    );
    const { worker, mail } = makeWorker();
    await worker.runOnce();
    expect(await delivery(ids.EMAIL)).toMatchObject({
      status: 'FAILED',
      failure_code: 'TIMEOUT',
      attempts: 5,
    });
    expect(mail.messages).toHaveLength(0);
  });

  it('deux connexions : une livraison déjà prise (verrou de ligne) est sautée, jamais prise deux fois', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    for (let i = 0; i < 4; i += 1) await seedNotification();
    const a: Client = await connect(NOTIFIER_URL);
    const b: Client = await connect(NOTIFIER_URL);
    try {
      await a.query('BEGIN');
      const first = await a.query<{ delivery_id: string }>(
        'SELECT delivery_id FROM ops_claim_deliveries($1, $2)',
        ['a', 5],
      );
      expect(first.rowCount).toBe(5);
      // La connexion b travaille pendant que a tient ses verrous : elle ne voit pas les lignes de a.
      const second = await b.query<{ delivery_id: string }>(
        'SELECT delivery_id FROM ops_claim_deliveries($1, $2)',
        ['b', 100],
      );
      const idsA = new Set(first.rows.map((r) => r.delivery_id));
      expect(second.rowCount).toBe(3);
      expect(second.rows.some((r) => idsA.has(r.delivery_id))).toBe(false);
      await a.query('COMMIT');
      // Après validation, les 8 livraisons ont chacune été prises une seule fois.
      const counts = await ownerRows<{ attempts: number }>(
        'SELECT attempts FROM notification_delivery',
      );
      expect(counts).toHaveLength(8);
      expect(counts.every((c) => c.attempts === 1)).toBe(true);
    } finally {
      await a.query('ROLLBACK').catch(() => undefined);
      await a.end();
      await b.end();
    }
  });

  it('deux travailleurs en parallèle : chaque livraison part exactement une fois', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    for (let i = 0; i < 10; i += 1) await seedNotification();
    const one = makeWorker();
    const two = makeWorker();
    await Promise.all([one.worker.runOnce(), two.worker.runOnce()]);
    await Promise.all([one.worker.runOnce(), two.worker.runOnce()]);
    expect(one.mail.messages.length + two.mail.messages.length).toBe(10);
    expect(one.sms.sent.length + two.sms.sent.length).toBe(10);
    const rows = await ownerRows<{ status: string; attempts: number }>(
      'SELECT status, attempts FROM notification_delivery',
    );
    expect(rows.every((r) => r.status === 'SENT' && r.attempts === 1)).toBe(true);
  });

  it('le rôle du processus n’a aucun droit de table ni sur le compte SMS, ni sur les autres fonctions', async () => {
    for (const sql of [
      'SELECT * FROM notification_delivery',
      'SELECT secret_sealed FROM operator_sms_account',
      'SELECT password_sealed FROM operator_email_settings',
      'SELECT * FROM staff_notification',
      'SELECT * FROM app_user',
      'SELECT ops_issue_closing_reminders(now())',
    ])
      await expect(pool.query(sql)).rejects.toMatchObject({ code: '42501' });
  });

  it('garde anti-SSRF : un hôte qui résout vers une adresse interne n’ouvre rien et n’envoie rien', async () => {
    await seedEmailAccount();
    const ids = await seedNotification();
    const open = jest.spyOn(smtpVault, 'openSmtpPassword');
    const { worker, mail } = makeWorker({
      resolver: () => Promise.resolve([{ address: '127.0.0.1' }]),
    });
    await worker.runOnce();
    expect(await delivery(ids.EMAIL)).toMatchObject({
      status: 'PENDING',
      failure_code: 'REJECTED',
    });
    expect(open).not.toHaveBeenCalled();
    expect(mail.messages).toHaveLength(0);
    open.mockRestore();
  });

  it('secrets scellés : enveloppe d’un autre prestataire ou du coffre SMTP refusée, SECRET_UNAVAILABLE', async () => {
    await seedEmailAccount({ sealedFor: randomUUID() });
    // Enveloppe du coffre SMTP dans le compte SMS : l'AAD diffère, elle ne s'ouvre pas.
    await seedSmsAccount({ secretSealed: smtpVault.sealSmtpPassword(w.ops.a, SMS_SECRET) });
    const ids = await seedNotification();
    const { worker, mail, sms } = makeWorker();
    await worker.runOnce();
    expect(await delivery(ids.EMAIL)).toMatchObject({
      failure_code: 'SECRET_UNAVAILABLE',
      status: 'PENDING',
    });
    expect(await delivery(ids.SMS)).toMatchObject({
      failure_code: 'SECRET_UNAVAILABLE',
      status: 'PENDING',
    });
    expect(mail.messages).toHaveLength(0);
    expect(sms.sent).toHaveLength(0);
  });

  it('aucun texte de fournisseur, secret, adresse ni message n’est journalisé (envoi qui lève une erreur)', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    const ids = await seedNotification({ eventName: 'Festival Confidentiel' });
    const mail = new FakeMailSender();
    mail.sendMessage = () => Promise.reject(new Error(`${PROVIDER_TEXT} ${SMTP_PASSWORD}`));
    const sms = new FakeSmsSender();
    sms.send = () => Promise.reject(new Error(`${PROVIDER_TEXT} ${SMS_SECRET}`));
    const spies = (['log', 'error', 'warn', 'info', 'debug'] as const).map((method) =>
      jest.spyOn(console, method).mockImplementation(() => undefined),
    );
    try {
      await makeWorker({ mail, sms }).worker.runOnce();
      const output = spies
        .flatMap((spy) => spy.mock.calls.map((call) => JSON.stringify(call)))
        .join('\n');
      for (const forbidden of [
        PROVIDER_TEXT,
        SMTP_PASSWORD,
        SMS_SECRET,
        EMAIL,
        PHONE,
        'Festival Confidentiel',
      ])
        expect(output).not.toContain(forbidden);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    // Seul un code fermé est inscrit en base.
    expect(await delivery(ids.EMAIL)).toMatchObject({ failure_code: 'UNKNOWN', status: 'PENDING' });
    expect(await delivery(ids.SMS)).toMatchObject({ failure_code: 'UNKNOWN', status: 'PENDING' });
  });

  describe('canal WhatsApp (mission W)', () => {
    it('envoie le modèle avec les seules variables kind_label, event_name, step_label ; SENT', async () => {
      const ids = await seedNotification({ eventName: 'Festival du Lac', whatsapp: true });
      const { worker, whatsapp } = makeWorker();
      // E-mail sans compte : SKIPPED à la prise. SMS sans compte du prestataire : rendu, envoyé par la
      // plateforme (ADR-288, ADR-434). WhatsApp : rendu.
      expect(await worker.runOnce()).toBe(2);
      expect(await delivery(ids.WHATSAPP)).toMatchObject({
        status: 'SENT',
        attempts: 1,
        failure_code: null,
      });
      expect(whatsapp.received).toEqual([
        { to: PHONE, kindLabel: 'Rappel', eventName: 'Festival du Lac', stepLabel: 'la clôture' },
      ]);
    });

    it('WhatsApp non configuré : SKIPPED NOT_CONFIGURED ; sans numéro : SKIPPED NO_RECIPIENT', async () => {
      const ids = await seedNotification({ whatsapp: true });
      const off = new FakeWhatsAppNotificationSender();
      off.behavior = 'UNCONFIGURED';
      await makeWorker({ whatsapp: off }).worker.runOnce();
      expect(await delivery(ids.WHATSAPP)).toMatchObject({
        status: 'SKIPPED',
        failure_code: 'NOT_CONFIGURED',
      });
      expect(off.received).toHaveLength(0);
      await withOwner((db) =>
        db.query('UPDATE app_user SET phone = NULL WHERE id = $1', [w.operatorAdminA.userId]),
      );
      const ids2 = await seedNotification({ whatsapp: true });
      await makeWorker().worker.runOnce();
      expect(await delivery(ids2.WHATSAPP)).toMatchObject({
        status: 'SKIPPED',
        failure_code: 'NO_RECIPIENT',
      });
    });

    it('échec WhatsApp : WHATSAPP_ERROR, reprise plus tard, jamais plus de 5 essais ; les autres canaux partent', async () => {
      await seedEmailAccount();
      await seedSmsAccount();
      const ids = await seedNotification({ whatsapp: true });
      const bad = new FakeWhatsAppNotificationSender();
      bad.behavior = 'FAIL';
      const { worker, sms } = makeWorker({ whatsapp: bad });
      await worker.runOnce();
      expect(await delivery(ids.SMS)).toMatchObject({ status: 'SENT' });
      expect(sms.sent).toHaveLength(1);
      expect(await delivery(ids.WHATSAPP)).toMatchObject({
        status: 'PENDING',
        attempts: 1,
        failure_code: 'WHATSAPP_ERROR',
      });
      for (let i = 2; i <= 5; i += 1) {
        await makeDue(ids.WHATSAPP);
        await worker.runOnce();
      }
      expect(await delivery(ids.WHATSAPP)).toMatchObject({ status: 'FAILED', attempts: 5 });
      await makeDue(ids.WHATSAPP);
      await worker.runOnce();
      expect(bad.received).toHaveLength(5);
    });
  });

  it('le processus complet (NotifierProcessModule) démarre hors production et envoie sous le rôle notifier', async () => {
    await seedEmailAccount();
    await seedSmsAccount();
    const ids = await seedNotification();
    process.env.DATABASE_URL_NOTIFIER = NOTIFIER_URL;
    const mail = new FakeMailSender();
    const sms = new FakeSmsSender();
    const module = await Test.createTestingModule({ imports: [NotifierProcessModule] })
      .overrideProvider(MAIL_SENDER)
      .useValue(mail)
      .overrideProvider(SMS_SENDER)
      .useValue(sms)
      .compile();
    const app = module.createNestApplication();
    await app.init();
    try {
      expect(() => assertProcessIsSafe(app)).not.toThrow();
      const registry = app.get(WorkerRegistry, { strict: false });
      expect(registry.names()).toEqual([
        'notification-dispatch',
        'customer-message-dispatch',
        'customer-push-dispatch',
      ]);
      // Le résolveur système n'atteint pas `smtp.exemple.sn` : seul le SMS part ici, l'e-mail est un échec compté.
      await registry.runOnce();
      expect(await delivery(ids.SMS)).toMatchObject({ status: 'SENT' });
      expect((await delivery(ids.EMAIL)).attempts).toBe(1);
    } finally {
      await app.close();
      delete process.env.DATABASE_URL_NOTIFIER;
    }
  });
});
