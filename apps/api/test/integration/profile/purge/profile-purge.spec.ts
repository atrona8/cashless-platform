// Intégration (mission K, WP09) : purge des profils échus par le processus `maintenance` (FR-013,
// E8, T041). Le travailleur tourne sous `cashless_maint` ; la fonction anonymise les profils dont
// la dernière activité (profil, portefeuille, jeton de session) dépasse l'échéance du pays (395
// jours par défaut, `rules.retention_days`).
import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { Client } from 'pg';
import { MaintenanceProcessModule } from '../../../../src/processes/maintenance.module';
import {
  PROFILE_PURGE_BATCH,
  ProfilePurgeWorker,
  profilePurgeIntervalSeconds,
} from '../../../../src/profile/purge/profile-purge.worker';
import { WorkerRegistry } from '../../../../src/processes/worker';
import { MAINT_URL, withOwner } from '../../../support/db';
import { createCustomerWallet } from '../../../support/fake-customer';
import type { FakeIdp } from '../../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../../support/media-fixtures';
import { createProfileCustomer, createProfileStaff } from '../profile-fixtures';

jest.setTimeout(60_000);

const AGE_OLD = 400; // jours : au-delà de 395
const AGE_RECENT = 10;

describe('purge des profils échus (processus maintenance, rôle cashless_maint)', () => {
  const saved = process.env.DATABASE_URL_MAINT;
  let idp: FakeIdp;
  let opA = '';
  let opShort = ''; // pays dont le profil de législation fixe retention_days = 30
  let ledgerA = '';
  let world: MediaWorld;

  beforeAll(async () => {
    process.env.DATABASE_URL_MAINT = MAINT_URL;
    world = await createMediaWorld();
    idp = world.idp;
    opA = world.ops.a;
    ledgerA = world.ids.ledgerA;
    await withOwner(async (db) => {
      opShort = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, legal_name, country_code)
         VALUES ($1, 'OPERATOR', 'Prestataire court (test)', 'YQ')`,
        [opShort],
      );
      await db.query(
        `INSERT INTO jurisdiction_profile (country_code, version, valid_from,
          breakage_destination, rules)
         VALUES ('YQ', (1000000 + floor(random() * 1000000000))::int, '2026-01-01', 'ORGANIZER',
                 '{"retention_days":30}')`,
      );
    });
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.DATABASE_URL_MAINT;
    else process.env.DATABASE_URL_MAINT = saved;
  });

  const daysAgo = (days: number) => `clock_timestamp() - interval '${days} days'`;

  /** Festivalier avec profil renseigné, photo, dernière activité vieillie de `age` jours. */
  async function customerProfile(db: Client, operatorId: string, age: number) {
    const customer = await createProfileCustomer(db, operatorId);
    await db.query(
      `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city, district,
                                     last_activity_at)
       VALUES ($1, $2, '1990-05-17', 'FEMALE', 'Dakar', 'Plateau', ${daysAgo(age)})`,
      [customer.customerId, operatorId],
    );
    await db.query(
      `INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
       VALUES ('CUSTOMER', $1, $2, 'image/png', $3, 'test')`,
      [customer.customerId, operatorId, randomBytes(40)],
    );
    return customer;
  }

  async function staffProfile(db: Client, operatorId: string | null, age: number) {
    const person = await createProfileStaff(idp, db, operatorId);
    await db.query(
      `INSERT INTO staff_profile (user_id, operator_id, birth_date, sex, city, district,
                                  last_activity_at)
       VALUES ($1, $2, '1985-01-02', 'MALE', 'Thiès', 'Centre', ${daysAgo(age)})`,
      [person.userId, operatorId],
    );
    await db.query(
      `INSERT INTO profile_photo (owner_type, owner_id, operator_id, media_type, ciphertext, kid)
       VALUES ('APP_USER', $1, $2, 'image/jpeg', $3, 'test')`,
      [person.userId, operatorId, randomBytes(40)],
    );
    return person;
  }

  interface Row {
    birth_date: string | null;
    sex: string | null;
    city: string | null;
    district: string | null;
    anonymized_at: Date | null;
  }
  const customerRow = (id: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<Row>(
            `SELECT birth_date::text, sex, city, district, anonymized_at
               FROM customer_profile WHERE customer_id = $1`,
            [id],
          )
        ).rows[0]!,
    );
  const staffRow = (id: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<Row>(
            `SELECT birth_date::text, sex, city, district, anonymized_at
               FROM staff_profile WHERE user_id = $1`,
            [id],
          )
        ).rows[0]!,
    );
  const photos = (type: string, id: string) =>
    withOwner(
      async (db) =>
        (
          await db.query('SELECT 1 FROM profile_photo WHERE owner_type = $1 AND owner_id = $2', [
            type,
            id,
          ])
        ).rowCount ?? 0,
    );

  const wiped = (r: Row) => {
    expect(r.anonymized_at).not.toBeNull();
    expect([r.birth_date, r.sex, r.city, r.district]).toEqual([null, null, null, null]);
  };
  const intact = (r: Row) => {
    expect(r.anonymized_at).toBeNull();
    expect(r.city).not.toBeNull();
    expect(r.birth_date).not.toBeNull();
  };

  async function start() {
    const moduleRef = await Test.createTestingModule({
      imports: [MaintenanceProcessModule],
    }).compile();
    await moduleRef.init();
    return {
      moduleRef,
      worker: moduleRef.get(ProfilePurgeWorker),
      workers: moduleRef.get(WorkerRegistry, { strict: false }),
    };
  }

  it(
    'anonymise les profils échus (photo et défis supprimés), garde les profils ' + 'actifs',
    async () => {
      const seeded = await withOwner(async (db) => {
        const oldCustomer = await customerProfile(db, opA, AGE_OLD);
        const recentCustomer = await customerProfile(db, opA, AGE_RECENT);
        const walletActive = await customerProfile(db, opA, AGE_OLD);
        const wallet = await createCustomerWallet(db, {
          operatorId: opA,
          ledgerId: ledgerA,
          customerId: walletActive.customerId,
        });
        await db.query(
          `UPDATE wallet SET last_activity_at = ${daysAgo(AGE_RECENT)} WHERE id = $1`,
          [wallet.walletId],
        );
        const tokenActive = await customerProfile(db, opA, AGE_OLD);
        await db.query(
          `INSERT INTO customer_refresh_token (operator_id, customer_id, family_id, token_hash,
                                             created_at, expires_at)
         VALUES ($1, $2, $3, $4, ${daysAgo(AGE_RECENT)}, now() + interval '1 day')`,
          [opA, tokenActive.customerId, randomUUID(), randomBytes(32)],
        );
        const oldStaff = await staffProfile(db, opA, AGE_OLD);
        const recentStaff = await staffProfile(db, opA, AGE_RECENT);
        const oldPlatform = await staffProfile(db, null, AGE_OLD);
        await db.query(
          `INSERT INTO staff_phone_challenge (operator_id, user_id, phone, channel, code_hash,
                                            expires_at)
         VALUES ($1, $2, '+221770000001', 'SMS', $3, now() + interval '5 minutes')`,
          [opA, oldStaff.userId, randomBytes(32)],
        );
        return {
          oldCustomer,
          recentCustomer,
          walletActive,
          tokenActive,
          oldStaff,
          recentStaff,
          oldPlatform,
        };
      });
      const { moduleRef, workers } = await start();
      try {
        expect(await workers.drain()).toBeGreaterThanOrEqual(3);
        wiped(await customerRow(seeded.oldCustomer.customerId));
        expect(await photos('CUSTOMER', seeded.oldCustomer.customerId)).toBe(0);
        intact(await customerRow(seeded.recentCustomer.customerId));
        expect(await photos('CUSTOMER', seeded.recentCustomer.customerId)).toBe(1);
        intact(await customerRow(seeded.walletActive.customerId)); // portefeuille actif récemment
        intact(await customerRow(seeded.tokenActive.customerId)); // jeton de session récent
        wiped(await staffRow(seeded.oldStaff.userId));
        expect(await photos('APP_USER', seeded.oldStaff.userId)).toBe(0);
        const challenges = await withOwner(
          async (db) =>
            (
              await db.query('SELECT 1 FROM staff_phone_challenge WHERE user_id = $1', [
                seeded.oldStaff.userId,
              ])
            ).rowCount,
        );
        expect(challenges).toBe(0);
        intact(await staffRow(seeded.recentStaff.userId));
        // personne de la plateforme : purgée aussi
        wiped(await staffRow(seeded.oldPlatform.userId));
        // Le numéro du compte est laissé en place (OP-N328).
        const phone = await withOwner(
          async (db) =>
            (
              await db.query<{ phone: string }>(
                'SELECT phone FROM customer_identity WHERE customer_id = $1',
                [seeded.oldCustomer.customerId],
              )
            ).rows[0]!.phone,
        );
        expect(phone).toBe(seeded.oldCustomer.phone);
      } finally {
        await moduleRef.close();
      }
    },
  );

  it('retention_days = 30 du profil de législation du pays est appliqué', async () => {
    const ids = await withOwner(async (db) => ({
      old: await customerProfile(db, opShort, 40), // au-delà de 30, en deçà de 395
      recent: await customerProfile(db, opShort, 20),
      defaultOp: await customerProfile(db, opA, 40), // 395 par défaut : gardé
    }));
    const { moduleRef, worker } = await start();
    try {
      expect(await worker.runOnce()).toBeGreaterThanOrEqual(1);
      wiped(await customerRow(ids.old.customerId));
      intact(await customerRow(ids.recent.customerId));
      intact(await customerRow(ids.defaultOp.customerId));
    } finally {
      await moduleRef.close();
    }
  });

  it('défaut de 395 jours : inactif depuis 394 jours gardé, depuis 396 jours purgé', async () => {
    const ids = await withOwner(async (db) => ({
      kept: await customerProfile(db, opA, 394),
      purged: await customerProfile(db, opA, 396),
    }));
    const { moduleRef, worker } = await start();
    try {
      await worker.runOnce();
      intact(await customerRow(ids.kept.customerId));
      wiped(await customerRow(ids.purged.customerId));
    } finally {
      await moduleRef.close();
    }
  });

  it('PROFILE_PURGE_INTERVAL_SECONDS : 60 et 86 400 acceptés, 59 et 86 401 refusés', () => {
    expect(profilePurgeIntervalSeconds('60')).toBe(60);
    expect(profilePurgeIntervalSeconds('86400')).toBe(86_400);
    expect(profilePurgeIntervalSeconds(undefined)).toBe(3600);
    expect(() => profilePurgeIntervalSeconds('59')).toThrow(/PROFILE_PURGE_INTERVAL_SECONDS/);
    expect(() => profilePurgeIntervalSeconds('86401')).toThrow(/PROFILE_PURGE_INTERVAL_SECONDS/);
  });

  it(
    'intervalle respecté, puis nouveau passage après l’échéance ; un profil anonymisé n’est ' +
      'pas repris',
    async () => {
      const { moduleRef, worker } = await start();
      try {
        const t0 = 2_000_000_000_000;
        await worker.runOnce(t0);
        const late = await withOwner((db) => customerProfile(db, opA, AGE_OLD));
        expect(await worker.runOnce(t0 + 1000)).toBe(0); // avant l'échéance : rien
        intact(await customerRow(late.customerId));
        expect(await worker.runOnce(t0 + worker.intervalSeconds * 1000 + 1)).toBe(1);
        wiped(await customerRow(late.customerId));
        expect(await worker.runOnce(t0 + 2 * worker.intervalSeconds * 1000 + 2)).toBe(0);
      } finally {
        await moduleRef.close();
      }
    },
  );

  it(
    'un lot plein fait repasser : plus de PROFILE_PURGE_BATCH profils sont traités en un ' +
      'passage',
    async () => {
      const extra = 3;
      const total = await withOwner(async (db) => {
        await db.query('ALTER TABLE customer_profile DISABLE TRIGGER USER');
        try {
          await db.query(
            `INSERT INTO party (id, kind, operator_id, legal_name)
           SELECT gen_random_uuid(), 'CUSTOMER', $1, 'Festivalier lot'
             FROM generate_series(1, $2)`,
            [opA, PROFILE_PURGE_BATCH + extra],
          );
          await db.query(
            `INSERT INTO customer_identity (customer_id, operator_id, phone)
           SELECT p.id, $1, '+22177' || lpad((row_number() OVER ())::text, 7, '0')
             FROM party p WHERE p.legal_name = 'Festivalier lot' AND p.operator_id = $1`,
            [opA],
          );
          await db.query(
            `INSERT INTO customer_profile (customer_id, operator_id, birth_date, last_activity_at)
           SELECT i.customer_id, $1, '1990-01-01', ${daysAgo(AGE_OLD)}
             FROM customer_identity i JOIN party p ON p.id = i.customer_id
            WHERE p.legal_name = 'Festivalier lot' AND p.operator_id = $1`,
            [opA],
          );
        } finally {
          await db.query('ALTER TABLE customer_profile ENABLE TRIGGER USER');
        }
        return PROFILE_PURGE_BATCH + extra;
      });
      const { moduleRef, worker } = await start();
      try {
        expect(await worker.runOnce()).toBe(total);
      } finally {
        await moduleRef.close();
      }
    },
  );

  it('le rôle cashless_app ne peut pas appeler la purge (42501)', async () => {
    const { connect, APP_URL } = await import('../../../support/db');
    const app = await connect(APP_URL);
    try {
      await expect(app.query('SELECT purge_expired_profiles(1)')).rejects.toMatchObject({
        code: '42501',
      });
    } finally {
      await app.end();
    }
  });
});
