// Essais `device-ca` et `device-token-signer` (mission 12b-2, WP06, T024) contre le faux serveur KMS local : aucun
// réseau. Les services sont construits par les modules de production (aucune fabrique du signataire lié nommée).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT, main } from '../../../../src/external-services/trial/main';
import {
  EVIDENCE_MAX_LENGTH,
  reportViolations,
  type TrialReport,
} from '../../../../src/external-services/trial/report';
import {
  FAKE_AWS_CREDENTIALS,
  startFakeKms,
  type FakeKmsServer,
} from '../../../support/fake-servers/kms';

const SRC = join(__dirname, '../../../../src/external-services/trial');
const SERVICES = ['device-ca', 'device-token-signer'] as const;

let kms: FakeKmsServer;
let saved: Record<string, string | undefined>;

beforeAll(async () => {
  kms = await startFakeKms();
  saved = {
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
  };
  process.env.AWS_ACCESS_KEY_ID = FAKE_AWS_CREDENTIALS.accessKeyId;
  process.env.AWS_SECRET_ACCESS_KEY = FAKE_AWS_CREDENTIALS.secretAccessKey;
});

afterAll(async () => {
  for (const [key, value] of Object.entries(saved))
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  await kms.close();
});

const env = (over: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => ({
  NODE_ENV: 'test',
  AWS_REGION: 'eu-west-3',
  AWS_ENDPOINT_URL: kms.url,
  ...over,
});

interface Run {
  code: number;
  out: string;
  err: string;
  report: TrialReport | null;
}

async function run(argv: string[], over: NodeJS.ProcessEnv = {}): Promise<Run> {
  let out = '';
  let err = '';
  const code = await main(argv, env(over), { out: (t) => (out += t), err: (t) => (err += t) });
  return { code, out, err, report: out === '' ? null : (JSON.parse(out) as TrialReport) };
}
const step = (r: Run, name: string) => r.report?.steps.find((s) => s.name === name);
/** Clés créées par cet essai : les deux dernières du faux KMS. */
const lastKeys = () => [...kms.keys.values()].slice(-2);

describe.each(SERVICES)('essai %s', (service) => {
  it('compte rendu ok, sans secret, deux clés de test désactivées', async () => {
    const before = kms.keys.size;
    const r = await run([service]);
    expect(r.err).toBe('');
    expect(r.code).toBe(EXIT.OK);
    expect(reportViolations(r.report!, service)).toEqual([]);
    expect(kms.keys.size).toBe(before + 2);
    for (const key of lastKeys()) {
      expect(key.enabled).toBe(false);
      expect(r.out).not.toContain(key.id);
    }
    expect(r.out).not.toContain('arn:aws');
    expect(step(r, 'desactivation-cle')?.ok).toBe(true);
  });

  it('empreinte et kid tronqués à 16 caractères, jamais entiers', async () => {
    const r = await run([service]);
    const evidence = r.report!.evidence!;
    expect(Object.keys(evidence).sort()).toEqual(['certificat-sha256', 'kid']);
    for (const value of Object.values(evidence)) expect(value).toHaveLength(EVIDENCE_MAX_LENGTH);
    expect(evidence['certificat-sha256']).toMatch(/^[0-9a-f]{16}$/);
    expect(JSON.stringify(r.report)).not.toMatch(/[0-9a-f]{20,}/);
  });

  it('refus en production : code 3, rien sur la sortie, aucun appel KMS', async () => {
    const before = kms.calls.length;
    const r = await run([service], { NODE_ENV: 'production' });
    expect(r.code).toBe(EXIT.PRODUCTION);
    expect(r.out).toBe('');
    expect(r.err).toContain('NODE_ENV=production');
    expect(kms.calls.length).toBe(before);
  });

  it('une étape en échec saute les suivantes, les clés restent désactivées', async () => {
    kms.forceNext('CreateKey', { status: 400, type: 'AccessDeniedException' });
    const r = await run([service]);
    expect(r.code).toBe(EXIT.FAILED);
    expect(step(r, 'creation-cle-autorite')?.ok).toBe(false);
    for (const name of ['materiel-public', 'construction-service', 'concordance'])
      expect(step(r, name)).toMatchObject({ ok: false, reason: 'sautee' });
    expect(step(r, 'desactivation-cle')?.ok).toBe(true);
  });

  it('la clé de test est désactivée même si la signature échoue', async () => {
    const before = kms.keys.size;
    kms.forceNext('Sign', { status: 400, type: 'AccessDeniedException' });
    const r = await run([service]);
    expect(r.code).toBe(EXIT.FAILED);
    expect(step(r, 'materiel-public')?.ok).toBe(false);
    expect(kms.keys.size).toBe(before + 2);
    for (const key of lastKeys()) expect(key.enabled).toBe(false);
    expect(step(r, 'desactivation-cle')?.ok).toBe(true);
  });

  it('une clé qui ne se désactive pas est signalée (cle-restee-active)', async () => {
    kms.forceNext('DisableKey', { status: 400, type: 'KMSInvalidStateException' });
    const r = await run([service]);
    expect(step(r, 'desactivation-cle')).toMatchObject({ ok: false, reason: 'cle-restee-active' });
    expect(r.code).toBe(EXIT.FAILED);
  });
});

describe('essai : étapes propres à chaque service', () => {
  it('device-ca : émission puis vérification contre l’autorité', async () => {
    const r = await run(['device-ca']);
    expect(r.report!.steps.map((s) => s.name)).toEqual([
      'construction',
      'creation-cle-autorite',
      'creation-cle-jetons',
      'materiel-public',
      'construction-service',
      'concordance',
      'emission',
      'verification',
      'desactivation-cle',
    ]);
  });

  it('device-token-signer : un jeton altéré est refusé (étape de rejet)', async () => {
    const r = await run(['device-token-signer']);
    expect(r.report!.steps.map((s) => s.name)).toEqual([
      'construction',
      'creation-cle-autorite',
      'creation-cle-jetons',
      'materiel-public',
      'construction-service',
      'concordance',
      'signature',
      'verification',
      'rejet-altere',
      'desactivation-cle',
    ]);
    expect(step(r, 'rejet-altere')?.ok).toBe(true);
  });
});

describe('essai : sources', () => {
  // Décision A (liste fermée de `verification-keys.spec.ts`) : le fichier d'essai n'est atteint par aucune racine de
  // processus, car aucun fichier de `src/` hors de `external-services/trial/` n'importe quoi que ce soit du dossier.
  const SRC_ROOT = join(__dirname, '../../../../src');
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
    );
  const outsideImporters = (extra: Array<{ path: string; text: string }> = []): string[] =>
    [
      ...walk(SRC_ROOT).map((p) => ({
        path: p.slice(SRC_ROOT.length + 1),
        text: readFileSync(p, 'utf8'),
      })),
      ...extra,
    ]
      .filter((f) => !f.path.startsWith('external-services/trial/'))
      .filter((f) => /from\s+'[^']*external-services\/trial\/|from\s+'\.\/trial\//.test(f.text))
      .map((f) => f.path);

  it('aucun fichier hors du dossier d’essai ne l’importe (donc aucune racine de processus ne l’atteint)', () => {
    expect(outsideImporters()).toEqual([]);
    // Contrôle : un import depuis un module de processus serait attrapé.
    expect(
      outsideImporters([
        {
          path: 'processes/public.module.ts',
          text: "import { x } from '../external-services/trial/device-keys-trial';",
        },
      ]),
    ).toEqual(['processes/public.module.ts']);
  });

  it('la commande refuse NODE_ENV=production avant de monter le module (aucun appel KMS)', () => {
    const main = readFileSync(join(SRC, 'main.ts'), 'utf8');
    expect(main.indexOf('NODE_ENV')).toBeGreaterThan(-1);
    expect(main.indexOf('NODE_ENV')).toBeLessThan(main.indexOf('runTrial('));
  });

  it('le dossier d’essai ne nomme aucune fabrique du signataire lié ni de port de signature', () => {
    for (const name of readdirSync(SRC)) {
      const source = readFileSync(join(SRC, name), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');
      expect(source).not.toMatch(
        /\b(createDeviceKeysParts|createDeviceSigningKeys|buildDeviceKeysRuntime|createDeviceSigningKms|bindDeviceSigningKeys)\b/,
      );
      expect(source).not.toMatch(/new (KmsDeviceCa|KmsTokenSigner)\(/);
    }
  });
});
