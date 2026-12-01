// Contrôle des clés (mission 12b-2, WP02, D4) : démarrage, fond, calendrier, alarmes. Horloge injectée, FakeKms.
import { createDeviceKeysParts } from '../../../src/device-keys/device-keys.module';
import type { AppConfig } from '../../../src/config/config';
import {
  DeviceKeysState,
  type DeviceKeysStatus,
} from '../../../src/device-keys/device-signing-keys';
import {
  ALARM_DEVICE_KEYS_MISMATCH,
  ALARM_DEVICE_KEYS_UNVERIFIED,
  DeviceKeysChecker,
  expectedPublicKeys,
  KEY_CHECK_INTERVAL_MS,
} from '../../../src/device-keys/key-check';
import type { DeviceAuthority, DeviceTokenPublicKey } from '../../../src/device-keys/public-keys';
import { FakeKms } from '../../../src/kms/fake-kms';
import {
  makeAuthorityBundle,
  makeTokenJwks,
  publicJwkOf,
} from '../../support/device-keys-fixtures';

const message = Buffer.from('x');

async function setup() {
  const kms = new FakeKms();
  const bundle = await makeAuthorityBundle(1, { kms });
  const jwks = await makeTokenJwks(1, { kms });
  const caRef = bundle.signers[0]!.kmsRef!;
  const tokenRef = jwks.signers[0]!.kmsRef!;
  const parts = createDeviceKeysParts(
    {
      production: false,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceCaKeyRef: caRef,
      deviceTokenKeyRef: tokenRef,
    },
    kms,
  );
  const authorities: DeviceAuthority[] = bundle.authorities.map((a) => ({
    cert: a.cert,
    pem: a.pem,
    sha256: a.sha256,
    active: true,
  }));
  const tokenKeys: DeviceTokenPublicKey[] = jwks.jwks.keys.map((jwk) => ({
    kid: jwk.kid!,
    jwk,
    active: true,
  }));
  let clock = 1_000_000;
  const lines: string[] = [];
  const checker = new DeviceKeysChecker({
    keys: parts.keys,
    state: parts.state,
    expected: expectedPublicKeys(authorities, tokenKeys),
    now: () => clock,
    log: (line) => lines.push(line),
  });
  parts.alarmHook.onKeyError = () => checker.reportKeyError();
  kms.resetCalls();
  return {
    kms,
    caRef,
    tokenRef,
    checker,
    lines,
    ...parts,
    advance: (ms: number) => (clock += ms),
  };
}

describe('démarrage', () => {
  it('concordance des deux clés : READY, prochain contrôle dans 10 min', async () => {
    const t = await setup();
    await t.checker.startupCheck();
    expect(t.keys.status()).toBe('READY');
    expect(t.checker.alarm()).toBe(0);
    await t.keys.sign('ca', message);
    expect(await t.checker.runOnce()).toBe(0);
  });

  it('discordance : le démarrage échoue en nommant le réglage, pas la valeur', async () => {
    const t = await setup();
    const other = await t.kms.createKey('ECC_NIST_P256');
    const parts = createDeviceKeysParts(
      {
        production: false,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceCaKeyRef: other,
        deviceTokenKeyRef: t.tokenRef,
      },
      t.kms,
    );
    const checker = new DeviceKeysChecker({
      keys: parts.keys,
      state: parts.state,
      expected: {
        ca: await t.keys.activePublicKey('ca'),
        token: await t.keys.activePublicKey('token'),
      },
    });
    const error = (await checker.startupCheck().then(
      () => new Error('démarrage accepté'),
      (e: unknown) => e,
    )) as Error;
    expect(error.message).toContain('DEVICE_CA_KEY_REF');
    expect(error.message).not.toContain('DEVICE_TOKEN_KEY_REF');
    expect(error.message).not.toContain(other);
  });

  it('une seule des deux clés discordante suffit (jeton)', async () => {
    const t = await setup();
    const checker = new DeviceKeysChecker({
      keys: t.keys,
      state: t.state,
      expected: {
        ca: await t.keys.activePublicKey('ca'),
        token: await t.keys.activePublicKey('ca'),
      },
    });
    await expect(checker.startupCheck()).rejects.toThrow('DEVICE_TOKEN_KEY_REF');
  });

  it('clé désactivée : le démarrage échoue', async () => {
    const t = await setup();
    await t.kms.disableKey(t.tokenRef);
    await expect(t.checker.startupCheck()).rejects.toThrow('DEVICE_TOKEN_KEY_REF');
  });

  it('KMS injoignable : UNVERIFIED, démarrage réussi, sign refusé sans appel, alarme 12, journal sans référence', async () => {
    const t = await setup();
    t.kms.failNext('publicKey', 2);
    await t.checker.startupCheck();
    expect(t.keys.status()).toBe('UNVERIFIED');
    await expect(t.keys.sign('ca', message)).rejects.toThrow();
    expect(t.kms.calls.sign).toBe(0);
    expect(t.checker.alarm()).toBe(ALARM_DEVICE_KEYS_UNVERIFIED);
    expect(ALARM_DEVICE_KEYS_UNVERIFIED).toBe(12);
    expect(t.lines).toEqual([JSON.stringify({ level: 'ALERT', event: 'DEVICE_KEYS_UNVERIFIED' })]);
    for (const line of t.lines) expect(line).not.toMatch(new RegExp(`${t.caRef}|${t.tokenRef}`));
    // réparation : avant 30 s rien, à 30 s READY
    t.advance(29_999);
    expect(await t.checker.runOnce()).toBe(0);
    t.advance(1);
    expect(await t.checker.runOnce()).toBe(1);
    expect(t.keys.status()).toBe('READY');
    expect(t.checker.alarm()).toBe(0);
    await t.keys.sign('ca', message);
  });
});

describe('fond', () => {
  it('calendrier exact par un décompte (30, 60, 120, 240, 300, 300 puis 10 min)', async () => {
    const t = await setup();
    t.kms.failNext('publicKey', 1000);
    await t.checker.startupCheck(); // échec 1 -> 30 s
    const delays: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      let waited = 0;
      for (;;) {
        const before = t.kms.calls.publicKey;
        if ((await t.checker.runOnce()) === 1) {
          expect(t.kms.calls.publicKey).toBe(before + 2);
          break;
        }
        t.advance(1000);
        waited += 1000;
      }
      delays.push(waited);
    }
    expect(delays).toEqual([30_000, 60_000, 120_000, 240_000, 300_000, 300_000]);
    // retour : succès puis 10 min
    t.kms.failNext('publicKey', 0);
    let waited = 0;
    while ((await t.checker.runOnce()) === 0) {
      t.advance(1000);
      waited += 1000;
    }
    expect(waited).toBe(300_000);
    expect(t.keys.status()).toBe('READY');
    t.advance(KEY_CHECK_INTERVAL_MS - 1);
    expect(await t.checker.runOnce()).toBe(0);
    t.advance(1);
    expect(await t.checker.runOnce()).toBe(1);
  });

  it('READY puis clé remplacée : MISMATCH, alarme 13, sign refusé sans appel ; retour à READY', async () => {
    const t = await setup();
    await t.checker.startupCheck();
    // la clé de l'usage « ca » est remplacée côté KMS : on pointe l'état sur un autre signataire
    const other = await t.kms.createKey('ECC_NIST_P256');
    const swapped = createDeviceKeysParts(
      {
        production: false,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceCaKeyRef: other,
        deviceTokenKeyRef: t.tokenRef,
      },
      t.kms,
    );
    const ok = {
      ca: await t.keys.activePublicKey('ca'),
      token: await t.keys.activePublicKey('token'),
    };
    const state = new DeviceKeysState('READY');
    const checker = new DeviceKeysChecker({
      keys: swapped.keys,
      state,
      expected: ok,
      now: () => t.advance(0),
      log: (l) => t.lines.push(l),
    });
    expect(await checker.runOnce()).toBe(1);
    expect(state.status as DeviceKeysStatus).toBe('MISMATCH');
    expect(checker.alarm()).toBe(ALARM_DEVICE_KEYS_MISMATCH);
    expect(ALARM_DEVICE_KEYS_MISMATCH).toBe(13);
    expect(t.lines.at(-1)).toBe(JSON.stringify({ level: 'ALERT', event: 'DEVICE_KEYS_MISMATCH' }));
    // la discordance disparaît : concordance retrouvée -> READY
    const good = new DeviceKeysChecker({
      keys: t.keys,
      state,
      expected: ok,
      now: () => t.advance(0),
    });
    expect(await good.runOnce()).toBe(1);
    expect(state.status as DeviceKeysStatus).toBe('READY');
  });

  it('MISMATCH et UNVERIFIED ne se confondent pas (alarmes 13 et 12)', async () => {
    const t = await setup();
    await t.checker.startupCheck();
    t.state.status = 'MISMATCH';
    expect(t.checker.alarm()).toBe(13);
    t.state.status = 'UNVERIFIED';
    expect(t.checker.alarm()).toBe(12);
  });

  it('une seule clé revenue ne ramène pas à READY', async () => {
    const t = await setup();
    t.kms.failNext('publicKey', 2);
    await t.checker.startupCheck();
    t.advance(30_000);
    // un seul appel sur deux échoue : une clé revient, l'autre non
    t.kms.failNext('publicKey', 1);
    expect(await t.checker.runOnce()).toBe(1);
    expect(t.keys.status()).toBe('UNVERIFIED');
  });

  it('deux runOnce en parallèle : une seule vérification', async () => {
    const t = await setup();
    const [a, b] = await Promise.all([t.checker.runOnce(), t.checker.runOnce()]);
    expect(a + b).toBe(1);
    expect(t.kms.calls.publicKey).toBe(2);
  });

  it('refus de clé de KMS en fond : alarme 12 jusqu’à une vérification réussie, statut inchangé', async () => {
    const t = await setup();
    await t.checker.startupCheck();
    await t.kms.disableKey(t.caRef);
    t.advance(KEY_CHECK_INTERVAL_MS);
    expect(await t.checker.runOnce()).toBe(1);
    expect(t.keys.status()).toBe('READY');
    expect(t.checker.alarm()).toBe(12);
  });

  it('après un succès, l’échec suivant reprend à 30 s (compteur remis à zéro)', async () => {
    const t = await setup();
    t.kms.failNext('publicKey', 2);
    await t.checker.startupCheck();
    t.advance(30_000);
    expect(await t.checker.runOnce()).toBe(1);
    expect(t.keys.status()).toBe('READY');
    t.advance(KEY_CHECK_INTERVAL_MS);
    t.kms.failNext('publicKey', 2);
    expect(await t.checker.runOnce()).toBe(1);
    t.advance(29_999);
    expect(await t.checker.runOnce()).toBe(0);
    t.advance(1);
    expect(await t.checker.runOnce()).toBe(1);
  });

  it('l’alarme d’un refus de clé s’éteint à la vérification réussie suivante', async () => {
    const t = await setup();
    await t.checker.startupCheck();
    t.checker.reportKeyError();
    expect(t.checker.alarm()).toBe(12);
    t.advance(KEY_CHECK_INTERVAL_MS);
    expect(await t.checker.runOnce()).toBe(1);
    expect(t.checker.alarm()).toBe(0);
  });

  it('aucune référence ni clé publique dans les lignes de journal', async () => {
    const t = await setup();
    t.kms.failNext('publicKey', 2);
    await t.checker.startupCheck();
    const spki = (await t.kms.publicKey(t.caRef)).toString('base64');
    for (const line of t.lines)
      expect(line).not.toMatch(new RegExp(`${t.caRef}|${t.tokenRef}|${spki.slice(20, 40)}`));
  });
});

describe('expectedPublicKeys', () => {
  it('refuse une absence d’entrée active', async () => {
    const jwks = await makeTokenJwks(1);
    expect(() =>
      expectedPublicKeys([], [{ kid: 'k', jwk: publicJwkOf(Buffer.alloc(0)), active: true }]),
    ).toThrow();
    expect(jwks.jwks.keys).toHaveLength(1);
  });
});
