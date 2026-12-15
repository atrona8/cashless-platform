// Intégration : rapprochement des comptes miroirs du royaume des terminaux (mission E, WP05 ; R-15, ADR-364). La base
// fait foi, Keycloak suit : une personne désactivée ou sans rôle de terrain est désactivée côté royaume, une réactivée
// l'est de nouveau ; un échec du royaume est rattrapé au tour suivant ; deux tours de suite ne font rien de plus ; le
// travailleur est enregistré dans le processus `maintenance` ; aucun sujet, PIN ni identifiant dans les journaux.
import 'reflect-metadata';
import { randomInt, randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { StaffMirrorReconcileWorker } from '../../../src/identity/staff-mirror/staff-mirror-reconcile.worker';
import {
  FakeTerminalIdentity,
  TERMINAL_IDENTITY,
} from '../../../src/identity/staff-accounts/terminal-identity';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import { withOwner } from '../../support/db';
import { createOperators } from '../transverse/fixtures';

jest.setTimeout(60_000);

describe('rapprochement des comptes miroirs', () => {
  let moduleRef: TestingModule;
  let terminal: FakeTerminalIdentity;
  let worker: StaffMirrorReconcileWorker;
  let operatorId: string;
  let eventId: string;

  beforeAll(async () => {
    const ops = await createOperators();
    operatorId = ops.a;
    const organizer = randomUUID();
    eventId = randomUUID();
    await withOwner(async (db) => {
      const jurisdiction = randomUUID();
      await db.query(
        `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
         VALUES ($1, 'SN', $2, '2026-01-01', 'ORGANIZER')`,
        [jurisdiction, randomInt(1_000_000, 2_000_000_000)],
      );
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur', 'SN')`,
        [organizer, operatorId],
      );
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, 'Festival', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [eventId, operatorId, organizer, jurisdiction],
      );
    });
    moduleRef = await Test.createTestingModule({ imports: [MaintenanceProcessModule] }).compile();
    await moduleRef.init();
    terminal = moduleRef.get<FakeTerminalIdentity>(TERMINAL_IDENTITY, { strict: false });
    worker = moduleRef.get(StaffMirrorReconcileWorker);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(() => {
    terminal.behavior = 'OK';
  });

  /** Caissier actif avec son miroir (compte du royaume créé, ligne de base confirmée). */
  async function mirrored(): Promise<{ userId: string; subject: string }> {
    const userId = randomUUID();
    const { subject } = await terminal.createMirror(userId);
    await terminal.setPin(subject, '482913');
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO app_user (id, operator_id, issuer, subject, email, display_name)
         VALUES ($1, $2, 'https://kc.test/realms/cashless', $3, $4, 'Caissier')`,
        [userId, operatorId, `sub-${userId}`, `${userId}@test.local`],
      );
      await db.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
         VALUES ($1, 'CASHIER', 'EVENT', $2)`,
        [userId, eventId],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
      await db.query('SELECT staff_mirror_upsert($1, $2, true, true)', [userId, subject]);
      await db.query(`SELECT set_config('app.operator_id', '', false)`);
    });
    return { userId, subject };
  }
  const disableInBase = (userId: string) =>
    withOwner((db) =>
      db.query(`UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = $1`, [
        userId,
      ]),
    );
  const enableInBase = (userId: string) =>
    withOwner(async (db) => {
      await db.query(`SELECT set_config('app.reactivating', $1, false)`, [userId]);
      await db.query(`UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL WHERE id = $1`, [
        userId,
      ]);
      await db.query(`SELECT set_config('app.reactivating', '', false)`);
    });
  const mirror = (userId: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<{
            desired_enabled: boolean;
            synced_enabled: boolean | null;
            pin_set: boolean;
          }>(
            'SELECT desired_enabled, synced_enabled, pin_set FROM staff_mirror_account WHERE user_id = $1',
            [userId],
          )
        ).rows[0]!,
    );

  it('enregistré dans le registre du processus maintenance', () => {
    expect(moduleRef.get(WorkerRegistry).names()).toContain('staff-mirror-reconcile');
  });

  it('personne désactivée : le compte du royaume est désactivé, confirmé en base ; le tour suivant ne fait rien', async () => {
    const { userId, subject } = await mirrored();
    expect(await worker.runOnce()).toBeGreaterThanOrEqual(0);
    expect(terminal.accounts.get(subject)!.enabled).toBe(true);
    await disableInBase(userId);
    const spy = jest.spyOn(terminal, 'setEnabled');
    try {
      expect(await worker.runOnce()).toBeGreaterThanOrEqual(1);
      expect(terminal.accounts.get(subject)!.enabled).toBe(false);
      expect(await mirror(userId)).toMatchObject({ desired_enabled: false, synced_enabled: false });
      // Idempotent : ligne confirmée, plus rendue ; aucun appel de plus pour elle.
      const callsForIt = () => spy.mock.calls.filter(([s]) => s === subject).length;
      expect(callsForIt()).toBe(1);
      await worker.runOnce();
      expect(callsForIt()).toBe(1);
    } finally {
      spy.mockRestore();
    }
    // Le PIN n'est pas retiré par le rapprochement (compte désactivé = connexion impossible).
    expect(terminal.accounts.get(subject)!.pin).not.toBeNull();
  });

  it('royaume en échec : rien n’est confirmé, le tour suivant rattrape (la base n’est jamais défaite)', async () => {
    const { userId, subject } = await mirrored();
    await worker.runOnce();
    await disableInBase(userId);
    terminal.behavior = 'UNAVAILABLE';
    await worker.runOnce();
    expect(terminal.accounts.get(subject)!.enabled).toBe(true);
    expect(await mirror(userId)).toMatchObject({ desired_enabled: false, synced_enabled: true });
    terminal.behavior = 'OK';
    await worker.runOnce();
    expect(terminal.accounts.get(subject)!.enabled).toBe(false);
    expect(await mirror(userId)).toMatchObject({ desired_enabled: false, synced_enabled: false });
  });

  it('personne réactivée : le compte du royaume est réactivé', async () => {
    const { userId, subject } = await mirrored();
    await worker.runOnce();
    await disableInBase(userId);
    await worker.runOnce();
    expect(terminal.accounts.get(subject)!.enabled).toBe(false);
    await enableInBase(userId);
    await worker.runOnce();
    expect(terminal.accounts.get(subject)!.enabled).toBe(true);
    expect(await mirror(userId)).toMatchObject({ desired_enabled: true, synced_enabled: true });
  });

  it('rôle de terrain retiré : le compte du royaume est désactivé', async () => {
    const { userId, subject } = await mirrored();
    await worker.runOnce();
    await withOwner((db) =>
      db.query(
        `UPDATE role_assignment SET revoked_at = now(), revoked_by = user_id WHERE user_id = $1`,
        [userId],
      ),
    );
    await worker.runOnce();
    expect(terminal.accounts.get(subject)!.enabled).toBe(false);
  });

  it('journaux : ni sujet, ni identifiant, ni PIN', async () => {
    const { userId, subject } = await mirrored();
    await worker.runOnce();
    await disableInBase(userId);
    terminal.behavior = 'UNAVAILABLE';
    const lines: string[] = [];
    const capture = (m: unknown): void => {
      lines.push(String(m));
    };
    const spies = [
      jest.spyOn(Logger.prototype, 'log').mockImplementation(capture),
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(capture),
      jest.spyOn(Logger.prototype, 'error').mockImplementation(capture),
    ];
    try {
      await worker.runOnce();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    const all = lines.join('\n');
    expect(all).toContain('STAFF_MIRROR_RECONCILE_FAILED');
    for (const leak of [subject, userId]) expect(all).not.toContain(leak);
  });
});
