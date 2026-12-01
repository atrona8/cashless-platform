// Commande `device-keys` (mission 12b-2, WP07 ; FR-013, C-002, NFR-005) : contre `FakeKms`, sans réseau ni base.
import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calculateJwkThumbprint } from 'jose';
import { loadConfig } from '../../../src/config/config';
import { EXIT, main, parseArgs, type Deps } from '../../../src/cli/device-keys';
import { readAuthorityBundle, readTokenJwks } from '../../../src/device-keys/public-keys';
import { FakeKms } from '../../../src/kms/fake-kms';

/** Faux service de clés qui note les références signées et peut refuser la désactivation. */
class SpyKms extends FakeKms {
  readonly signedRefs: string[] = [];
  readonly publicRefs: string[] = [];
  failDisable = false;
  override async sign(ref: string, message: Uint8Array): Promise<Buffer> {
    this.signedRefs.push(ref);
    return super.sign(ref, message);
  }
  override async disableKey(ref: string): Promise<void> {
    if (this.failDisable) throw new Error('KMS refuse');
    return super.disableKey(ref);
  }
}

let dir: string;
let kms: SpyKms;
let stdout: string;
let stderr: string;
const io = {
  out: (text: string) => {
    stdout += text;
  },
  err: (text: string) => {
    stderr += text;
  },
};
const baseEnv = (): NodeJS.ProcessEnv => ({ ...process.env, NODE_ENV: 'test' });
const deps = (extra: Partial<Deps> = {}): Deps => ({
  keyAdmin: kms,
  signingKms: kms,
  ...extra,
});
const run = (argv: string[], extra: Partial<Deps> = {}, env = baseEnv()) =>
  main(argv, env, io, deps(extra));

/** Octets de la clé privée dans le faux (PKCS#8 et scalaire `d`) : à ne trouver nulle part. */
function privateMaterial(ref: string): string[] {
  const key = (kms as unknown as { signingKey(r: string): KeyObject }).signingKey(ref);
  const pkcs8 = key.export({ format: 'der', type: 'pkcs8' });
  const d = key.export({ format: 'jwk' }).d!;
  return [
    pkcs8.toString('base64'),
    pkcs8.toString('hex'),
    d,
    Buffer.from(d, 'base64url').toString('hex'),
  ];
}

function allFileText(): string {
  return readdirSync(dir)
    .map((name) => readFileSync(join(dir, name), 'utf8'))
    .join('\n');
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'device-keys-'));
  kms = new SpyKms();
  stdout = '';
  stderr = '';
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const refOf = (text: string, name: string): string => new RegExp(`${name}=(\\S+)`).exec(text)![1]!;

describe('arguments', () => {
  it('refuse sans nommer de valeur', () => {
    for (const argv of [
      [],
      ['autre'],
      ['create-ca'],
      ['create-ca', '--out'],
      ['create-ca', '--out', 'a', '--out', 'b'],
      ['create-ca', '--out', 'a', '--jwks', 'b'],
      ['create-ca', '--out', 'a', '--validity-days', 'abc'],
      ['create-ca', '--out', 'a', '--validity-days', '0'],
      ['create-ca', '--out', 'a', '--validity-days', '3651'],
      ['create-token-key'],
      ['create-token-key', '--jwks', 'a', '--out', 'b'],
    ])
      expect(parseArgs(argv)).toHaveProperty('error');
    const error = (
      parseArgs(['create-ca', '--out', 'secret-valeur', '--x', 'y']) as { error: string }
    ).error;
    expect(error).not.toContain('secret-valeur');
    expect(parseArgs(['create-ca', '--out', 'a'])).toEqual({
      command: 'create-ca',
      out: 'a',
      validityDays: 1825,
    });
  });
});

describe('create-ca', () => {
  it('produit un certificat relu par readAuthorityBundle, signé par la seule clé créée', async () => {
    const out = join(dir, 'ca.pem');
    expect(await run(['create-ca', '--out', out])).toBe(EXIT.OK);
    const ref = refOf(stdout, 'DEVICE_CA_KEY_REF');
    const sha = refOf(stdout, 'DEVICE_CA_ACTIVE_CERT_SHA256');
    const [authority] = readAuthorityBundle(out, sha);
    expect(authority!.sha256).toBe(sha);
    expect(createHash('sha256').update(Buffer.from(authority!.cert.rawData)).digest('hex')).toBe(
      sha,
    );
    // Clé publique du certificat = clé publique de la clé créée ; la signature se vérifie avec elle seule.
    const spki = await kms.publicKey(ref);
    expect(Buffer.from(authority!.cert.publicKey.rawData).equals(spki)).toBe(true);
    expect(statSync(out).mode & 0o777).toBe(0o600);
    // Durée par défaut : 1825 jours.
    const days = (authority!.cert.notAfter.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(1824);
    expect(days).toBeLessThan(1826);
    // Une seule clé a été créée ; seule elle a signé.
    expect(kms.calls.createKey).toBe(1);
    expect(kms.signedRefs.length).toBeGreaterThan(0);
    expect(new Set(kms.signedRefs)).toEqual(new Set([ref]));
    expect(
      verify(
        'sha256',
        Buffer.from('x'),
        createPublicKey({ key: spki, format: 'der', type: 'spki' }),
        Buffer.from(await kms.sign(ref, Buffer.from('x'))),
      ),
    ).toBe(true);
    expect(stdout).not.toMatch(/PRIVATE KEY/);
  });

  it('le signataire est lié à la clé créée : une autre référence n’est jamais signée', async () => {
    const other = await kms.createKey('ECC_NIST_P256');
    kms.resetCalls();
    expect(await run(['create-ca', '--out', join(dir, 'ca.pem')])).toBe(EXIT.OK);
    expect(kms.signedRefs).not.toContain(other);
    expect(new Set(kms.signedRefs).size).toBe(1);
  });

  it('refuse une validité qui ne dépasse pas DEVICE_CERT_VALIDITY_DAYS, avant tout appel à KMS', async () => {
    const config = loadConfig(baseEnv());
    for (const days of [1, config.deviceCertValidityDays]) {
      stderr = '';
      expect(
        await run(['create-ca', '--out', join(dir, 'ca.pem'), '--validity-days', String(days)]),
      ).toBe(EXIT.USAGE);
      expect(stderr).toContain('DEVICE_CERT_VALIDITY_DAYS');
    }
    expect(Object.values(kms.calls).reduce((a, b) => a + b, 0)).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    expect(
      await run([
        'create-ca',
        '--out',
        join(dir, 'ca.pem'),
        '--validity-days',
        String(config.deviceCertValidityDays + 1),
      ]),
    ).toBe(EXIT.OK);
  });

  it('n’écrase jamais un fichier existant et ne crée pas de clé', async () => {
    const out = join(dir, 'ca.pem');
    writeFileSync(out, 'existant');
    expect(await run(['create-ca', '--out', out])).toBe(EXIT.FAILED);
    expect(readFileSync(out, 'utf8')).toBe('existant');
    expect(kms.calls.createKey).toBe(0);
  });

  it('échec d’écriture : la clé est désactivée, dite, et rien n’est écrit', async () => {
    const sub = join(dir, 'ro');
    mkdirSync(sub);
    chmodSync(sub, 0o500);
    try {
      expect(await run(['create-ca', '--out', join(sub, 'ca.pem')])).toBe(EXIT.FAILED);
    } finally {
      chmodSync(sub, 0o700);
    }
    expect(kms.calls.createKey).toBe(1);
    expect(kms.calls.disableKey).toBe(1);
    expect(stderr).toContain('désactivée');
    expect(readdirSync(sub)).toEqual([]);
  });

  it('échec de la signature ET de la désactivation : affiche la référence à désactiver', async () => {
    kms.failNext('sign', 1);
    kms.failDisable = true;
    expect(await run(['create-ca', '--out', join(dir, 'ca.pem')])).toBe(EXIT.FAILED);
    expect(stderr).toContain('PAS pu être désactivée');
    expect(stderr).toMatch(/fake-kms:ecc:[0-9a-f-]{36}/);
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('dépendances par défaut (mode fake, sans AWS)', () => {
  it('crée l’autorité avec le faux service de clés construit depuis la configuration', async () => {
    const out = join(dir, 'ca.pem');
    expect(await main(['create-ca', '--out', out], baseEnv(), io)).toBe(EXIT.OK);
    expect(readAuthorityBundle(out, refOf(stdout, 'DEVICE_CA_ACTIVE_CERT_SHA256'))).toHaveLength(1);
  });
});

describe('create-token-key', () => {
  it('crée le JWKS : JWK accepté par readTokenJwks, kid = empreinte RFC 7638, aucun champ privé', async () => {
    const file = join(dir, 'jwks.json');
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.OK);
    const kid = refOf(stdout, 'DEVICE_TOKEN_ACTIVE_KID');
    const ref = refOf(stdout, 'DEVICE_TOKEN_KEY_REF');
    const [entry] = readTokenJwks(file, kid);
    expect(entry!.kid).toBe(kid);
    expect(await calculateJwkThumbprint(entry!.jwk, 'sha256')).toBe(kid);
    const spki = await kms.publicKey(ref);
    const exported = createPublicKey({ key: spki, format: 'der', type: 'spki' }).export({
      format: 'jwk',
    });
    expect(entry!.jwk.x).toBe(exported.x);
    expect(entry!.jwk.y).toBe(exported.y);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(kms.signedRefs).toEqual([]);
  });

  it('complète un JWKS existant jusqu’à quatre clés, puis refuse sans créer de clé', async () => {
    const file = join(dir, 'jwks.json');
    const kids: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      stdout = '';
      expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.OK);
      kids.push(refOf(stdout, 'DEVICE_TOKEN_ACTIVE_KID'));
      expect(readTokenJwks(file, kids[0]!).map((k) => k.kid)).toEqual(kids);
    }
    kms.resetCalls();
    const before = readFileSync(file, 'utf8');
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.FAILED);
    expect(kms.calls.createKey).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(before);
    expect(readdirSync(dir)).toEqual(['jwks.json']);
  });

  it('refuse un kid déjà présent : clé désactivée, JWKS intact', async () => {
    const file = join(dir, 'jwks.json');
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.OK);
    const before = readFileSync(file, 'utf8');
    const ref = refOf(stdout, 'DEVICE_TOKEN_KEY_REF');
    // Un service de clés qui rend la même clé deux fois : doublon de kid.
    kms.createKey = async () => ref;
    kms.resetCalls();
    stderr = '';
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.FAILED);
    expect(kms.calls.disableKey).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe(before);
    expect(stderr).toContain('désactivée');
  });

  it('refuse un JWKS existant invalide sans créer de clé ni le modifier', async () => {
    const file = join(dir, 'jwks.json');
    writeFileSync(file, '{"keys":[{"kid":"x"}]}');
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.USAGE);
    expect(kms.calls.createKey).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('{"keys":[{"kid":"x"}]}');
  });

  it('échec d’écriture : clé désactivée, JWKS non créé', async () => {
    const file = join(dir, 'absent', 'jwks.json');
    expect(await run(['create-token-key', '--jwks', file])).toBe(EXIT.FAILED);
    expect(kms.calls.disableKey).toBe(1);
    expect(stderr).toContain('désactivée');
  });
});

describe('aucune clé privée écrite (C-002)', () => {
  it('ni fichier ni sortie ne contient d’octet de clé privée, y compris après un échec à mi-parcours', async () => {
    const ca = join(dir, 'ca.pem');
    const jwks = join(dir, 'jwks.json');
    expect(await run(['create-ca', '--out', ca])).toBe(EXIT.OK);
    const caRef = refOf(stdout, 'DEVICE_CA_KEY_REF');
    expect(await run(['create-token-key', '--jwks', jwks])).toBe(EXIT.OK);
    const tokenRef = refOf(stdout, 'DEVICE_TOKEN_KEY_REF');
    // Échecs à mi-parcours : signature refusée, écriture impossible.
    kms.failNext('sign', 1);
    await run(['create-ca', '--out', join(dir, 'echec.pem')]);
    await run(['create-token-key', '--jwks', join(dir, 'absent', 'j.json')]);
    const haystack = `${allFileText()}\n${stdout}\n${stderr}`;
    for (const ref of [caRef, tokenRef])
      for (const secret of privateMaterial(ref)) expect(haystack).not.toContain(secret);
    expect(haystack).not.toMatch(/PRIVATE KEY|BEGIN EC PRIVATE/);
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.json')))
      for (const key of JSON.parse(readFileSync(join(dir, file), 'utf8')).keys)
        expect(Object.keys(key).sort()).toEqual(['alg', 'crv', 'kid', 'kty', 'use', 'x', 'y']);
    // Le détecteur n'est pas aveugle : il voit le scalaire s'il est écrit.
    const leaked = `${haystack}\n${privateMaterial(caRef)[2]}`;
    expect(leaked).toContain(privateMaterial(caRef)[2]);
  });
});

describe('refus en production (C-002, règle 2)', () => {
  it('NODE_ENV=production : refus avant toute lecture de réglage ou appel KMS', async () => {
    for (const value of ['production', ' Production ']) {
      stderr = '';
      expect(
        await main(['create-ca', '--out', join(dir, 'ca.pem')], { NODE_ENV: value }, io, deps()),
      ).toBe(EXIT.PRODUCTION);
      expect(stderr).toContain('NODE_ENV=production');
    }
    // Même avec des arguments invalides : le refus passe en premier.
    expect(await main([], { NODE_ENV: 'production' }, io, deps())).toBe(EXIT.PRODUCTION);
    expect(Object.values(kms.calls).reduce((a, b) => a + b, 0)).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('configuration de production (seconde voie) : refus sans appel KMS', async () => {
    const config = { ...loadConfig(baseEnv()), production: true };
    expect(await run(['create-ca', '--out', join(dir, 'ca.pem')], { config })).toBe(
      EXIT.PRODUCTION,
    );
    expect(await run(['create-token-key', '--jwks', join(dir, 'j.json')], { config })).toBe(
      EXIT.PRODUCTION,
    );
    expect(Object.values(kms.calls).reduce((a, b) => a + b, 0)).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
  });
});
