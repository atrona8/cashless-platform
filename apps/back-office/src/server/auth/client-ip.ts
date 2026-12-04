// Sécurité : adresse du client pour le plafond de connexions en cours (R-05). Pur, sans configuration.
// `hops = 0` (défaut) : `X-Forwarded-For` est IGNORÉ quel que soit son contenu (un client peut le forger) ;
// l'adresse vient de `x-real-ip`, HORS PRODUCTION SEULEMENT (forgeable sans proxy ; un route handler Next ne voit
// pas le socket). En production, `hops` ≥ 1 est imposé au démarrage et `x-real-ip` n'est jamais cru. `hops = n > 0` : le n-ième
// élément en partant de la droite de `X-Forwarded-For` ; liste plus courte → repli sur `x-real-ip`, jamais sur
// l'élément de gauche (falsifiable). Valeur illisible → 'unknown' (compte comme une adresse). À faire relire par
// une personne.
import { isIP } from 'node:net';

export const UNKNOWN_IP = 'unknown';
const MAX_HEADER_LENGTH = 2048;
const MAX_IP_LENGTH = 45;

/** Forme unique d'une adresse : IPv6 compressée en minuscules, IPv4-mappée ramenée en IPv4 ; sinon undefined. */
export function normalizeIp(raw: string): string | undefined {
  const value = raw.trim();
  if (value.length === 0 || value.length > MAX_IP_LENGTH) return undefined;
  const kind = isIP(value);
  if (kind === 4) return value.split('.').map(Number).join('.');
  if (kind !== 6) return undefined;
  let host: string;
  try {
    host = new URL(`http://[${value}]/`).hostname.slice(1, -1).toLowerCase();
  } catch {
    return undefined;
  }
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(host);
  if (dotted?.[1]) return dotted[1];
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
  if (hex?.[1] && hex[2]) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return host;
}

// En production, `x-real-ip` n'est jamais cru (décision du porteur, 04/12/2026) : le démarrage exige déjà
// `BO_TRUSTED_PROXY_HOPS` ≥ 1 ; un `X-Forwarded-For` absent ou trop court donne 'unknown'. `BO_ENV` est lu
// tel quel : la configuration n'admet que la valeur exacte `production`.
const isProduction = (): boolean => process.env.BO_ENV === 'production';

function socketAddress(request: Request): string {
  if (isProduction()) return UNKNOWN_IP;
  const real = request.headers.get('x-real-ip');
  if (real === null || real.length > MAX_HEADER_LENGTH) return UNKNOWN_IP;
  return normalizeIp(real) ?? UNKNOWN_IP;
}

export function clientIp(request: Request, hops: number): string {
  if (!Number.isInteger(hops) || hops <= 0) return socketAddress(request);
  const header = request.headers.get('x-forwarded-for');
  if (header === null || header.length > MAX_HEADER_LENGTH) return socketAddress(request);
  const parts = header.split(',');
  if (parts.length < hops) return socketAddress(request);
  const picked = parts[parts.length - hops];
  return (picked === undefined ? undefined : normalizeIp(picked)) ?? UNKNOWN_IP;
}
