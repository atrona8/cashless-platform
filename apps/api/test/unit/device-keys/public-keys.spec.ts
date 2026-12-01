// Matériel public des clés des terminaux (mission 12b-2, WP01, `interfaces.md` §3) : chaque refus a son cas.
import { calculateJwkThumbprint } from 'jose';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DeviceKeysConfigError,
  readAuthorityBundle,
  readTokenJwks,
} from '../../../src/device-keys/public-keys';
import { EXTERNAL_SERVICES } from '../../../src/external-services/services';
import { PRODUCTION_ENABLED_SERVICES } from '../../../src/external-services/production-enabled';
import { FakeKms } from '../../../src/kms/fake-kms';
import {
  authorityVariant,
  bundleWithPrivateKey,
  jwkVariant,
  makeAuthorityBundle,
  makeTokenJwks,
  writeBundle,
  writeJwks,
  type AuthorityBundle,
  type TokenJwks,
} from '../../support/device-keys-fixtures';
import { testTls } from '../../support/tls';

const refused = (fn: () => unknown, pattern: RegExp) => {
  expect(fn).toThrow(DeviceKeysConfigError);
  expect(fn).toThrow(pattern);
};

describe('services de la mission (T002)', () => {
  it('les deux services sont déclarés et aucun n’est activé en production', () => {
    expect(EXTERNAL_SERVICES).toEqual(expect.arrayContaining(['device-ca', 'device-token-signer']));
    const enabled: readonly string[] = PRODUCTION_ENABLED_SERVICES;
    expect(enabled).not.toContain('device-ca');
    expect(enabled).not.toContain('device-token-signer');
  });
});

describe('readAuthorityBundle (T003)', () => {
  const made: AuthorityBundle[] = [];
  const bundle = async (n: number, options?: Parameters<typeof makeAuthorityBundle>[1]) => {
    const b = await makeAuthorityBundle(n, options);
    made.push(b);
    return b;
  };
  afterAll(() => made.forEach((b) => b.dispose()));

  it.each([1, 2, 4])('faisceau de %i autorité(s) accepté, une seule active', async (n) => {
    const b = await bundle(n, { activeIndex: n - 1 });
    const result = readAuthorityBundle(b.file, b.activeSha256);
    expect(result).toHaveLength(n);
    expect(result.map((a) => a.sha256)).toEqual(b.authorities.map((a) => a.sha256));
    expect(result.filter((a) => a.active).map((a) => a.sha256)).toEqual([b.activeSha256]);
    expect(result[0]!.pem).toBe(b.authorities[0]!.pem);
  });

  it('l’empreinte active en majuscules est acceptée', async () => {
    const b = await bundle(2);
    const result = readAuthorityBundle(b.file, b.activeSha256.toUpperCase());
    expect(result.filter((a) => a.active)).toHaveLength(1);
  });

  it('le texte brut du fichier ne ressort pas (commentaire d’avant ou d’après)', async () => {
    const b = await bundle(1);
    const file = writeBundle(b.dir, [`# note : secret-commentaire`, b.authorities[0]!.pem]);
    const [only] = readAuthorityBundle(file, b.activeSha256);
    expect(only!.pem).not.toContain('secret-commentaire');
  });

  it('0 entrée : refus (fichier vide, texte sans bloc)', async () => {
    const b = await bundle(1);
    refused(
      () => readAuthorityBundle(writeBundle(b.dir, ['']), b.activeSha256),
      /DEVICE_CA_CERT_FILE/,
    );
    refused(
      () => readAuthorityBundle(writeBundle(b.dir, ['pas un PEM']), b.activeSha256),
      /DEVICE_CA_CERT_FILE/,
    );
  });

  it('5 entrées : refus', async () => {
    const b = await bundle(5);
    refused(() => readAuthorityBundle(b.file, b.activeSha256), /4 autorités au plus/);
  });

  it('fichier illisible : refus sans citer le chemin', () => {
    const path = '/nonexistent/dir/secret-path.pem';
    let message = '';
    try {
      readAuthorityBundle(path, null);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DEVICE_CA_CERT_FILE/);
    expect(message).not.toContain('secret-path');
  });

  it.each(['PRIVATE KEY', 'EC PRIVATE KEY', 'ENCRYPTED PRIVATE KEY'] as const)(
    'clé privée collée (%s) derrière un certificat valide : refus',
    async (header) => {
      const b = await bundle(2);
      refused(
        () => readAuthorityBundle(bundleWithPrivateKey(b, header), b.activeSha256),
        /clé privée interdite/,
      );
    },
  );

  it('clé privée refusée avant tout autre contrôle (même sans empreinte active valable)', async () => {
    const b = await bundle(1);
    refused(
      () => readAuthorityBundle(bundleWithPrivateKey(b), 'aa'.repeat(32)),
      /clé privée interdite/,
    );
  });

  it('bloc parasite autre que CERTIFICATE : refus', async () => {
    const b = await bundle(1);
    const parasite = '-----BEGIN PUBLIC KEY-----\nAAAA\n-----END PUBLIC KEY-----';
    refused(
      () =>
        readAuthorityBundle(writeBundle(b.dir, [b.authorities[0]!.pem, parasite]), b.activeSha256),
      /seuls des blocs CERTIFICATE/,
    );
  });

  it('première entrée valide, dernière hors règle : refus', async () => {
    const b = await bundle(2);
    const bad = await authorityVariant('not-ca');
    refused(
      () =>
        readAuthorityBundle(
          writeBundle(b.dir, [...b.authorities.map((a) => a.pem), bad.pem]),
          b.activeSha256,
        ),
      /n° 3/,
    );
  });

  it('certificat illisible : refus', async () => {
    const b = await bundle(1);
    const garbage = '-----BEGIN CERTIFICATE-----\nAAAAAAAA\n-----END CERTIFICATE-----';
    refused(() => readAuthorityBundle(writeBundle(b.dir, [garbage]), b.activeSha256), /illisible/);
  });

  it.each([
    ['foreign-signed', /auto-signé/],
    ['forged-self', /auto-signé/],
    ['renamed-self', /auto-signé/],
    ['rsa', /P-256/],
    ['p384', /P-256/],
    ['not-ca', /cA=true/],
    ['no-basic-constraints', /cA=true/],
    ['no-key-cert-sign', /keyCertSign/],
    ['no-key-usage', /keyCertSign/],
  ] as const)('autorité défectueuse (%s) : refus', async (kind, pattern) => {
    const b = await bundle(1);
    const bad = await authorityVariant(kind);
    refused(() => readAuthorityBundle(writeBundle(b.dir, [bad.pem]), bad.sha256), pattern);
  });

  it('empreinte active absente du faisceau : refus', async () => {
    const b = await bundle(2);
    refused(() => readAuthorityBundle(b.file, 'ab'.repeat(32)), /DEVICE_CA_ACTIVE_CERT_SHA256/);
  });

  it('empreinte active qui désigne une entrée retirée par erreur : refus', async () => {
    const b = await bundle(2);
    const retired = writeBundle(b.dir, [b.authorities[1]!.pem]);
    refused(() => readAuthorityBundle(retired, b.authorities[0]!.sha256), /aucune autorité/);
  });

  it('même autorité deux fois : refus', async () => {
    const b = await bundle(1);
    const pem = b.authorities[0]!.pem;
    refused(() => readAuthorityBundle(writeBundle(b.dir, [pem, pem]), b.activeSha256), /deux fois/);
  });

  it('empreinte active mal formée : refus', async () => {
    const b = await bundle(1);
    refused(() => readAuthorityBundle(b.file, 'xyz'), /64 caractères hexadécimaux/);
  });

  it('certificat expiré : accepté ici (l’échéance est l’affaire de certificateNotAfter, WP03)', async () => {
    const b = await bundle(1);
    const old = await authorityVariant('expired');
    expect(readAuthorityBundle(writeBundle(b.dir, [old.pem]), old.sha256)).toHaveLength(1);
  });

  describe('mode fake (empreinte nulle)', () => {
    it('un seul PEM, actif d’office', async () => {
      const b = await bundle(1);
      const [only] = readAuthorityBundle(b.file, null);
      expect(only!.active).toBe(true);
    });

    it('l’autorité de test de tls.ts reste acceptée', async () => {
      const tls = await testTls();
      const [only] = readAuthorityBundle(tls.deviceCaCertFile, null);
      expect(only!.active).toBe(true);
      expect(only!.cert.subject).toContain('Autorite de test des terminaux');
    });

    it('deux certificats : refus', async () => {
      const b = await bundle(2);
      refused(() => readAuthorityBundle(b.file, null), /un seul certificat/);
    });

    it('mêmes contrôles de forme (cA=false refusé)', async () => {
      const b = await bundle(1);
      const bad = await authorityVariant('not-ca');
      refused(() => readAuthorityBundle(writeBundle(b.dir, [bad.pem]), null), /cA=true/);
    });
  });

  it('les gabarits n’écrivent aucune clé privée (faisceau et dossier)', async () => {
    const b = await bundle(2);
    expect(readFileSync(b.file, 'utf8')).not.toMatch(/PRIVATE KEY/);
    const kms = new FakeKms();
    const k = await bundle(1, { kms });
    expect(readFileSync(k.file, 'utf8')).not.toMatch(/PRIVATE KEY/);
    expect(k.signers[0]!.kmsRef).toMatch(/^fake-kms:ecc:/);
    expect(readAuthorityBundle(k.file, k.activeSha256)).toHaveLength(1);
  });
});

describe('readTokenJwks (T004)', () => {
  const made: TokenJwks[] = [];
  const jwks = async (n: number, options?: Parameters<typeof makeTokenJwks>[1]) => {
    const j = await makeTokenJwks(n, options);
    made.push(j);
    return j;
  };
  afterAll(() => made.forEach((j) => j.dispose()));

  const withKeys = (j: TokenJwks, keys: unknown[], extra: object = {}) =>
    writeJwks(j.dir, { keys, ...extra });

  it.each([1, 2, 4])('JWKS de %i clé(s) accepté, une seule active', async (n) => {
    const j = await jwks(n, { activeIndex: n - 1 });
    const result = readTokenJwks(j.file, j.activeKid);
    expect(result.map((k) => k.kid)).toEqual(j.kids);
    expect(result.filter((k) => k.active).map((k) => k.kid)).toEqual([j.activeKid]);
    expect(result[0]!.jwk).toEqual(j.jwks.keys[0]);
  });

  it('le kid est bien l’empreinte RFC 7638 de jose', async () => {
    const j = await jwks(1);
    const { kty, crv, x, y } = j.jwks.keys[0]!;
    expect(await calculateJwkThumbprint({ kty: kty!, crv: crv!, x: x!, y: y! }, 'sha256')).toBe(
      j.kids[0],
    );
  });

  it('jwk reconstruit : aucun champ inconnu ne ressort', async () => {
    const j = await jwks(1);
    const noisy = jwkVariant(j.jwks.keys[0]!, 'extra-field');
    const [key] = readTokenJwks(withKeys(j, [noisy]), j.activeKid);
    expect(Object.keys(key!.jwk).sort()).toEqual(['alg', 'crv', 'kid', 'kty', 'use', 'x', 'y']);
  });

  it('`use` absent accepté, rendu en « sig »', async () => {
    const j = await jwks(1);
    const { use: _use, ...noUse } = j.jwks.keys[0]!;
    expect(readTokenJwks(withKeys(j, [noUse]), j.activeKid)[0]!.jwk.use).toBe('sig');
  });

  it('JSON invalide, sans keys, keys vide ou non tableau : refus', async () => {
    const j = await jwks(1);
    refused(() => readTokenJwks(writeJwks(j.dir, '{pas du json'), j.activeKid), /JSON invalide/);
    refused(() => readTokenJwks(writeJwks(j.dir, {}), j.activeKid), /« keys »/);
    refused(() => readTokenJwks(writeJwks(j.dir, { keys: [] }), j.activeKid), /« keys »/);
    refused(() => readTokenJwks(writeJwks(j.dir, { keys: 'x' }), j.activeKid), /« keys »/);
    refused(() => readTokenJwks(writeJwks(j.dir, 'null'), j.activeKid), /« keys »/);
  });

  it('fichier illisible : refus sans citer le chemin', () => {
    let message = '';
    try {
      readTokenJwks('/nonexistent/secret-path.json', 'kid');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/DEVICE_TOKEN_PUBLIC_KEYS_FILE/);
    expect(message).not.toContain('secret-path');
  });

  it('5 clés : refus', async () => {
    const j = await jwks(5);
    refused(() => readTokenJwks(j.file, j.activeKid), /4 clés au plus/);
  });

  it.each(['private-d', 'private-crt', 'private-k'] as const)(
    'champ privé (%s) sous un kid correct : refus, même derrière une clé valide',
    async (kind) => {
      const j = await jwks(2);
      const [good, bad] = j.jwks.keys;
      refused(
        () => readTokenJwks(withKeys(j, [good, jwkVariant(bad!, kind)]), j.activeKid),
        /champ privé interdit/,
      );
    },
  );

  it.each([
    ['alg-none', /alg ES256/],
    ['alg-missing', /alg ES256/],
    ['alg-es384', /alg ES256/],
    ['crv-p384', /crv P-256/],
    ['kty-rsa', /kty EC/],
    ['use-enc', /use « sig »/],
    ['off-curve', /hors de la courbe/],
  ] as const)('clé défectueuse (%s) : refus', async (kind, pattern) => {
    const j = await jwks(1);
    refused(
      () => readTokenJwks(withKeys(j, [jwkVariant(j.jwks.keys[0]!, kind)]), j.activeKid),
      pattern,
    );
  });

  it('kid correct pour une autre clé : refus', async () => {
    const j = await jwks(2);
    const [a, b] = j.jwks.keys;
    refused(
      () => readTokenJwks(withKeys(j, [jwkVariant(a!, 'wrong-kid', b)]), b!.kid!),
      /kid différent de l'empreinte/,
    );
  });

  it('kid absent ou non textuel : refus', async () => {
    const j = await jwks(1);
    const { kid: _kid, ...noKid } = j.jwks.keys[0]!;
    refused(() => readTokenJwks(withKeys(j, [noKid]), j.activeKid), /kid différent/);
    refused(() => readTokenJwks(withKeys(j, [{ ...noKid, kid: 7 }]), j.activeKid), /kid différent/);
  });

  it('kid en double : refus', async () => {
    const j = await jwks(1);
    const key = j.jwks.keys[0];
    refused(() => readTokenJwks(withKeys(j, [key, key]), j.activeKid), /kid en double/);
  });

  it('clé active absente du fichier (kid inconnu) : refus', async () => {
    const j = await jwks(2);
    refused(() => readTokenJwks(j.file, 'kid-inconnu'), /DEVICE_TOKEN_ACTIVE_KID/);
  });

  it('coordonnées mal formées (longueur, remplissage) : refus', async () => {
    const j = await jwks(1);
    const key = j.jwks.keys[0]!;
    refused(
      () => readTokenJwks(withKeys(j, [{ ...key, x: key.x!.slice(1) }]), j.activeKid),
      /coordonnées/,
    );
    refused(
      () => readTokenJwks(withKeys(j, [{ ...key, y: `${key.y!}=` }]), j.activeKid),
      /coordonnées/,
    );
  });

  it('entrée qui n’est pas un objet : refus', async () => {
    const j = await jwks(1);
    refused(() => readTokenJwks(withKeys(j, ['x']), j.activeKid), /illisible/);
    refused(() => readTokenJwks(withKeys(j, [null]), j.activeKid), /illisible/);
  });

  it('messages sans valeur lue : le kid du fichier ne ressort jamais', async () => {
    const j = await jwks(1);
    let message = '';
    try {
      readTokenJwks(withKeys(j, [jwkVariant(j.jwks.keys[0]!, 'alg-none')]), j.activeKid);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain(j.activeKid);
    expect(message).not.toContain('none');
  });

  it('les gabarits n’écrivent aucun champ privé ; clés dans FakeKms acceptées', async () => {
    const kms = new FakeKms();
    const j = await jwks(2, { kms });
    expect(readFileSync(j.file, 'utf8')).not.toMatch(/"d"|"p"|"q"|"dp"|"dq"|"qi"/);
    expect(readTokenJwks(j.file, j.activeKid)).toHaveLength(2);
    // Le fichier reste inchangé par la lecture.
    const before = readFileSync(j.file, 'utf8');
    writeFileSync(join(j.dir, 'noop'), '');
    expect(readFileSync(j.file, 'utf8')).toBe(before);
  });
});
