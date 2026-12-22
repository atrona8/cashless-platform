// Effacement des photos de reçus (mission RS, WP07 ; NFR-004, OP-N325, ADR-416) : travailleur
// `receipt-purge` du processus `maintenance`, sous la vraie connexion `cashless_maint`. Les
// échéances sont posées dans le passé : la base borne la date à l'heure du serveur.
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import {
  receiptPurgeIntervalSeconds,
  ReceiptPurgeWorker,
} from '../../../src/receipts/receipt-purge.worker';
import { checkReceipt } from '../../../src/receipts/receipt-format';
import { ReceiptVault } from '../../../src/receipts/receipt-vault';
import { ReceiptsService } from '../../../src/receipts/receipts.service';
import { AuditService } from '../../../src/audit/audit.service';
import { receiptKeyringSettings } from '../../../src/config/config';
import { APP_URL, MAINT_URL, resetDatabase, withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { createReceiptWorld, type ReceiptWorld } from './receipt-fixtures';
import { tinyPng } from './receipt-png';

const BASE64 = tinyPng().toString('base64');

jest.setTimeout(60_000);

describe('effacement des photos de reçus', () => {
  const saved = process.env.DATABASE_URL_MAINT;
  let world: ReceiptWorld;
  let receipts: ReceiptsService;

  beforeAll(async () => {
    resetDatabase();
    process.env.DATABASE_URL_MAINT = MAINT_URL;
    world = await createReceiptWorld();
    expect(checkReceipt(BASE64).mediaType).toBe('image/png');
    receipts = new ReceiptsService(
      new ReceiptVault(receiptKeyringSettings({ NODE_ENV: 'test' })),
      new AuditService(),
    );
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.DATABASE_URL_MAINT;
    else process.env.DATABASE_URL_MAINT = saved;
  });

  async function start() {
    const moduleRef = await Test.createTestingModule({
      imports: [MaintenanceProcessModule],
    }).compile();
    await moduleRef.init();
    return { moduleRef, worker: moduleRef.get(ReceiptPurgeWorker, { strict: false }) };
  }

  /** Photo dont l'échéance est `due` (intervalle SQL avant maintenant) ou absente (`null`). */
  async function photo(due: string | null): Promise<string> {
    const { otherPaymentId } = await world.purchase({ receipts, base64: BASE64 });
    if (due !== null)
      await withOwner((db) =>
        db.query(
          `UPDATE receipt_photo SET purge_after = clock_timestamp() - $2::interval
            WHERE other_payment_id = $1`,
          [otherPaymentId, due],
        ),
      );
    return otherPaymentId;
  }

  const state = async (id: string) =>
    (
      await ownerRows<{ kept: boolean; purged: boolean }>(
        `SELECT ciphertext IS NOT NULL AS kept, purged_at IS NOT NULL AS purged
           FROM receipt_photo WHERE other_payment_id = $1`,
        [id],
      )
    )[0]!;
  const KEPT = { kept: true, purged: false };
  const PURGED = { kept: false, purged: true };

  it('enregistré au processus maintenance ; décrit sans rien écrire', async () => {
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

  it('efface les seules photos échues, sous cashless_maint ; second passage à 0', async () => {
    const due = await photo('1 second');
    const overdue = await photo('24 hours');
    const never = await photo(null);
    // Échéance future posée à l'écriture : intacte.
    const future = await photo('-1 day');
    const { moduleRef, worker } = await start();
    try {
      const t0 = Date.now();
      expect(await worker.runOnce(t0)).toBeGreaterThanOrEqual(2);
      expect(await state(due)).toEqual(PURGED);
      expect(await state(overdue)).toEqual(PURGED);
      expect(await state(never)).toEqual(KEPT);
      expect(await state(future)).toEqual(KEPT);
      expect(await worker.runOnce(t0 + worker.intervalSeconds * 1000 + 1)).toBe(0);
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
      expect(await worker.runOnce(t0 + worker.intervalSeconds * 1000 + 1)).toBe(1);
      expect(await state(late)).toEqual(PURGED);
    } finally {
      await moduleRef.close();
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
