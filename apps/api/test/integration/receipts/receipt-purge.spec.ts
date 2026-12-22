// Effacement des photos de reçus (mission RS, WP07 ; NFR-004, OP-N325, ADR-416, ADR-417) :
// travailleur `receipt-purge` du processus `maintenance`, sous la vraie connexion `cashless_maint` :
// réserver, supprimer dans le stockage, confirmer. Les échéances sont posées dans le passé.
import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { Pool } from 'pg';
import { AuditService } from '../../../src/audit/audit.service';
import { receiptKeyringSettings } from '../../../src/config/config';
import { TenantTx } from '../../../src/db/tenant-tx';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import { LocalPhotoStore } from '../../../src/receipts/local-photo-store';
import { PhotoStoreError, type PhotoEraser } from '../../../src/receipts/photo-store';
import {
  receiptPurgeIntervalSeconds,
  ReceiptPurgeWorker,
} from '../../../src/receipts/receipt-purge.worker';
import { ReceiptVault } from '../../../src/receipts/receipt-vault';
import { ReceiptsService } from '../../../src/receipts/receipts.service';
import { PHOTO_ACCESS, PHOTO_ERASER } from '../../../src/security/port-tokens';
import { APP_URL, MAINT_URL, resetDatabase } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import {
  age,
  createReceiptWorld,
  expire,
  openTransactions,
  photoRow,
  type ReceiptWorld,
} from './receipt-fixtures';
import { tinyPng } from './receipt-png';

const BASE64 = tinyPng().toString('base64');

jest.setTimeout(60_000);

interface Photo {
  id: string;
  key: string;
}

describe('effacement des photos de reçus', () => {
  const saved = {
    maint: process.env.DATABASE_URL_MAINT,
    dir: process.env.PHOTO_STORE_DIR,
  };
  let world: ReceiptWorld;
  let receipts: ReceiptsService;
  let dir: string;
  let pool: Pool;

  beforeAll(async () => {
    resetDatabase();
    dir = await mkdtemp(join(tmpdir(), 'receipt-purge-'));
    process.env.DATABASE_URL_MAINT = MAINT_URL;
    process.env.PHOTO_STORE_DIR = dir;
    pool = new Pool({ connectionString: APP_URL });
    world = await createReceiptWorld();
    receipts = new ReceiptsService(
      new ReceiptVault(receiptKeyringSettings({ NODE_ENV: 'test' })),
      new AuditService(),
      new TenantTx(pool),
      new LocalPhotoStore(dir),
    );
  });
  afterAll(async () => {
    await pool.end();
    await rm(dir, { recursive: true, force: true });
    for (const [name, value] of [
      ['DATABASE_URL_MAINT', saved.maint],
      ['PHOTO_STORE_DIR', saved.dir],
    ] as const)
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  });

  async function start() {
    const moduleRef = await Test.createTestingModule({
      imports: [MaintenanceProcessModule],
    }).compile();
    await moduleRef.init();
    return {
      moduleRef,
      worker: moduleRef.get(ReceiptPurgeWorker, { strict: false }),
      eraser: moduleRef.get<PhotoEraser>(PHOTO_ERASER, { strict: false }),
    };
  }

  /** Photo dont l'échéance est `due` (intervalle avant maintenant) ou absente (`null`). */
  async function photo(due: string | null): Promise<Photo> {
    const { otherPaymentId } = await world.purchase({ receipts, base64: BASE64 });
    if (due !== null) await expire(otherPaymentId, due);
    return { id: otherPaymentId, key: (await photoRow(otherPaymentId)).object_key };
  }

  const state = async ({ id, key }: Photo) => {
    const [row] = await ownerRows<{ purged: boolean; deleted: boolean }>(
      `SELECT p.purged_at IS NOT NULL AS purged, u.deleted_at IS NOT NULL AS deleted
         FROM receipt_photo p JOIN receipt_upload u USING (object_key)
        WHERE p.other_payment_id = $1`,
      [id],
    );
    return { object: existsSync(join(dir, key)), ...row! };
  };
  const KEPT = { object: true, purged: false, deleted: false };
  const PURGED = { object: false, purged: true, deleted: true };
  const later = (worker: ReceiptPurgeWorker, t0: number) => t0 + worker.intervalSeconds * 1000 + 1;

  it('enregistré au processus maintenance ; décrit sans rien effacer', async () => {
    const due = await photo('1 day');
    const { moduleRef, worker } = await start();
    try {
      const registry = moduleRef.get(WorkerRegistry, { strict: false });
      expect(registry.names()).toContain('receipt-purge');
      expect(await worker.describe()).toEqual([expect.stringMatching(/^receipt-purge .*86400 s/)]);
      expect(await state(due)).toEqual(KEPT);
    } finally {
      await moduleRef.close();
    }
  });

  it('le processus maintenance ne sait que supprimer, sans clé de chiffrement', async () => {
    const { moduleRef, eraser } = await start();
    try {
      expect(Object.keys(eraser).sort()).toEqual(['delete', 'isFake']);
      expect(() => moduleRef.get(ReceiptVault, { strict: false })).toThrow();
      expect(() => moduleRef.get(PHOTO_ACCESS, { strict: false })).toThrow();
      expect(() => moduleRef.get(ReceiptsService, { strict: false })).toThrow();
    } finally {
      await moduleRef.close();
    }
  });

  it('efface objet et date des seules photos échues et des envois orphelins', async () => {
    const due = await photo('1 second');
    const overdue = await photo('24 hours');
    const never = await photo(null);
    const future = await photo('-1 day');
    const orphan = await receipts.prepare(
      world.w.ops.a,
      '00000000-0000-4000-8000-000000000001',
      BASE64,
    );
    await age([orphan.objectKey], 'created_at', '25 hours');
    const { moduleRef, worker } = await start();
    try {
      const t0 = Date.now();
      expect(await worker.runOnce(t0)).toBeGreaterThanOrEqual(3);
      expect(await state(due)).toEqual(PURGED);
      expect(await state(overdue)).toEqual(PURGED);
      expect(await state(never)).toEqual(KEPT);
      expect(await state(future)).toEqual(KEPT);
      expect(existsSync(join(dir, orphan.objectKey))).toBe(false);
      expect(await worker.runOnce(later(worker, t0))).toBe(0);
      expect(worker.alarm()).toBe(0);
    } finally {
      await moduleRef.close();
    }
  });

  it('intervalle respecté : pas de second passage avant lui, passage après (NFR-004)', async () => {
    const { moduleRef, worker } = await start();
    try {
      const t0 = Date.now();
      await worker.runOnce(t0);
      const late = await photo('24 hours');
      expect(await worker.runOnce(t0 + 1000)).toBe(0);
      expect(await state(late)).toEqual(KEPT);
      expect(await worker.runOnce(later(worker, t0))).toBe(1);
      expect(await state(late)).toEqual(PURGED);
    } finally {
      await moduleRef.close();
    }
  });

  it('une clé en échec n’arrête pas les autres et revient après sa réservation', async () => {
    const first = await photo('3 days');
    const stuck = await photo('2 days');
    const last = await photo('1 day');
    const { moduleRef, worker, eraser } = await start();
    const real = eraser.delete.bind(eraser);
    const spy = jest.spyOn(eraser, 'delete').mockImplementation(async (key) => {
      expect(await openTransactions('cashless_maint')).toBe(0);
      if (key === stuck.key) throw new PhotoStoreError('delete', 'Timeout');
      await real(key);
    });
    try {
      const t0 = Date.now();
      expect(await worker.runOnce(t0)).toBe(2);
      expect(await state(first)).toEqual(PURGED);
      expect(await state(last)).toEqual(PURGED);
      expect(await state(stuck)).toEqual(KEPT);
      expect(worker.alarm()).toBe(4);
      spy.mockRestore();
      // Nouvel essai bien avant l'intervalle d'un jour, une fois la réservation (15 min) passée.
      expect(await worker.runOnce(t0 + 60_000)).toBe(0);
      await age([stuck.key], 'claimed_at', '16 minutes');
      expect(await worker.runOnce(t0 + 1_000_000)).toBe(1);
      expect(await state(stuck)).toEqual(PURGED);
      expect(worker.alarm()).toBe(0);
    } finally {
      await moduleRef.close();
    }
  });

  /** Ne laisse rien à effacer des essais précédents, puis pose `count` envois orphelins. */
  async function orphans(count: number): Promise<void> {
    await ownerRows(
      `UPDATE receipt_upload u SET claimed_at = clock_timestamp(), deleted_at = clock_timestamp()
        WHERE u.deleted_at IS NULL
          AND (u.linked_at IS NULL OR EXISTS (SELECT 1 FROM receipt_photo p
                 WHERE p.object_key = u.object_key AND p.purge_after <= clock_timestamp()))`,
    );
    await ownerRows(
      `INSERT INTO receipt_upload (object_key, operator_id, created_at)
       SELECT 'receipts/' || gen_random_uuid(), $1, clock_timestamp() - interval '25 hours'
         FROM generate_series(1, $2::int)`,
      [world.w.ops.a, count],
    );
  }

  /** Le temps des réservations en base avance de `ago`. */
  const elapse = (ago: string) =>
    ownerRows(
      `UPDATE receipt_upload SET claimed_at = claimed_at - $1::interval
        WHERE deleted_at IS NULL AND claimed_at IS NOT NULL`,
      [ago],
    );

  /** Effaceur en temps simulé : chaque suppression dure 10 s, `Date.now` et la base avancent. */
  async function simulated(fails: (call: number) => boolean, seconds = 10) {
    const started = await start();
    const calls: string[] = [];
    const real = Date.now.bind(Date);
    let offset = 0;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => real() + offset);
    const spy = jest.spyOn(started.eraser, 'delete').mockImplementation(async (key) => {
      calls.push(key);
      offset += seconds * 1000;
      await elapse(`${seconds} seconds`);
      // Garde-fou de l'essai : un passage sans borne finit quand même.
      if (calls.length < 700 && fails(calls.length)) throw new PhotoStoreError('delete', 'Timeout');
    });
    const close = async () => {
      clock.mockRestore();
      spy.mockRestore();
      await started.moduleRef.close();
    };
    return { worker: started.worker, calls, close };
  }

  it('500 clés, stockage muet : arrêt après 5 échecs, alarme, reprise sans attendre un jour', async () => {
    await orphans(500);
    const { worker, calls, close } = await simulated(() => true);
    try {
      const t0 = Date.now();
      expect(await worker.runOnce(t0)).toBe(0);
      expect(calls).toHaveLength(5);
      expect(worker.alarm()).toBe(4);
      expect(await worker.runOnce(t0 + 60_000)).toBe(0);
      expect(calls).toHaveLength(5);
      await elapse('16 minutes');
      await worker.runOnce(t0 + 1_100_000);
      // Les clés jamais essayées passent devant.
      expect(calls).toHaveLength(10);
      expect(new Set(calls).size).toBe(10);
    } finally {
      await close();
    }
  });

  it('stockage lent : 5 minutes au plus par passage, reprise après les réservations', async () => {
    await orphans(50);
    const { worker, calls, close } = await simulated(() => false);
    try {
      const t0 = Date.now();
      expect(await worker.runOnce(t0)).toBe(30);
      expect(worker.alarm()).toBe(0);
      await elapse('16 minutes');
      // 16 minutes après le DÉBUT ne suffisent pas : l'attente part de la fin du passage.
      expect(await worker.runOnce(t0 + 1_000_000)).toBe(0);
      expect(await worker.runOnce(t0 + 1_300_000)).toBe(20);
      expect(calls).toHaveLength(50);
    } finally {
      await close();
    }
  });

  it('échecs isolés : les autres clés sont effacées, chacune tentée une fois par passage', async () => {
    await orphans(150);
    // Sans durée simulée, mais chaque appel fait expirer les réservations.
    const { moduleRef, worker, eraser } = await start();
    const calls: string[] = [];
    const spy = jest.spyOn(eraser, 'delete').mockImplementation(async (key) => {
      calls.push(key);
      await elapse('20 minutes');
      if (calls.length % 2 === 0 && calls.length < 700)
        throw new PhotoStoreError('delete', 'Timeout');
    });
    try {
      expect(await worker.runOnce()).toBe(75);
      expect(calls).toHaveLength(150);
      expect(new Set(calls).size).toBe(150);
      expect(worker.alarm()).toBe(4);
    } finally {
      spy.mockRestore();
      await moduleRef.close();
    }
  });

  it('suppression réussie mais non confirmée : rejouée sans perte ni oubli', async () => {
    const due = await photo('1 day');
    await ownerRows('SELECT claim_receipt_deletions(100)');
    await new LocalPhotoStore(dir).delete(due.key);
    await age([due.key], 'claimed_at', '16 minutes');
    const { moduleRef, worker } = await start();
    try {
      expect(await worker.runOnce()).toBe(1);
      expect(await state(due)).toEqual(PURGED);
    } finally {
      await moduleRef.close();
    }
  });

  it('deux effaceurs : chaque clé est supprimée une fois', async () => {
    const photos = [await photo('1 day'), await photo('1 day'), await photo('1 day')];
    const a = await start();
    const b = await start();
    const deleted: string[] = [];
    for (const { eraser } of [a, b]) {
      const real = eraser.delete.bind(eraser);
      jest.spyOn(eraser, 'delete').mockImplementation(async (key) => {
        deleted.push(key);
        // Laisse à l'autre effaceur le temps de réserver pendant cette suppression.
        await new Promise((resolve) => setTimeout(resolve, 50));
        await real(key);
      });
    }
    try {
      const [n, m] = await Promise.all([a.worker.runOnce(), b.worker.runOnce()]);
      expect(n + m).toBe(3);
      expect([...deleted].sort()).toEqual(photos.map((p) => p.key).sort());
      for (const p of photos) expect(await state(p)).toEqual(PURGED);
    } finally {
      await a.moduleRef.close();
      await b.moduleRef.close();
    }
  });

  it('sous cashless_app : échec 42501, rien n’est effacé, jamais 0 en silence', async () => {
    const due = await photo('1 day');
    process.env.DATABASE_URL_MAINT = APP_URL;
    try {
      const { moduleRef, worker } = await start();
      try {
        await expect(worker.runOnce()).rejects.toMatchObject({ code: '42501' });
        // Après un échec, le passage suivant réessaie sans attendre l'intervalle.
        await expect(worker.runOnce()).rejects.toMatchObject({ code: '42501' });
        expect(await state(due)).toEqual(KEPT);
      } finally {
        await moduleRef.close();
      }
    } finally {
      process.env.DATABASE_URL_MAINT = MAINT_URL;
    }
  });

  it('RECEIPT_PURGE_INTERVAL_SECONDS : 60 à 86 400, 86 400 par défaut', () => {
    expect(receiptPurgeIntervalSeconds(undefined)).toBe(86_400);
    expect(receiptPurgeIntervalSeconds('')).toBe(86_400);
    expect(receiptPurgeIntervalSeconds('60')).toBe(60);
    for (const raw of ['59', '86401', '0', '-1', '1.5', 'x'])
      expect(() => receiptPurgeIntervalSeconds(raw)).toThrow(/RECEIPT_PURGE_INTERVAL_SECONDS/);
  });

  it('intervalle invalide : le processus maintenance ne démarre pas', async () => {
    process.env.RECEIPT_PURGE_INTERVAL_SECONDS = '5';
    try {
      await expect(start()).rejects.toThrow(/RECEIPT_PURGE_INTERVAL_SECONDS/);
    } finally {
      delete process.env.RECEIPT_PURGE_INTERVAL_SECONDS;
    }
  });
});
