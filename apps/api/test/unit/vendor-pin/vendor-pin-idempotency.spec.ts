// Mémoire d'idempotence du processus `vendor-pin` (mission AU, lot WP04 ; FR-025) : elle ne garde
// JAMAIS de PIN, d'empreinte argon2 ni de code ; 10 min ; taille bornée ; une exécution par clé.
import 'reflect-metadata';
import {
  IDEMPOTENCY_MAX_ENTRIES,
  IDEMPOTENCY_TTL_MS,
  IdempotencyMismatchError,
  VendorPinIdempotencyStore,
} from '../../../src/vendor-pin/vendor-pin-idempotency';
import { VendorPinChangeService } from '../../../src/vendor-pin/vendor-pin-change.service';
import { VendorPinInternalController } from '../../../src/vendor-pin/vendor-pin-internal.controller';
import type { VendorPinDigester } from '../../../src/vendor-pin/vendor-pin.digester';
import type { VendorPinOpenService } from '../../../src/vendor-pin/vendor-pin-open.service';

const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const PIN = '314159';
const NEW_PIN = '271828';
const CODE = '77777777-7777-4777-8777-777777777777';
const OK = { status: 200, code: 'CHANGED' };

describe('VendorPinIdempotencyStore', () => {
  it('bornes figées en littéral : 10 min, 10 000 résultats', () => {
    expect(IDEMPOTENCY_TTL_MS).toBe(600_000);
    expect(IDEMPOTENCY_MAX_ENTRIES).toBe(10_000);
  });

  it('une exécution par clé ; le rejeu rend le résultat gardé sans exécuter', async () => {
    const store = new VendorPinIdempotencyStore();
    const work = jest.fn(async () => OK);
    expect(await store.run(UUID(1), 'f', work)).toEqual(OK);
    expect(await store.run(UUID(1), 'f', work)).toEqual(OK);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('deux appels simultanés de même clé : une seule exécution', async () => {
    const store = new VendorPinIdempotencyStore();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const work = jest.fn(async () => {
      await gate;
      return OK;
    });
    const a = store.run(UUID(1), 'f', work);
    const b = store.run(UUID(1), 'f', work);
    release();
    expect(await Promise.all([a, b])).toEqual([OK, OK]);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('même clé, autre empreinte de corps : refusée, en cours comme gardée', async () => {
    const store = new VendorPinIdempotencyStore();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const first = store.run(UUID(1), 'f1', async () => {
      await gate;
      return OK;
    });
    await expect(store.run(UUID(1), 'f2', async () => OK)).rejects.toBeInstanceOf(
      IdempotencyMismatchError,
    );
    release();
    await first;
    await expect(store.run(UUID(1), 'f2', async () => OK)).rejects.toBeInstanceOf(
      IdempotencyMismatchError,
    );
  });

  it('une exécution qui échoue ne garde rien : le rejeu la refait', async () => {
    const store = new VendorPinIdempotencyStore();
    await expect(
      store.run(UUID(1), 'f', async () => {
        throw new Error('base indisponible');
      }),
    ).rejects.toThrow();
    expect(store.size).toBe(0);
    const work = jest.fn(async () => OK);
    await store.run(UUID(1), 'f', work);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('expiration à 10 min (horloge simulée) : ensuite la clé est neuve', async () => {
    let now = 1_000_000;
    const store = new VendorPinIdempotencyStore(() => now);
    const work = jest.fn(async () => OK);
    await store.run(UUID(1), 'f', work);
    now += IDEMPOTENCY_TTL_MS - 1;
    await store.run(UUID(1), 'f', work);
    expect(work).toHaveBeenCalledTimes(1);
    now += 2;
    await store.run(UUID(1), 'f', work);
    expect(work).toHaveBeenCalledTimes(2);
  });

  it('taille bornée : au plus IDEMPOTENCY_MAX_ENTRIES, les plus anciennes évincées', async () => {
    const store = new VendorPinIdempotencyStore();
    for (let i = 0; i < IDEMPOTENCY_MAX_ENTRIES + 5; i += 1)
      await store.run(UUID(i), 'f', async () => OK);
    expect(store.size).toBe(IDEMPOTENCY_MAX_ENTRIES);
    const work = jest.fn(async () => OK);
    await store.run(UUID(0), 'f', work); // la plus ancienne a été évincée
    expect(work).toHaveBeenCalledTimes(1);
    await store.run(UUID(IDEMPOTENCY_MAX_ENTRIES + 4), 'f', work); // la plus récente est gardée
    expect(work).toHaveBeenCalledTimes(1);
  });

  describe('contenu gardé : rien qui dérive d’un PIN, d’un code ni du corps', () => {
    // Vrai contrôleur, faux services : le cache est celui de la production, rempli par `activate` et `change`.
    async function filled() {
      const store = new VendorPinIdempotencyStore();
      const changing = {
        activate: async () => 'activated' as const,
        change: async () => 'changed' as const,
      } as unknown as VendorPinChangeService;
      const controller = new VendorPinInternalController(
        {} as VendorPinOpenService,
        changing,
        {} as VendorPinDigester,
        store,
      );
      const res = { status: jest.fn() } as never;
      const req = (key: string, body: object) =>
        ({
          headers: { 'idempotency-key': key },
          originalUrl: '/v1/internal/vendor-pin/x',
          rawBody: Buffer.from(JSON.stringify(body)),
        }) as never;
      const ids = { vendorId: UUID(1), deviceId: UUID(2), operatorId: UUID(3) };
      const act = { ...ids, codeId: CODE, pin: PIN };
      await controller.activate(act, req(UUID(10), act), res);
      const chg = { ...ids, oldPin: PIN, newPin: NEW_PIN };
      await controller.change(chg, req(UUID(11), chg), res);
      return store;
    }

    it('les valeurs gardées : statut, code d’issue, portée (chemin et identifiants), échéance', async () => {
      const store = await filled();
      const entries = store.inspect();
      expect(entries).toHaveLength(2);
      for (const entry of entries)
        expect(Object.keys(entry).sort()).toEqual(['code', 'expiresAt', 'scope', 'status']);
      expect(entries.map((e) => e.code)).toEqual(['ACTIVATED', 'CHANGED']);
      expect(entries.map((e) => e.scope)).toEqual(
        Array(2).fill(`/v1/internal/vendor-pin/x|${UUID(1)}|${UUID(2)}|${UUID(3)}`),
      );
    });

    it('rien qui ressemble à un PIN, à une empreinte, à un condensat du corps ou à un code', async () => {
      const store = await filled();
      const dump = JSON.stringify(store.inspect());
      expect(dump).not.toMatch(/\$argon2|argon2/i);
      for (const secret of [PIN, NEW_PIN, CODE]) expect(dump).not.toContain(secret);
      // Aucun condensat hexadécimal (HMAC, SHA) ni valeur de six chiffres seuls.
      expect(dump).not.toMatch(/[0-9a-f]{32}/);
      for (const entry of store.inspect())
        for (const value of Object.values(entry)) expect(String(value)).not.toMatch(/^[0-9]{6}$/);
    });

    // Le porteur (16/12/2026) : l'entrée gardée ne dépend d'aucun PIN. Échoue si le corps (donc le PIN)
    // ou un dérivé rentre dans l'entrée.
    it('deux appels de même chemin et mêmes identifiants, PIN différents : entrée identique', async () => {
      const entryFor = async (pin: string, oldPin: string, newPin: string) => {
        const store = new VendorPinIdempotencyStore(() => 1_000);
        const controller = new VendorPinInternalController(
          {} as VendorPinOpenService,
          {
            activate: async () => 'activated' as const,
            change: async () => 'changed' as const,
          } as unknown as VendorPinChangeService,
          {} as VendorPinDigester,
          store,
        );
        const ids = { vendorId: UUID(1), deviceId: UUID(2), operatorId: UUID(3) };
        const req = (body: object) =>
          ({
            headers: { 'idempotency-key': UUID(10) },
            originalUrl: '/v1/internal/vendor-pin/x',
            rawBody: Buffer.from(JSON.stringify(body)),
          }) as never;
        const res = { status: jest.fn() } as never;
        const act = { ...ids, codeId: CODE, pin };
        await controller.activate(act, req(act), res);
        const chg = { ...ids, oldPin, newPin };
        await controller.change(chg, req(chg), res);
        return store.inspect();
      };
      const first = await entryFor('111111', '222222', '333333');
      const second = await entryFor('444444', '555555', '666666');
      expect(first).toHaveLength(1);
      expect(second).toEqual(first);
    });

    // Même clé, autres identifiants : refusée par le cache. Même clé, mêmes identifiants, autre PIN : le cache
    // ne le voit pas (il ne regarde pas le PIN) ; c'est la signature qui le refuse (401, voir le test
    // d'intégration), et, si la signature est valide, le résultat gardé est rendu.
    it('même clé et autres identifiants : refusée ; mêmes identifiants : résultat gardé', async () => {
      const store = new VendorPinIdempotencyStore();
      const scope = store.scope('/p', {
        vendorId: UUID(1),
        deviceId: UUID(2),
        operatorId: UUID(3),
      });
      const other = store.scope('/p', {
        vendorId: UUID(4),
        deviceId: UUID(2),
        operatorId: UUID(3),
      });
      await store.run(UUID(1), scope, async () => OK);
      await expect(store.run(UUID(1), other, async () => OK)).rejects.toBeInstanceOf(
        IdempotencyMismatchError,
      );
      expect(await store.run(UUID(1), scope, async () => ({ status: 403, code: 'X' }))).toEqual(OK);
    });
  });
});

// Garde de la forme : le service de changement n'est pas touché par un rejeu (aucun essai, aucun argon2).
describe('rejeu devant le contrôleur', () => {
  it('le service n’est appelé qu’une fois pour deux appels de même clé', async () => {
    const change = jest.fn(async () => 'refused' as const);
    const controller = new VendorPinInternalController(
      {} as VendorPinOpenService,
      { change } as unknown as VendorPinChangeService,
      {} as VendorPinDigester,
      new VendorPinIdempotencyStore(),
    );
    const status = jest.fn();
    const body = {
      vendorId: UUID(1),
      deviceId: UUID(2),
      operatorId: UUID(3),
      oldPin: PIN,
      newPin: NEW_PIN,
    };
    const req = {
      headers: { 'idempotency-key': UUID(9) },
      originalUrl: '/x',
      rawBody: Buffer.from(JSON.stringify(body)),
    } as never;
    const first = await controller.change(body, req, { status } as never);
    const second = await controller.change(body, req, { status } as never);
    expect([first, second]).toEqual([{ outcome: 'PIN_REFUSED' }, { outcome: 'PIN_REFUSED' }]);
    expect(change).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenLastCalledWith(403);
  });
});
