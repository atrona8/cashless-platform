// Rappels de clôture COM-08 (mission 14m, WP05 ; FR-006, FR-007, NFR-002 ; research R3) : cadence aux bornes à la
// seconde, escalade unique, arrêt à l'étape atteinte, destinataires, concurrence, FAILED des baux à 5 essais, et le
// travailleur du processus `maintenance` (horloge fausse). Les passages se font sous `cashless_maint` (seul droit).
// Mission RS (WP17) : aligné sur la SPEC §12.1 (ADR-414, ADR-411) : e-mail et cloche seulement ;
// CLOSING rappelé depuis
// l'entrée dans l'état (1 h, 6 h, puis 24 h) sans attendre les conditions de l'étape suivante.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { Client } from 'pg';
import { ClosingRemindersWorker } from '../../../src/notifications/closing-reminders.worker';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import { connect, MAINT_URL, withOwner } from '../../support/db';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(60_000);

const T0 = new Date('2031-03-01T20:00:00.000Z');
const at = (ms: number): Date => new Date(T0.getTime() + ms);
const SEC = 1000;
const HOUR = 3600 * SEC;

describe('rappels de clôture (COM-08)', () => {
  let w: MediaWorld;
  let maint: Client;
  let maint2: Client;

  beforeAll(async () => {
    w = await createMediaWorld();
    maint = await connect(MAINT_URL);
    maint2 = await connect(MAINT_URL);
  });
  afterAll(async () => {
    await maint.end();
    await maint2.end();
  });

  /** Événement du prestataire A, organisateur A, statut posé directement (déclencheurs coupés, comme purge.spec). */
  async function mkEvent(status: string, endsAt: Date | null, withLedger = false): Promise<string> {
    const id = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         SELECT $1, operator_id, organizer_id, $2, currency, timezone, jurisdiction_id, funds_holder
           FROM event WHERE id = $3`,
        [id, `Rappels ${id.slice(0, 8)}`, w.ids.eventA],
      );
      await db.query('SET session_replication_role = replica');
      await db.query('UPDATE event SET status = $2, ends_at = $3 WHERE id = $1', [
        id,
        status,
        endsAt,
      ]);
      await db.query('SET session_replication_role = DEFAULT');
      if (withLedger) {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
        await db.query('SELECT open_event_ledger($1)', [id]);
        await db.query(`SELECT set_config('app.operator_id', '', false)`);
      }
    });
    return id;
  }
  const setStatus = (id: string, status: string) =>
    withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query('UPDATE event SET status = $2 WHERE id = $1', [id, status]);
      await db.query('SET session_replication_role = DEFAULT');
    });
  /** Entrée dans l'état courant, telle que `set_event_status` la consigne. */
  const entered = (id: string, status: string, when: Date) =>
    withOwner((db) =>
      db.query(
        `INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id, changed_at)
         VALUES ($1, $2, 'LIVE', $3, $4, $5)`,
        [w.ops.a, id, status, w.operatorAdminA.userId, when],
      ),
    );
  const run = async (now: Date, db: Client = maint): Promise<number> =>
    Number(
      (await db.query<{ n: number }>('SELECT ops_issue_closing_reminders($1) AS n', [now])).rows[0]!
        .n,
    );
  const notifs = (event: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<{
            kind: string;
            expected_step: string;
            reminder_no: number;
            recipient_user_id: string;
            id: string;
          }>(
            `SELECT id, kind, expected_step, reminder_no, recipient_user_id FROM staff_notification
              WHERE event_id = $1 ORDER BY created_at, kind, reminder_no`,
            [event],
          )
        ).rows,
    );

  it('bornes à la seconde : 59 min 59 s rien, 1 h un rappel, puis rien avant +6 h, un rappel à +6 h', async () => {
    const ev = await mkEvent('LIVE', T0);
    expect(await run(at(HOUR - SEC))).toBeGreaterThanOrEqual(0);
    expect(await notifs(ev)).toHaveLength(0);
    await run(at(HOUR));
    let rows = await notifs(ev);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kind: 'CLOSING_REMINDER',
      expected_step: 'CLOSING',
      reminder_no: 1,
      recipient_user_id: w.organizerAdminA.userId,
    });
    // Même instant rejoué : idempotent.
    await run(at(HOUR));
    expect(await notifs(ev)).toHaveLength(1);
    // +6 h - 1 s : rien.
    await run(at(7 * HOUR - SEC));
    expect(await notifs(ev)).toHaveLength(1);
    await run(at(7 * HOUR));
    rows = await notifs(ev);
    expect(rows.map((r) => r.reminder_no)).toEqual([1, 2]);
    // Une livraison e-mail PENDING par notification créée (ADR-414) ; aucune donnée de festivalier.
    const deliveries = await withOwner(
      async (db) =>
        (
          await db.query<{ channel: string; status: string }>(
            `SELECT channel, status FROM notification_delivery WHERE notification_id = $1 ORDER BY channel`,
            [rows[0]!.id],
          )
        ).rows,
    );
    expect(deliveries).toEqual([{ channel: 'EMAIL', status: 'PENDING' }]);
  });

  it('escalade unique au 4e cran, les rappels à l’organisateur continuent', async () => {
    const ev = await mkEvent('LIVE', T0);
    for (const h of [1, 7, 13, 19, 25, 31]) await run(at(h * HOUR));
    const rows = await notifs(ev);
    expect(rows.filter((r) => r.kind === 'CLOSING_REMINDER').map((r) => r.reminder_no)).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
    const esc = rows.filter((r) => r.kind === 'CLOSING_ESCALATION');
    expect(esc).toHaveLength(1);
    expect(esc[0]).toMatchObject({ reminder_no: 4, recipient_user_id: w.operatorAdminA.userId });
  });

  it('arrêt à l’étape atteinte : le rappel est résolu, plus aucune notification pour cette étape', async () => {
    const ev = await mkEvent('LIVE', T0);
    await run(at(HOUR));
    await setStatus(ev, 'CLOSING');
    await run(at(7 * HOUR));
    const closing = (await notifs(ev)).filter((r) => r.expected_step === 'CLOSING');
    expect(closing).toHaveLength(1);
    const rem = await withOwner(
      async (db) =>
        (
          await db.query<{ resolved_reason: string | null }>(
            `SELECT resolved_reason FROM event_reminder WHERE event_id = $1 AND expected_step = 'CLOSING'`,
            [ev],
          )
        ).rows[0],
    );
    expect(rem?.resolved_reason).toBe('STEP_REACHED');
  });

  it('ends_at nul : aucun rappel de retard', async () => {
    const ev = await mkEvent('LIVE', null);
    await run(at(1000 * HOUR));
    expect(await notifs(ev)).toHaveLength(0);
  });

  it('CLOSING : depuis l’entrée, 1 h, 6 h puis 30 h, conditions non remplies ; escalade au 4e envoi', async () => {
    const ev = await mkEvent('CLOSING', null, true);
    await withOwner((db) =>
      db.query(
        `UPDATE ledger SET debit_authority = 'EDGE' WHERE scope_type = 'EVENT' AND scope_id = $1`,
        [ev],
      ),
    );
    await entered(ev, 'CLOSING', T0);
    await run(at(HOUR - SEC));
    expect(await notifs(ev)).toHaveLength(0);
    for (const h of [1, 6, 30]) await run(at(h * HOUR));
    expect((await notifs(ev)).map((r) => [r.kind, r.reminder_no])).toEqual([
      ['CLOSING_REMINDER', 1],
      ['CLOSING_REMINDER', 2],
      ['CLOSING_REMINDER', 3],
    ]);
    await run(at(54 * HOUR - SEC));
    expect(await notifs(ev)).toHaveLength(3);
    await run(at(54 * HOUR));
    const escalated = (await notifs(ev)).filter((r) => r.kind === 'CLOSING_ESCALATION');
    expect(escalated.map((r) => [r.expected_step, r.reminder_no, r.recipient_user_id])).toEqual([
      ['RECONCILING', 4, w.operatorAdminA.userId],
    ]);
  });

  it('destinataires : personne désactivée ou rôle retiré n’en reçoit pas', async () => {
    const ev = await mkEvent('LIVE', T0);
    const org = w.ids.organizerA;
    const [disabled, revoked] = await withOwner(async (db) => {
      const d = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        status: 'DISABLED',
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: org }],
      });
      const r = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: org }],
      });
      await db.query(
        'UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2 WHERE user_id = $1',
        [r.userId, w.operatorAdminA.userId],
      );
      return [d, r];
    });
    await run(at(HOUR));
    const ids = (await notifs(ev)).map((r) => r.recipient_user_id);
    expect(ids).toEqual([w.organizerAdminA.userId]);
    expect(ids).not.toContain(disabled.userId);
    expect(ids).not.toContain(revoked.userId);
  });

  it('deux passages concurrents : une notification par (étape, numéro, personne)', async () => {
    const ev = await mkEvent('LIVE', T0);
    await Promise.all([run(at(HOUR), maint), run(at(HOUR), maint2)]);
    await Promise.all([run(at(7 * HOUR), maint), run(at(7 * HOUR), maint2)]);
    const rows = await notifs(ev);
    expect(rows.map((r) => r.reminder_no)).toEqual([1, 2]);
    const keys = new Set(
      rows.map((r) => `${r.expected_step}/${r.reminder_no}/${r.recipient_user_id}`),
    );
    expect(keys.size).toBe(rows.length);
  });

  it('bail expiré à la 5e tentative : la livraison passe en FAILED (TIMEOUT) ; bail en cours : inchangée', async () => {
    const ev = await mkEvent('LIVE', T0);
    await run(at(HOUR));
    const [n] = await notifs(ev);
    const ids = await withOwner(async (db) => {
      // Les rappels ne créent plus de SMS (ADR-414) : seconde livraison posée ici.
      await db.query(
        `INSERT INTO notification_delivery (operator_id, notification_id, channel) VALUES ($1, $2, 'SMS')`,
        [w.ops.a, n!.id],
      );
      const { rows } = await db.query<{ id: string; channel: string }>(
        'SELECT id, channel FROM notification_delivery WHERE notification_id = $1 ORDER BY channel',
        [n!.id],
      );
      await db.query(
        `UPDATE notification_delivery SET attempts = 5, claimed_until = now() - interval '1 minute',
                claimed_by = 'w' WHERE id = $1`,
        [rows[0]!.id],
      );
      await db.query(
        `UPDATE notification_delivery SET attempts = 5, claimed_until = now() + interval '1 hour',
                claimed_by = 'w' WHERE id = $1`,
        [rows[1]!.id],
      );
      return rows.map((r) => r.id);
    });
    await withOwner((db) => db.query(`SELECT * FROM ops_claim_deliveries('test-wp05', 1)`));
    const after = await withOwner(
      async (db) =>
        (
          await db.query<{ id: string; status: string; failure_code: string | null }>(
            'SELECT id, status, failure_code FROM notification_delivery WHERE id = ANY($1)',
            [ids],
          )
        ).rows,
    );
    expect(after.find((d) => d.id === ids[0])).toMatchObject({
      status: 'FAILED',
      failure_code: 'TIMEOUT',
    });
    expect(after.find((d) => d.id === ids[1])).toMatchObject({ status: 'PENDING' });
  });

  describe('travailleur closing-reminders du processus maintenance', () => {
    const saved = {
      maint: process.env.DATABASE_URL_MAINT,
      fake: process.env.REMINDER_CLOCK_FAKE_AT,
    };
    afterEach(() => {
      for (const [k, v] of [
        ['DATABASE_URL_MAINT', saved.maint],
        ['REMINDER_CLOCK_FAKE_AT', saved.fake],
      ] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    });

    async function start(fakeAt?: Date) {
      process.env.DATABASE_URL_MAINT = MAINT_URL;
      if (fakeAt) process.env.REMINDER_CLOCK_FAKE_AT = fakeAt.toISOString();
      else delete process.env.REMINDER_CLOCK_FAKE_AT;
      const moduleRef = await Test.createTestingModule({
        imports: [MaintenanceProcessModule],
      }).compile();
      await moduleRef.init();
      return moduleRef;
    }

    it('horloge fausse avancée : un rappel dû apparaît au premier passage (NFR-002, boucle de 5 s)', async () => {
      const ev = await mkEvent('LIVE', T0);
      const moduleRef = await start(at(HOUR));
      try {
        expect(moduleRef.get(WorkerRegistry).names()).toContain('closing-reminders');
        const worker = moduleRef.get(ClosingRemindersWorker);
        expect(await worker.runOnce()).toBeGreaterThanOrEqual(1);
        expect((await notifs(ev)).map((r) => r.reminder_no)).toEqual([1]);
      } finally {
        await moduleRef.close();
      }
    });

    it('horloge réelle : aucun instant passé, la base juge (événement terminé depuis longtemps)', async () => {
      const ev = await mkEvent('LIVE', new Date(Date.now() - 3 * HOUR));
      const moduleRef = await start();
      try {
        await moduleRef.get(ClosingRemindersWorker).runOnce();
        expect((await notifs(ev)).map((r) => r.reminder_no)).toEqual([1]);
      } finally {
        await moduleRef.close();
      }
    });
  });
});
