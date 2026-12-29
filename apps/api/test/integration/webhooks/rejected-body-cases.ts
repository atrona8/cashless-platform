// Intégration : contenu des notifications refusées (mission AL, lot WP14 ; ADR-435, NFR-004). Cas
// joués DANS `rejections.spec.ts` : le compteur des refus est global, une suite à part le fausserait
// en passe parallèle. La réponse ne change pas, l'écriture ne s'accumule pas, aucun en-tête n'est gardé, l'effacement passe
// par le processus `maintenance`. Plafond et droits exacts : pgTAP `tests_al_rejected_body`.
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Pool } from 'pg';
import { TenantTx } from '../../../src/db/tenant-tx';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { WorkerRegistry } from '../../../src/processes/worker';
import {
  maskAuthenticators,
  REJECTED_BODY_MAX_IN_FLIGHT,
  REJECTED_BODY_QUEUE_MAX_BYTES,
  REJECTED_BODY_QUEUE_MAX_ENTRIES,
  RejectedBodies,
} from '../../../src/webhooks/rejected-body';
import { RejectedBodyPurgeWorker } from '../../../src/webhooks/rejected-body-purge.worker';
import { runOnceAfterResponse } from '../../../src/webhooks/webhooks.controller';
import { APP_URL, MAINT_URL } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { captureLogs, type WebhookWorld } from './webhook-fixtures';

const ZERO = '00000000-0000-0000-0000-000000000000';

interface Kept {
  reason: string;
  body: Buffer;
  body_size: number;
  psp_configuration_id: string | null;
  bucket: string;
}

/** Contenus gardés qui contiennent `marker` (les autres suites partagent la base). */
const kept = (marker: string) =>
  ownerRows<Kept>(
    `SELECT reason, body, body_size, psp_configuration_id, bucket FROM psp_rejected_body
      WHERE position(convert_to($1, 'UTF8') IN body) > 0 ORDER BY received_at`,
    [marker],
  );

export function describeRejectedBodies(world: () => WebhookWorld): void {
  describe('contenu gardé (ADR-435)', () => {
    let w: WebhookWorld;
    let bodies: RejectedBodies;
    const savedMaint = process.env.DATABASE_URL_MAINT;

    beforeAll(() => {
      w = world();
      bodies = w.p.sw.api.app.get(RejectedBodies, { strict: false });
    });
    afterAll(() => {
      if (savedMaint === undefined) delete process.env.DATABASE_URL_MAINT;
      else process.env.DATABASE_URL_MAINT = savedMaint;
    });
    afterEach(() => jest.restoreAllMocks());

    /** Résolu quand l'écriture qui suit la prochaine réponse est finie. */
    function written(): Promise<void> {
      const original = bodies.keep.bind(bodies);
      return new Promise((resolve) => {
        jest.spyOn(bodies, 'keep').mockImplementation(async (...args) => {
          await original(...args);
          resolve();
        });
      });
    }

    const shape = (res: { status: number; headers: Record<string, unknown>; body: object }) => {
      const { instance: _instance, ...body } = res.body as Record<string, unknown>;
      const { 'x-request-id': _id, date: _date, etag: _etag, ...headers } = res.headers;
      return { status: res.status, headers, body };
    };

    /** Remplace l'écriture du contenu seulement ; le reste passe par la vraie base. */
    function replaceWrite(write: () => Promise<never>): { calls: () => number } {
      const tx = w.p.sw.api.app.get(TenantTx, { strict: false });
      let calls = 0;
      jest.spyOn(tx, 'withoutTenant').mockImplementation(((fn: never) => {
        if (!String(fn).includes('keep_rejected_webhook_body'))
          return TenantTx.prototype.withoutTenant.call(tx, fn);
        calls += 1;
        return write();
      }) as never);
      return { calls: () => calls };
    }

    it('garde les octets reçus, sans en-tête, pour la configuration visée', async () => {
      const t = await w.p.topup();
      const marker = `marque-${randomUUID()}`;
      const body = JSON.stringify({ note: marker, texte: 'é\u0000<script>' });
      const done = written();
      const res = await w.raw(body, {
        'wave-signature': 't=1,v1=signature-canari',
        authorization: 'Bearer jeton-canari',
      });
      await done;
      expect(res.status).toBe(401);
      const [row] = await kept(marker);
      expect(row!.body.equals(Buffer.from(body))).toBe(true);
      expect(row).toMatchObject({
        body_size: Buffer.byteLength(body),
        psp_configuration_id: t.row.configurationId,
        bucket: t.row.configurationId,
      });
      const [dump] = await ownerRows<{ line: string }>(
        `SELECT to_jsonb(b)::text || convert_from(b.body, 'UTF8') AS line FROM psp_rejected_body b
          WHERE position(convert_to($1, 'UTF8') IN b.body) > 0`,
        [marker],
      );
      expect(dump!.line).not.toContain('canari');
    });

    it('configuration inconnue ou mal formée : le compte commun, sans identifiant reçu', async () => {
      const marker = `inconnu-${randomUUID()}`;
      for (const configId of [randomUUID(), 'pas-un-uuid']) {
        const done = written();
        expect((await w.raw(JSON.stringify({ marker }), {}, { configId })).status).toBe(404);
        await done;
        jest.restoreAllMocks();
      }
      const rows = await kept(marker);
      expect(rows).toHaveLength(2);
      for (const row of rows)
        expect(row).toMatchObject({ bucket: ZERO, psp_configuration_id: null });
    });

    it('au-delà de 64 Kio : coupé, et la réponse reste 413', async () => {
      await w.p.topup();
      const marker = `geant-${randomUUID()}`;
      const body = JSON.stringify({ marker, pad: 'x'.repeat(70 * 1024) });
      const done = written();
      const res = await w.raw(body, {});
      await done;
      expect(res.status).toBe(413);
      const [row] = await kept(marker);
      expect([row!.body.length, row!.body_size, row!.reason]).toEqual([
        65_536,
        body.length,
        'BODY_TOO_LARGE',
      ]);
    });

    it('empreinte de clé PayDunya dans le corps : masquée avant conservation', async () => {
      const marker = `paydunya-${randomUUID()}`;
      const hash = 'a1'.repeat(64);
      const done = written();
      await w.raw(`ref=${marker}&data%5Bhash%5D=${hash}&data%5Bstatus%5D=completed`, {
        'content-type': 'application/x-www-form-urlencoded',
      });
      await done;
      const [row] = await kept(marker);
      expect(row!.body.toString('latin1')).toBe(
        `ref=${marker}&data%5Bhash%5D=${'*'.repeat(128)}&data%5Bstatus%5D=completed`,
      );
    });

    it('masque : octets binaires intacts, suites plus courtes gardées, à cheval sur la coupe', () => {
      const binary = Buffer.from([0, 255, 128, 10, 13]);
      expect(maskAuthenticators(binary).equals(binary)).toBe(true);
      // Consigne du 28/12/2026 (précisions de l'ADR-435) : une empreinte incomplète se masque.
      expect(maskAuthenticators(Buffer.from('f'.repeat(63))).toString()).toBe('f'.repeat(63));
      expect(maskAuthenticators(Buffer.from('f'.repeat(127))).toString()).toBe('*'.repeat(127));
      const around = Buffer.concat([binary, Buffer.from('F'.repeat(130)), binary]);
      const expected = Buffer.concat([binary, Buffer.from('*'.repeat(130)), binary]);
      expect(maskAuthenticators(around).equals(expected)).toBe(true);
      // Le masque passe avant la coupe de la base : aucun début d'empreinte ne reste au bord.
      const edge = Buffer.from(`${'x'.repeat(65_500)}${'b'.repeat(128)}`);
      expect(maskAuthenticators(edge).subarray(0, 65_536).includes('b')).toBe(false);
    });

    const HASH = 'ab0F'.repeat(32);
    const percent = (text: string) =>
      [...text].map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join('');

    it.each([
      ['en %xx', percent(HASH)],
      ['en %XX doublement encodé', percent(HASH).replace(/%/g, '%25')],
      ['à demi en %xx', percent(HASH.slice(0, 64)) + HASH.slice(64)],
      ['coupée par un blanc', `${HASH.slice(0, 60)} ${HASH.slice(60)}`],
      ['coupée par un retour ligne', `${HASH.slice(0, 40)}\r\n${HASH.slice(40)}`],
      ['coupée par + et %0A', `${HASH.slice(0, 40)}+${HASH.slice(40, 80)}%0A${HASH.slice(80)}`],
      ['incomplète (127)', HASH.slice(1)],
    ])('masque : empreinte %s', (_name, value) => {
      const masked = maskAuthenticators(Buffer.from(`data[hash]=${value}&z=1`)).toString();
      expect(masked).toBe(`data[hash]=${'*'.repeat(value.length)}&z=1`);
    });

    it('masque : le texte ordinaire reste (temps et équivalence : test/unit/webhooks)', () => {
      const plain = `{"id":"${randomUUID()}","amount":5000,"note":"face à la cabane"}`;
      expect(maskAuthenticators(Buffer.from(plain)).toString()).toBe(plain);
    });

    it('connexion coupée avant la mise en attente : la tâche part quand même', async () => {
      const task = jest.fn();
      runOnceAfterResponse({ destroyed: true, once: jest.fn() } as never, task);
      await new Promise((resolve) => setImmediate(resolve));
      expect(task).toHaveBeenCalledTimes(1);
    });

    it('écriture en panne : même réponse, journal sans contenu', async () => {
      await w.p.topup();
      const marker = `panne-${randomUUID()}`;
      const body = JSON.stringify({ marker });
      const done = written();
      const reference = shape(await w.raw(body, {}));
      await done;
      jest.restoreAllMocks();
      const failing = replaceWrite(() => Promise.reject(new Error(`panne ${marker}`)));
      const logs = captureLogs();
      try {
        const after = written();
        const res = await w.raw(body, {});
        await after;
        expect(shape(res)).toEqual(reference);
      } finally {
        logs.restore();
      }
      expect(failing.calls()).toBe(1);
      expect(logs.text()).toContain('psp.webhook.body_not_kept');
      expect(logs.text()).not.toContain(marker);
      expect(await kept(marker)).toHaveLength(1);
    });

    it('écriture qui ne finit pas : la réponse est rendue sans l’attendre', async () => {
      await w.p.topup();
      let release = (): void => undefined;
      const hanging = replaceWrite(
        () => new Promise<never>((_resolve, reject) => (release = () => reject(new Error('fin')))),
      );
      const done = written();
      expect((await w.raw(JSON.stringify({ a: 1 }), {})).status).toBe(401);
      expect(hanging.calls()).toBeLessThanOrEqual(1);
      release();
      await done;
    });

    it('rien n’est écrit avant la fin de la réponse', async () => {
      const spy = jest.spyOn(bodies, 'keep').mockResolvedValue();
      const tasks: Array<() => void> = [];
      const { WebhookIntake } = await import('../../../src/webhooks/webhook-intake.service');
      const intake = w.p.sw.api.app.get(WebhookIntake, { strict: false });
      await expect(
        intake.receive({
          providerSegment: 'wave',
          configId: randomUUID(),
          rawBody: Buffer.from('{}'),
          headers: {},
          ip: undefined,
          afterResponse: (task) => tasks.push(task),
        }),
      ).rejects.toMatchObject({ status: 404 });
      expect(spy).not.toHaveBeenCalled();
      tasks.forEach((task) => task());
      expect(spy).toHaveBeenCalledTimes(1);
    });

    const dropped = async (): Promise<number> => {
      const [row] = await ownerRows<{ n: number }>(
        `SELECT coalesce(sum(count), 0)::int AS n FROM psp_webhook_rejection
          WHERE reason = 'BODY_DROPPED' AND (operator_id = $1 OR operator_id IS NULL)`,
        [w.p.op],
      );
      return row!.n;
    };

    /** Écritures retenues jusqu'à `open()`, puis réussies sans toucher la base. */
    function holdWrites(): { calls: () => number; accounts: string[]; open: () => void } {
      const tx = w.p.sw.api.app.get(TenantTx, { strict: false });
      const held: Array<() => void> = [];
      const accounts: string[] = [];
      let open = false;
      let calls = 0;
      jest.spyOn(tx, 'withoutTenant').mockImplementation(((fn: (client: never) => unknown) => {
        if (!String(fn).includes('keep_rejected_webhook_body'))
          return TenantTx.prototype.withoutTenant.call(tx, fn as never);
        calls += 1;
        void fn({
          query: (_sql: string, values: unknown[]) => {
            accounts.push(String(values[0]));
          },
        } as never);
        const done = { rows: [{ kept: true }] };
        if (open) return Promise.resolve(done);
        return new Promise((resolve) => held.push(() => resolve(done)));
      }) as never);
      return {
        calls: () => calls,
        accounts,
        open: () => {
          open = true;
          held.splice(0).forEach((release) => release());
        },
      };
    }

    it('rafale de 5 000 : 4 écritures à la fois, file bornée, chaque abandon compté', async () => {
      const t = await w.p.topup();
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      const writes = holdWrites();
      jest.spyOn(Date, 'now').mockReturnValue(1_900_000_000_000);
      const logs = captureLogs();
      const before = await dropped();
      try {
        const all = Array.from({ length: 5000 }, () =>
          fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x')),
        );
        expect(writes.calls()).toBe(REJECTED_BODY_MAX_IN_FLIGHT);
        // La rafale d'inconnus ne prend pas la part des comptes connus.
        const known = fresh.keep(
          'SIGNATURE_INVALID',
          t.row.configurationId,
          Buffer.from('k'),
          true,
        );
        writes.open();
        await Promise.all([...all, known]);
        await fresh.flush();
      } finally {
        logs.restore();
      }
      const queued = REJECTED_BODY_QUEUE_MAX_ENTRIES / 2;
      expect(writes.calls()).toBe(REJECTED_BODY_MAX_IN_FLIGHT + queued + 1);
      // Écrit dès qu'une place se libère, avant les inconnus en attente.
      expect(writes.accounts[REJECTED_BODY_MAX_IN_FLIGHT]).toBe(t.row.configurationId);
      expect((await dropped()) - before).toBe(5000 - REJECTED_BODY_MAX_IN_FLIGHT - queued);
      expect(logs.lines.filter((l) => l.includes('psp.webhook.body_dropped'))).toHaveLength(1);
    });

    it('file bornée en octets : la part des inconnus, puis le total', async () => {
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      const writes = holdWrites();
      const body = Buffer.alloc(100 * 1024, 'x');
      const perHalf = Math.floor(REJECTED_BODY_QUEUE_MAX_BYTES / 2 / body.length);
      const total = Math.floor(REJECTED_BODY_QUEUE_MAX_BYTES / body.length);
      const all: Promise<void>[] = [];
      for (let i = 0; i < 100; i += 1)
        all.push(fresh.keep('UNKNOWN_CONFIG', randomUUID(), body, false));
      for (let i = 0; i < 100; i += 1)
        all.push(fresh.keep('SIGNATURE_INVALID', randomUUID(), body, true));
      writes.open();
      await Promise.all(all);
      await fresh.flush();
      // 4 écritures parties aussitôt, puis la moitié en inconnus et le reste en connus.
      expect(writes.calls()).toBe(REJECTED_BODY_MAX_IN_FLIGHT + total);
      expect(writes.accounts.length - perHalf - REJECTED_BODY_MAX_IN_FLIGHT).toBe(total - perHalf);
    });

    it('file bornée en nombre, comptes connus compris', async () => {
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      const writes = holdWrites();
      const all = Array.from({ length: 5000 }, () =>
        fresh.keep('SIGNATURE_INVALID', randomUUID(), Buffer.from('k'), true),
      );
      writes.open();
      await Promise.all(all);
      await fresh.flush();
      expect(writes.calls()).toBe(REJECTED_BODY_MAX_IN_FLIGHT + REJECTED_BODY_QUEUE_MAX_ENTRIES);
    }, 30_000); // plus de 4 000 écritures simulées : environ 6 s sur un poste chargé

    it('écriture en panne : comptée, et le compte en échec est repris', async () => {
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      await fresh.flush();
      const before = await dropped();
      const tx = w.p.sw.api.app.get(TenantTx, { strict: false });
      jest.spyOn(tx, 'withoutTenant').mockRejectedValue(new Error('base absente'));
      await fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x'));
      await fresh.flush();
      jest.restoreAllMocks();
      expect(await dropped()).toBe(before);
      await fresh.flush();
      expect((await dropped()) - before).toBe(1);
    });

    it('arrêt : la file se vide dans le délai', async () => {
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      const writes = holdWrites();
      const before = await dropped();
      const all = Array.from({ length: 20 }, () =>
        fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x')),
      );
      setTimeout(() => writes.open(), 20);
      await fresh.drain(5000);
      await Promise.all(all);
      expect(writes.calls()).toBe(20);
      expect(await dropped()).toBe(before);
    });

    it('arrêt bloqué : délai borné, abandons comptés, puis plus rien n’entre', async () => {
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      const writes = holdWrites();
      const before = await dropped();
      const all = Array.from({ length: 20 }, () =>
        fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x')),
      );
      const started = Date.now();
      await fresh.drain(100);
      expect(Date.now() - started).toBeLessThan(2000);
      expect((await dropped()) - before).toBe(20);
      await fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x'));
      await fresh.flush();
      expect((await dropped()) - before).toBe(21);
      expect(writes.calls()).toBe(REJECTED_BODY_MAX_IN_FLIGHT);
      writes.open();
      await Promise.all(all);
    });

    it('arrêt de l’application : la file est vidée par le crochet de Nest', () => {
      expect(typeof bodies.beforeApplicationShutdown).toBe('function');
    });

    it('plafond atteint : le contenu non gardé est compté', async () => {
      const t = await w.p.topup();
      const config = t.row.configurationId;
      await ownerRows(
        `INSERT INTO psp_rejected_body_quota (bucket, day, kept)
         VALUES ($1, (now() AT TIME ZONE 'UTC')::date, 1000)
         ON CONFLICT (bucket, day) DO UPDATE SET kept = 1000`,
        [config],
      );
      // Les abandons des cas précédents sont écrits avant la mesure.
      await bodies.flush();
      const before = await dropped();
      await bodies.keep('SIGNATURE_INVALID', config, Buffer.from('x'), true);
      await bodies.flush();
      expect((await dropped()) - before).toBe(1);
      await ownerRows('DELETE FROM psp_rejected_body_quota WHERE bucket = $1', [config]);
    });

    it('keep() ne rejette jamais, même si le journal lève', async () => {
      replaceWrite(() => Promise.reject(new Error('panne')));
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {
        throw new Error('journal en panne');
      });
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {
        throw new Error('journal en panne');
      });
      const fresh = new RejectedBodies(w.p.sw.api.app.get(TenantTx, { strict: false }));
      await expect(
        fresh.keep('UNKNOWN_CONFIG', randomUUID(), Buffer.from('x')),
      ).resolves.toBeUndefined();
    });

    it('plafond sous concurrence : à 990, 40 écritures simultanées en ajoutent 10', async () => {
      const t = await w.p.topup();
      const config = t.row.configurationId;
      const marker = `plafond-${randomUUID()}`;
      await ownerRows(
        `INSERT INTO psp_rejected_body_quota (bucket, day, kept)
         VALUES ($1, (now() AT TIME ZONE 'UTC')::date, 990)
         ON CONFLICT (bucket, day) DO UPDATE SET kept = 990`,
        [config],
      );
      const pool = new Pool({ connectionString: APP_URL, max: 20 });
      try {
        const results = await Promise.all(
          Array.from({ length: 40 }, () =>
            pool.query<{ kept: boolean }>('SELECT keep_rejected_webhook_body($1, $2, $3) AS kept', [
              config,
              'SIGNATURE_INVALID',
              Buffer.from(marker),
            ]),
          ),
        );
        expect(results.filter((r) => r.rows[0]!.kept)).toHaveLength(10);
      } finally {
        await pool.end();
      }
      expect(await kept(marker)).toHaveLength(10);
    });

    it('processus maintenance : efface les échus, garde les autres', async () => {
      const marker = `purge-${randomUUID()}`;
      for (const age of ['31 days', '29 days'])
        await ownerRows(
          `INSERT INTO psp_rejected_body (bucket, reason, received_at, expires_at, body_size, body)
           VALUES ($1, 'UNKNOWN_CONFIG', now() - $2::interval,
                   now() - $2::interval + interval '30 days', 1, convert_to($3, 'UTF8'))`,
          [ZERO, age, `${marker} ${age}`],
        );
      process.env.DATABASE_URL_MAINT = MAINT_URL;
      const moduleRef = await Test.createTestingModule({
        imports: [MaintenanceProcessModule],
      }).compile();
      await moduleRef.init();
      try {
        const registry = moduleRef.get(WorkerRegistry, { strict: false });
        expect(registry.names()).toContain('rejected-body-purge');
        const worker = moduleRef.get(RejectedBodyPurgeWorker, { strict: false });
        const t0 = Date.now();
        expect(await worker.runOnce(t0)).toBeGreaterThanOrEqual(1);
        expect(worker.alarm()).toBe(0);
        expect(await worker.runOnce(t0 + 1000)).toBe(0);
      } finally {
        await moduleRef.close();
      }
      const left = await kept(marker);
      expect(left.map((r) => r.body.toString())).toEqual([`${marker} 29 days`]);
    });
  });
}
