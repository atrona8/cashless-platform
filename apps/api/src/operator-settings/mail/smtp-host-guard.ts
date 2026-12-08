// Garde anti-SSRF de l'essai SMTP (WP05 ; interfaces.md §5, research R6). Le nom du serveur est résolu une fois
// (`dns.lookup(host, { all: true })`) ; si UNE seule des adresses est privée, de bouclage, de lien local, partagée
// (CGNAT), multidiffusion, réservée ou non spécifiée, l'essai est refusé (`422 SMTP_HOST_NOT_ALLOWED`) avant toute
// connexion. La première adresse admise est rendue : l'appelant se connecte à CETTE adresse (jamais de seconde
// résolution : pas de rebond DNS), en gardant le nom pour le SNI. Une adresse IP littérale suit le même contrôle
// (le résolveur la rend telle quelle ; les formes décimales, octales ou hexadécimales sont résolues par `getaddrinfo`
// puis contrôlées sur le résultat). IPv4 mappée, NAT64 et 6to4 : l'IPv4 embarquée est contrôlée. À faire relire par
// une personne.
import { lookup, type LookupAddress } from 'node:dns';
import { BlockList, isIP } from 'node:net';
import { ProblemException } from '../../errors/problem';

/** Plages refusées (IPv4) : [réseau, bits]. Une constante, testée cas par cas. */
export const BLOCKED_IPV4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // non spécifiée, « ce réseau »
  ['10.0.0.0', 8], // privée
  ['100.64.0.0', 10], // partagée (CGNAT)
  ['127.0.0.0', 8], // bouclage
  ['169.254.0.0', 16], // lien local, métadonnées des nuages
  ['172.16.0.0', 12], // privée
  ['192.0.0.0', 24], // protocole IETF
  ['192.0.2.0', 24], // documentation
  ['192.168.0.0', 16], // privée
  ['198.18.0.0', 15], // essais de performance
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multidiffusion
  ['240.0.0.0', 4], // réservée, diffusion générale
];

/** Plages refusées (IPv6). */
export const BLOCKED_IPV6: ReadonlyArray<readonly [string, number]> = [
  ['::', 128], // non spécifiée
  ['::1', 128], // bouclage
  ['fc00::', 7], // locale unique (ULA)
  ['fe80::', 10], // lien local
  ['ff00::', 8], // multidiffusion
  ['2001:db8::', 32], // documentation
  ['2001::', 32], // Teredo
  ['100::', 64], // abandon (discard-only)
];

const blocklist = new BlockList();
for (const [net, bits] of BLOCKED_IPV4) blocklist.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of BLOCKED_IPV6) blocklist.addSubnet(net, bits, 'ipv6');

/** 16 octets d'une adresse IPv6 (forme compressée, IPv4 finale admises) ; `null` si illisible. */
function ipv6Bytes(address: string): Uint8Array | null {
  if (address.includes('%')) return null; // identifiant de zone : refusé
  let text = address;
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (dotted) {
    const parts = dotted[1]!.split('.').map(Number);
    if (parts.some((p) => !Number.isInteger(p) || p > 255)) return null;
    const hi = ((parts[0]! << 8) | parts[1]!).toString(16);
    const lo = ((parts[2]! << 8) | parts[3]!).toString(16);
    text = `${text.slice(0, -dotted[1]!.length)}${hi}:${lo}`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i += 1) {
    const group = groups[i]!;
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null;
    const value = parseInt(group, 16);
    bytes[2 * i] = value >> 8;
    bytes[2 * i + 1] = value & 0xff;
  }
  return bytes;
}

const dottedQuad = (b: Uint8Array, at: number): string =>
  `${b[at]}.${b[at + 1]}.${b[at + 2]}.${b[at + 3]}`;
const zeros = (b: Uint8Array, from: number, to: number): boolean =>
  b.subarray(from, to).every((x) => x === 0);

/** Vrai si l'adresse (IPv4 ou IPv6 littérale) est refusée ; toute adresse illisible est refusée. */
export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blocklist.check(address, 'ipv4');
  if (family !== 6) return true;
  const bytes = ipv6Bytes(address);
  if (!bytes) return true;
  if (blocklist.check(address, 'ipv6')) return true;
  // IPv4 mappée (::ffff:a.b.c.d) et compatible (::a.b.c.d) : l'IPv4 embarquée décide.
  if (zeros(bytes, 0, 10) && bytes[10] === 0xff && bytes[11] === 0xff)
    return blocklist.check(dottedQuad(bytes, 12), 'ipv4');
  if (zeros(bytes, 0, 12)) return blocklist.check(dottedQuad(bytes, 12), 'ipv4');
  // NAT64 (64:ff9b::/96) : l'IPv4 embarquée décide.
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    zeros(bytes, 4, 12)
  )
    return blocklist.check(dottedQuad(bytes, 12), 'ipv4');
  // 6to4 (2002::/16) : l'IPv4 embarquée (octets 2 à 5) décide.
  if (bytes[0] === 0x20 && bytes[1] === 0x02) return blocklist.check(dottedQuad(bytes, 2), 'ipv4');
  return false;
}

/** Résolveur : celui de `node:dns` ; remplaçable par les tests (résolveur simulé). */
export type HostResolver = (host: string) => Promise<ReadonlyArray<{ address: string }>>;

/** Jeton du résolveur (les essais d'intégration le remplacent : la garde réseau des tests interdit tout DNS externe). */
export const SMTP_HOST_RESOLVER = Symbol('SMTP_HOST_RESOLVER');

export const systemResolver: HostResolver = (host) =>
  new Promise<LookupAddress[]>((resolve, reject) =>
    lookup(host, { all: true, verbatim: true }, (error, addresses) =>
      error ? reject(error) : resolve(addresses),
    ),
  );

/** Le nom ne se résout pas (ou ne rend aucune adresse) : l'essai échoue en `CONNECTION_FAILED`, rien n'est envoyé. */
export class SmtpHostUnresolvableError extends Error {
  constructor() {
    super('SMTP_HOST_UNRESOLVABLE');
    this.name = 'SmtpHostUnresolvableError';
  }
}

/**
 * Première adresse admise de `host`. Refus `422 SMTP_HOST_NOT_ALLOWED` si UNE adresse rendue est refusée.
 * Un hôte entre crochets (`[::1]`) est refusé tel quel : il n'est pas un nom valide.
 */
export async function resolveAllowedSmtpAddress(
  host: string,
  resolver: HostResolver = systemResolver,
): Promise<string> {
  const refused = () => new ProblemException('SMTP_HOST_NOT_ALLOWED', { status: 422 });
  if (host.startsWith('[') || host.endsWith(']')) throw refused();
  let addresses: ReadonlyArray<{ address: string }>;
  try {
    addresses = await resolver(host);
  } catch {
    throw new SmtpHostUnresolvableError();
  }
  if (addresses.length === 0) throw new SmtpHostUnresolvableError();
  for (const { address } of addresses) if (isBlockedAddress(address)) throw refused();
  return addresses[0]!.address;
}
