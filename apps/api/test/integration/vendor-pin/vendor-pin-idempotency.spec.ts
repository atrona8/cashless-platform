// Idempotence du processus `vendor-pin` (mission AU, lot WP04 ; FR-025, interfaces.md §2.2, ADR-378) :
// `activate` et `change` portent une clé d'idempotence signée ; le processus garde le RÉSULTAT (jamais
// le PIN) 10 min ; un rejeu rend le résultat sans compter d'essai ; le client de l'API rejoue une fois.
// Vrai processus, vrai rôle `cashless_pin` ; la coupure est simulée par un relais qui transmet l'appel
// puis coupe la réponse.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { AppConfig } from '../../../src/config/config';
import { VendorPinClient } from '../../../src/vendors/vendor-pin.client';
import { startVendorPinServer } from '../../support/app';
import {
  ACTIVATE_PATH,
  CHANGE_PATH,
  PIN,
  WRONG,
  auditCount,
  call,
  createPinWorld,
  vendorAudit,
  vendorRow,
  type PinWorld,
} from './vendor-pin-fixtures';

jest.setTimeout(120_000);

const NEW_PIN = '271828';

describe('Idempotence du processus vendor-pin (WP04)', () => {
  let world: PinWorld;
  beforeAll(async () => {
    world = await createPinWorld();
  });
  afterAll(async () => {
    await world?.close();
  });

  const setup = async () => {
    const t = await world.terminal();
    const v = await world.vendor();
    const body = {
      vendorId: v,
      deviceId: t.deviceId,
      operatorId: world.w.ops.a,
      oldPin: PIN,
      newPin: NEW_PIN,
    };
    return { t, v, body };
  };
  const actions = async (v: string, action: string) =>
    (await vendorAudit(v)).filter((a) => a.action === action).length;

  it('changement réussi puis rejeu : même résultat, un seul changement, aucun essai compté', async () => {
    const { v, body } = await setup();
    const key = randomUUID();
    const first = await call(world, body, { path: CHANGE_PATH, idempotencyKey: key });
    expect([first.status, first.body]).toEqual([200, { outcome: 'CHANGED' }]);
    // Sans clé gardée, l'ancien PIN n'est plus bon : le rejeu serait refusé et compterait un essai.
    const replay = await call(world, body, { path: CHANGE_PATH, idempotencyKey: key });
    expect([replay.status, replay.body]).toEqual([200, { outcome: 'CHANGED' }]);
    expect(await vendorRow(v)).toMatchObject({ failed_attempts: 0 });
    expect(await actions(v, 'VENDOR_PIN_CHANGED')).toBe(1);
    expect(await actions(v, 'VENDOR_PIN_FAILED')).toBe(0);
  });

  it('mauvais PIN puis rejeu : refus identique, un seul essai compté', async () => {
    const { v, body } = await setup();
    const wrong = { ...body, oldPin: WRONG };
    const key = randomUUID();
    const first = await call(world, wrong, { path: CHANGE_PATH, idempotencyKey: key });
    const replay = await call(world, wrong, { path: CHANGE_PATH, idempotencyKey: key });
    expect([first.status, first.body]).toEqual([403, { outcome: 'PIN_REFUSED' }]);
    expect([replay.status, replay.body]).toEqual([403, { outcome: 'PIN_REFUSED' }]);
    expect((await vendorRow(v)).failed_attempts).toBe(1);
    expect(await actions(v, 'VENDOR_PIN_FAILED')).toBe(1);
  });

  it('activation refusée puis rejeu : même refus rendu', async () => {
    const { t, v } = await setup();
    const body = {
      vendorId: v,
      deviceId: t.deviceId,
      operatorId: world.w.ops.a,
      codeId: randomUUID(),
      pin: NEW_PIN,
    };
    const key = randomUUID();
    const first = await call(world, body, { path: ACTIVATE_PATH, idempotencyKey: key });
    const replay = await call(world, body, { path: ACTIVATE_PATH, idempotencyKey: key });
    expect([first.status, first.body]).toEqual([403, { outcome: 'CODE_REFUSED' }]);
    expect([replay.status, replay.body]).toEqual([403, { outcome: 'CODE_REFUSED' }]);
  });

  // Le cache ne garde que le chemin et les identifiants (rien de dérivé du PIN) : « même clé, autre PIN »
  // est refusé par la SIGNATURE, qui couvre la clé et les octets du corps, avant le cache ; « même clé,
  // autre vendeur » est refusé par le cache.
  it('même clé, autre PIN ou autre vendeur : 401 comme une fausse signature, rien d’exécuté', async () => {
    const { v, body } = await setup();
    const key = randomUUID();
    expect((await call(world, body, { path: CHANGE_PATH, idempotencyKey: key })).status).toBe(200);
    // Autre PIN, signé pour ce corps et cette clé : le cache ne le distingue pas, il rend le gardé.
    const samePerimeter = await call(
      world,
      { ...body, newPin: '161803' },
      { path: CHANGE_PATH, idempotencyKey: key },
    );
    expect([samePerimeter.status, samePerimeter.body]).toEqual([200, { outcome: 'CHANGED' }]);
    // Autre PIN, mais signature d'un autre corps (le rejeu d'un appel altéré) : refusée par la signature.
    const altered = await call(
      world,
      { ...body, newPin: '161803' },
      { path: CHANGE_PATH, idempotencyKey: key, signedBody: JSON.stringify(body) },
    );
    // Autre vendeur sous la même clé : refusé par le cache.
    const otherVendor = await call(
      world,
      { ...body, vendorId: await world.vendor() },
      { path: CHANGE_PATH, idempotencyKey: key },
    );
    const forged = await call(world, body, { path: CHANGE_PATH, sig: 'a'.repeat(64) });
    expect([altered.status, otherVendor.status]).toEqual([401, 401]);
    expect(altered.body.code).toBe(forged.body.code);
    expect(otherVendor.body.code).toBe(forged.body.code);
    expect(altered.text + otherVendor.text).not.toMatch(new RegExp(`${PIN}|${NEW_PIN}|161803`));
    expect(await actions(v, 'VENDOR_PIN_CHANGED')).toBe(1);
  });

  it('clé absente ou mal formée : 400 avant tout travail ; clé hors signature : 401', async () => {
    const { v, body } = await setup();
    const before = await auditCount(world.w.ops.a);
    const key = randomUUID();
    const cases: Array<[string, Parameters<typeof call>[2], number]> = [
      ['absente', {}, 400],
      ['mal formée', { idempotencyKey: 'pas-un-uuid' }, 400],
      ['envoyée, non signée', { idempotencyKey: key, signedKey: null }, 401],
      ['signée, non envoyée', { signedKey: key }, 401],
      ['signée autre que l’envoyée', { idempotencyKey: key, signedKey: randomUUID() }, 401],
    ];
    for (const [name, options, status] of cases) {
      const res = await call(world, body, { path: CHANGE_PATH, ...options });
      expect([name, res.status]).toEqual([name, status]);
    }
    expect(await auditCount(world.w.ops.a)).toBe(before);
    expect((await vendorRow(v)).failed_attempts).toBe(0);
  });

  it('deux appels simultanés de même clé : une seule exécution, un seul essai', async () => {
    const { v, body } = await setup();
    const wrong = { ...body, oldPin: WRONG };
    const key = randomUUID();
    // Deux horodatages distincts : la garde refuse deux fois la même signature, pas la même clé.
    const ts = Date.now();
    const [a, b] = await Promise.all([
      call(world, wrong, { path: CHANGE_PATH, idempotencyKey: key, ts }),
      call(world, wrong, { path: CHANGE_PATH, idempotencyKey: key, ts: ts + 1 }),
    ]);
    expect([a.status, b.status]).toEqual([403, 403]);
    expect((await vendorRow(v)).failed_attempts).toBe(1);
    expect(await actions(v, 'VENDOR_PIN_FAILED')).toBe(1);
  });

  describe('client de l’API (coupure après l’enregistrement)', () => {
    let real: Awaited<ReturnType<typeof startVendorPinServer>>;
    let relay: http.Server;
    let relayUrl: string;
    /** Nombre d'appels reçus par le relais et mode : `cut` coupe la réponse après transmission. */
    const seen: string[] = [];
    let mode: 'cut-first' | 'cut-all' | 'silent' | 'pass' = 'pass';

    beforeAll(async () => {
      real = await startVendorPinServer();
      relay = http.createServer((req, res) => {
        seen.push(String(req.headers['idempotency-key']));
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          if (mode === 'silent') return; // jamais de réponse : le délai coupe l'appel
          const cut = mode === 'cut-all' || (mode === 'cut-first' && seen.length === 1);
          const up = http.request(
            new URL(req.url ?? '/', real.url),
            { method: 'POST', headers: req.headers },
            (back) => {
              if (cut) {
                // Transmis et enregistré, réponse perdue.
                back.resume();
                back.on('end', () => req.socket.destroy());
                return;
              }
              res.writeHead(back.statusCode ?? 502, back.headers);
              back.pipe(res);
            },
          );
          up.end(Buffer.concat(chunks));
        });
      });
      await new Promise<void>((resolve) => relay.listen(0, '127.0.0.1', resolve));
      relayUrl = `http://127.0.0.1:${(relay.address() as AddressInfo).port}`;
    });
    afterAll(async () => {
      relay?.closeAllConnections();
      await new Promise((resolve) => relay?.close(resolve));
      await real?.close();
    });
    beforeEach(() => {
      seen.length = 0;
    });

    const client = () => {
      const c = new VendorPinClient({
        vendorPinUrl: relayUrl,
        vendorPinCallKey: world.key,
      } as AppConfig);
      return c;
    };

    it('coupure après l’enregistrement : un rejeu avec la même clé rend le résultat, un seul essai', async () => {
      const { v, body } = await setup();
      mode = 'cut-first';
      const c = client();
      const outcome = await c.change({ ...body, oldPin: WRONG, requestId: null });
      c.onModuleDestroy();
      expect(outcome).toBe('refused');
      expect(seen).toHaveLength(2);
      expect(seen[0]).toBe(seen[1]);
      expect(seen[0]).toMatch(/^[0-9a-f-]{36}$/);
      expect((await vendorRow(v)).failed_attempts).toBe(1);
    });

    it('changement validé puis coupure : le client rend « changed », jamais une erreur', async () => {
      const { v, body } = await setup();
      mode = 'cut-first';
      const c = client();
      const outcome = await c.change({ ...body, requestId: null });
      c.onModuleDestroy();
      expect(outcome).toBe('changed');
      expect(await actions(v, 'VENDOR_PIN_CHANGED')).toBe(1);
      expect((await vendorRow(v)).failed_attempts).toBe(0);
    });

    it('deux coupures : 503 SERVICE_UNAVAILABLE, deux appels au plus, une seule clé', async () => {
      const { v, body } = await setup();
      mode = 'cut-all';
      const c = client();
      await expect(c.change({ ...body, oldPin: WRONG, requestId: null })).rejects.toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
      });
      c.onModuleDestroy();
      expect(seen).toHaveLength(2);
      expect(seen[0]).toBe(seen[1]);
      expect((await vendorRow(v)).failed_attempts).toBe(1);
    });

    it('processus muet : 503 après deux délais de 2 s (au plus 4,5 s)', async () => {
      const { body } = await setup();
      mode = 'silent';
      const c = client();
      const start = Date.now();
      await expect(c.change({ ...body, requestId: null })).rejects.toMatchObject({
        code: 'SERVICE_UNAVAILABLE',
      });
      c.onModuleDestroy();
      const elapsed = Date.now() - start;
      expect(seen).toHaveLength(2);
      expect(elapsed).toBeGreaterThanOrEqual(3_900);
      expect(elapsed).toBeLessThan(4_500);
    });

    it('chaque opération a sa clé ; open n’est jamais rejoué', async () => {
      const { t, v, body } = await setup();
      mode = 'pass';
      const c = client();
      await c.change({ ...body, requestId: null });
      await c.change({ ...body, oldPin: NEW_PIN, newPin: PIN, requestId: null });
      expect(new Set(seen).size).toBe(2);
      seen.length = 0;
      mode = 'cut-all';
      await expect(
        c.open({
          vendorId: v,
          deviceId: t.deviceId,
          operatorId: world.w.ops.a,
          pin: WRONG,
          requestId: null,
        }),
      ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
      c.onModuleDestroy();
      expect(seen).toEqual(['undefined']);
    });
  });
});
