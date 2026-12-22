// Travailleur `enrollment-failures` du processus `maintenance` (mission RS, WP17 ; FR-404,
// SPECIFICATION §4.2, §12.2) :
// un prestataire au-delà de son seuil (20 par défaut) est signalé une fois par heure, identifiant
// et compteurs seuls.
import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { EnrollmentAlertsWorker } from '../../../src/processes/controls/enrollment-alerts.worker';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { MAINT_URL, withOwner } from '../../support/db';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(60_000);

describe('alerte d’enrôlement du processus maintenance', () => {
  let w: MediaWorld;
  const saved = process.env.DATABASE_URL_MAINT;

  beforeAll(async () => {
    w = await createMediaWorld();
    process.env.DATABASE_URL_MAINT = MAINT_URL;
  });
  afterAll(async () => {
    await withOwner((db) =>
      db.query('DELETE FROM device_enrollment_attempt WHERE operator_id = $1', [w.ops.a]),
    );
    if (saved === undefined) delete process.env.DATABASE_URL_MAINT;
    else process.env.DATABASE_URL_MAINT = saved;
  });

  it('21 échecs dans l’heure : un écart pour ce prestataire, puis rien avant une heure', async () => {
    await withOwner((db) =>
      db.query(
        `INSERT INTO device_enrollment_attempt (operator_id, code_hash, address, result)
         SELECT $1, sha256(convert_to('alerte', 'UTF8')), '203.0.113.7', 'CODE_INVALID'
           FROM generate_series(1, 21)`,
        [w.ops.a],
      ),
    );
    const moduleRef = await Test.createTestingModule({
      imports: [MaintenanceProcessModule],
    }).compile();
    await moduleRef.init();
    try {
      const worker = moduleRef.get(EnrollmentAlertsWorker, { strict: false });
      const now = Date.now();
      expect(await worker.runOnce(now)).toBeGreaterThanOrEqual(1);
      expect(worker.alarm()).not.toBe(0);
      expect(await worker.runOnce(now + 3_599_000)).toBe(0);
      expect(await worker.runOnce(now + 3_600_000)).toBeGreaterThanOrEqual(1);
    } finally {
      await moduleRef.close();
    }
  });
});
