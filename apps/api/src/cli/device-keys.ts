// Commande d'exploitation `device-keys` (mission 12b-2, WP07 ; FR-013, C-002, SC-004, interfaces.md §10) :
//   create-ca --out <pem> [--validity-days N]   crée la clé de l'autorité dans KMS et son certificat auto-signé
//   create-token-key --jwks <fichier>            crée une clé de jetons dans KMS et l'ajoute au JWKS public
// Aucune clé privée n'existe hors de KMS : le fichier écrit est un certificat ou un JWKS public, jamais autre chose.
//
// EXEMPTION NOMMÉE de la borne C-006 (décision du porteur du 30/11/2026, option A ; test d'architecture) : ce fichier
// nomme une fabrique du signataire lié. Il le peut parce que (1) aucune racine de processus ne l'atteint, (2) il refuse
// de tourner si `NODE_ENV=production`, (3) il ne signe qu'avec la clé qu'il vient de créer (signataire lié à elle seule).
//
// Codes de sortie : 0 succès ; 1 échec ; 2 arguments ou réglages invalides ; 3 production.
// Jamais d'état muet : si la clé est créée et que la suite échoue, la commande le dit, désactive la clé et, si elle ne
// le peut pas, affiche la référence de la clé à désactiver à la main.
import 'reflect-metadata';
import { createHash, createPublicKey, randomBytes } from 'node:crypto';
import {
  closeSync,
  existsSync,
  fchmodSync,
  fsyncSync,
  linkSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { calculateJwkThumbprint, type JWK } from 'jose';
import { loadConfig, type AppConfig } from '../config/config';
import { createSelfSignedAuthority } from '../device-ca/device-ca.port';
import {
  bindDeviceSigningKeys,
  DeviceKeysState,
  type DeviceSigningKeys,
  type SigningKms,
} from '../device-keys/device-signing-keys';
import { MAX_DEVICE_KEY_ENTRIES, readTokenJwks } from '../device-keys/public-keys';
import { createDeviceSigningKms, createKms } from '../kms/kms.module';
import type { KeyAdminPort } from '../kms/kms.ports';

export const EXIT = { OK: 0, FAILED: 1, USAGE: 2, PRODUCTION: 3 } as const;

export const DEFAULT_VALIDITY_DAYS = 1825;
export const MAX_VALIDITY_DAYS = 3650;
const COMMON_NAME = 'Cashless device authority';

export type Parsed =
  | { command: 'create-ca'; out: string; validityDays: number }
  | { command: 'create-token-key'; jwks: string };

/** Les messages nomment un argument, jamais sa valeur. */
export function parseArgs(argv: readonly string[]): Parsed | { error: string } {
  const [command, ...rest] = argv;
  if (command !== 'create-ca' && command !== 'create-token-key')
    return { error: 'commande obligatoire ; attendues : create-ca, create-token-key' };
  const allowed = command === 'create-ca' ? ['--out', '--validity-days'] : ['--jwks'];
  const found = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i]!;
    const value = rest[i + 1];
    if (!allowed.includes(flag)) return { error: 'argument inconnu' };
    if (value === undefined || value.startsWith('--') || found.has(flag))
      return { error: `argument ${flag} sans valeur ou répété` };
    found.set(flag, value);
  }
  if (command === 'create-token-key') {
    const jwks = found.get('--jwks');
    return jwks ? { command, jwks } : { error: 'argument --jwks obligatoire' };
  }
  const out = found.get('--out');
  if (!out) return { error: 'argument --out obligatoire' };
  const days = found.get('--validity-days');
  if (days !== undefined && !/^[0-9]{1,4}$/.test(days))
    return { error: '--validity-days : entier de 1 à 3650' };
  const validityDays = days === undefined ? DEFAULT_VALIDITY_DAYS : Number(days);
  if (validityDays < 1 || validityDays > MAX_VALIDITY_DAYS)
    return { error: '--validity-days : entier de 1 à 3650' };
  return { command, out, validityDays };
}

export interface Io {
  out(text: string): void;
  err(text: string): void;
}

/** Dépendances substituables en test (`FakeKms`, faux serveur KMS). Par défaut : construites depuis la configuration. */
export interface Deps {
  config?: AppConfig;
  keyAdmin?: KeyAdminPort;
  /** Signataire de clés brut ; la commande le lie à la seule clé créée avant toute signature. */
  signingKms?: SigningKms;
  now?: () => Date;
}

class UsageError extends Error {}

/** Écrit un fichier neuf (`wx`, 0600), synchronisé. Jamais d'écrasement ; supprimé si l'écriture échoue. */
function writeNewFile(path: string, content: string): void {
  const fd = openSync(path, 'wx', 0o600);
  try {
    fchmodSync(fd, 0o600);
    writeSync(fd, content);
    fsyncSync(fd);
  } catch (error) {
    closeSync(fd);
    removeQuietly(path);
    throw error;
  }
  closeSync(fd);
}

function removeQuietly(path: string): void {
  try {
    unlinkSync(path);
  } catch {
    // déjà absent
  }
}

/** Remplacement atomique : fichier temporaire du même dossier, `fsync`, renommage. */
function replaceAtomically(path: string, content: string): void {
  const temp = join(dirname(path), `.device-keys-${randomBytes(6).toString('hex')}.tmp`);
  writeNewFile(temp, content);
  try {
    renameSync(temp, path);
  } catch (error) {
    removeQuietly(temp);
    throw error;
  }
}

/** Création d'un fichier neuf, atomique : le contenu est complet ou le fichier n'existe pas (échoue s'il existe). */
function createAtomically(path: string, content: string): void {
  const temp = join(dirname(path), `.device-keys-${randomBytes(6).toString('hex')}.tmp`);
  writeNewFile(temp, content);
  try {
    linkSync(temp, path);
  } finally {
    removeQuietly(temp);
  }
}

function fileCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^E[A-Z]+$/.test(code) ? code : undefined;
}

/** La clé est créée et la suite a échoué : désactivation, ou à défaut référence à désactiver à la main. */
async function abandonKey(keyAdmin: KeyAdminPort, ref: string, io: Io): Promise<void> {
  try {
    await keyAdmin.disableKey(ref);
    io.err('device-keys : échec ; la clé créée a été désactivée, aucun fichier n’a été écrit\n');
  } catch {
    io.err(
      'device-keys : échec ; la clé créée n’a PAS pu être désactivée, à désactiver à la main ' +
        `dans KMS : ${ref}\n`,
    );
  }
}

/** Signataire lié à la SEULE clé créée : les deux usages pointent la même référence, aucune autre n'est atteignable. */
function signerBoundTo(ref: string, kms: SigningKms, timeoutMs: number): DeviceSigningKeys {
  return bindDeviceSigningKeys({
    kms,
    refs: { ca: ref, token: ref },
    timeoutMs,
    state: new DeviceKeysState('READY'),
    isFake: false,
    classify: () => 'other',
    onKeyError: () => undefined,
  });
}

async function createCa(
  args: Extract<Parsed, { command: 'create-ca' }>,
  config: AppConfig,
  deps: Required<Pick<Deps, 'keyAdmin' | 'signingKms' | 'now'>>,
  io: Io,
): Promise<number> {
  if (args.validityDays <= config.deviceCertValidityDays) {
    io.err('device-keys : --validity-days doit dépasser DEVICE_CERT_VALIDITY_DAYS\n');
    return EXIT.USAGE;
  }
  if (existsSync(args.out)) {
    io.err('device-keys : le fichier --out existe déjà ; il n’est jamais écrasé\n');
    return EXIT.FAILED;
  }
  const ref = await deps.keyAdmin.createKey('ECC_NIST_P256');
  try {
    const spki = await deps.keyAdmin.publicKey(ref);
    const signer = signerBoundTo(ref, deps.signingKms, config.deviceKeysKmsTimeoutMs);
    const now = deps.now();
    const cert = await createSelfSignedAuthority(
      (tbs) => signer.sign('ca', tbs),
      spki,
      COMMON_NAME,
      new Date(now.getTime() + args.validityDays * 86_400_000),
      now,
    );
    const sha256 = createHash('sha256').update(Buffer.from(cert.rawData)).digest('hex');
    // Écrit avant tout affichage : si l'écriture échoue, la clé est désactivée (le `catch` ci-dessous).
    writeNewFile(args.out, cert.toString('pem') + '\n');
    io.out(
      `Clé de l'autorité créée.\nDEVICE_CA_KEY_REF=${ref}\nDEVICE_CA_ACTIVE_CERT_SHA256=${sha256}\n` +
        'Certificat écrit dans le fichier --out (à ajouter au faisceau DEVICE_CA_CERT_FILE).\n',
    );
    return EXIT.OK;
  } catch (error) {
    await abandonKey(deps.keyAdmin, ref, io);
    if (fileCode(error) !== undefined) io.err('device-keys : fichier de sortie inutilisable\n');
    return EXIT.FAILED;
  }
}

/** Lit le JWKS existant et le valide ; rend ses `kid`. Le JWKS doit être lisible par `readTokenJwks`. */
function existingKids(path: string): string[] {
  let document: { keys?: Array<{ kid?: unknown }> };
  try {
    document = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new UsageError('--jwks : fichier existant illisible ou JSON invalide');
  }
  const first = document.keys?.[0]?.kid;
  if (typeof first !== 'string') throw new UsageError('--jwks : fichier existant invalide');
  try {
    // N'importe quelle entrée sert d'active ici : le choix de l'active est celui de DEVICE_TOKEN_ACTIVE_KID.
    return readTokenJwks(path, first).map((entry) => entry.kid);
  } catch {
    throw new UsageError('--jwks : fichier existant invalide (voir DEVICE_TOKEN_PUBLIC_KEYS_FILE)');
  }
}

async function createTokenKey(
  args: Extract<Parsed, { command: 'create-token-key' }>,
  deps: Required<Pick<Deps, 'keyAdmin'>>,
  io: Io,
): Promise<number> {
  const exists = existsSync(args.jwks);
  const kids = exists ? existingKids(args.jwks) : [];
  if (kids.length >= MAX_DEVICE_KEY_ENTRIES) {
    io.err(
      `device-keys : le JWKS compte déjà ${MAX_DEVICE_KEY_ENTRIES} clés, aucune n'est créée\n`,
    );
    return EXIT.FAILED;
  }
  const ref = await deps.keyAdmin.createKey('ECC_NIST_P256');
  try {
    const spki = await deps.keyAdmin.publicKey(ref);
    const exported = createPublicKey({ key: spki, format: 'der', type: 'spki' }).export({
      format: 'jwk',
    });
    const jwk: JWK = { kty: 'EC', crv: 'P-256', x: exported.x!, y: exported.y! };
    const kid = await calculateJwkThumbprint(jwk, 'sha256');
    if (kids.includes(kid)) throw new Error('kid déjà présent');
    const entry = { ...jwk, kid, alg: 'ES256', use: 'sig' };
    const previous = exists
      ? (JSON.parse(readFileSync(args.jwks, 'utf8')) as { keys: unknown[] })
      : null;
    const content = `${JSON.stringify({ keys: [...(previous?.keys ?? []), entry] }, null, 2)}\n`;
    if (exists) replaceAtomically(args.jwks, content);
    else createAtomically(args.jwks, content);
    io.out(
      `Clé de jetons créée.\nDEVICE_TOKEN_KEY_REF=${ref}\nDEVICE_TOKEN_ACTIVE_KID=${kid}\n` +
        'Clé publique ajoutée au fichier --jwks.\n',
    );
    return EXIT.OK;
  } catch (error) {
    await abandonKey(deps.keyAdmin, ref, io);
    if (fileCode(error) !== undefined) io.err('device-keys : fichier --jwks inutilisable\n');
    return EXIT.FAILED;
  }
}

/** Point d'entrée testable : rend le code de sortie. */
export async function main(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  io: Io,
  deps: Deps = {},
): Promise<number> {
  // Refus avant toute lecture de réglage, tout appel à KMS : la commande ne tourne jamais en production.
  if ((env.NODE_ENV ?? '').trim().toLowerCase() === 'production') {
    io.err('device-keys refusé : NODE_ENV=production\n');
    return EXIT.PRODUCTION;
  }
  const args = parseArgs(argv);
  if ('error' in args) {
    io.err(`device-keys : ${args.error}\n`);
    return EXIT.USAGE;
  }
  let config: AppConfig;
  try {
    config = deps.config ?? loadConfig(env);
  } catch {
    io.err('device-keys : réglages invalides\n');
    return EXIT.USAGE;
  }
  if (config.production) {
    io.err('device-keys refusé : configuration de production\n');
    return EXIT.PRODUCTION;
  }
  try {
    const keyAdmin = deps.keyAdmin ?? (createKms(config, ['keyAdmin']) as KeyAdminPort);
    if (args.command === 'create-token-key') return await createTokenKey(args, { keyAdmin }, io);
    return await createCa(
      args,
      config,
      {
        keyAdmin,
        signingKms: deps.signingKms ?? createDeviceSigningKms(config),
        now: deps.now ?? (() => new Date()),
      },
      io,
    );
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(`device-keys : ${error.message}\n`);
      return EXIT.USAGE;
    }
    io.err('device-keys : échec ; aucune clé n’a été créée par cette commande\n');
    return EXIT.FAILED;
  }
}

if (require.main === module) {
  main(process.argv.slice(2), process.env, {
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
  }).then(
    (code) => {
      process.exitCode = code;
    },
    () => {
      process.stderr.write('device-keys : échec inattendu\n');
      process.exitCode = EXIT.FAILED;
    },
  );
}
