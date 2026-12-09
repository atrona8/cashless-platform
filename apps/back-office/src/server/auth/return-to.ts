// Sécurité : `returnTo` n'accepte qu'un chemin relatif du site (pas de redirection ouverte, pas de boucle).
// À faire relire par une personne.

import { LOCALE_PREFIX, isLocale, type Locale } from '@/lib/i18n/locales';

const MAX_LENGTH = 512;
// eslint-disable-next-line no-control-regex -- on refuse justement les caractères de contrôle
const CONTROL = /[\u0000-\u001f\u007f]/;

function isForbiddenPath(pathname: string): boolean {
  return (
    /^\/(auth|api)(\/|$)/.test(pathname) ||
    /^\/(fr|en|es|it|pt)\/login(\/|$)/.test(pathname) ||
    pathname.startsWith('//') ||
    pathname.includes('\\')
  );
}

export function safeReturnTo(value: string | null, locale: Locale): string {
  const fallback = `/${locale}`;
  if (!value || value.length > MAX_LENGTH) return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (CONTROL.test(value) || value.includes('\\')) return fallback;

  let parsed: URL;
  let decoded: string;
  try {
    parsed = new URL(value, 'http://bo.invalid');
    decoded = decodeURIComponent(parsed.pathname);
  } catch {
    return fallback;
  }
  if (parsed.origin !== 'http://bo.invalid') return fallback;
  // Variantes encodées (`/%2F%2Fevil.com`, `/%5Cevil.com`, `/%61uth/…`) : on juge aussi la forme décodée.
  if (CONTROL.test(decoded) || isForbiddenPath(parsed.pathname) || isForbiddenPath(decoded)) {
    return fallback;
  }
  return value;
}

/**
 * Langue choisie sur la page de connexion (claim `locale` de l'id_token vérifié) appliquée au chemin de retour déjà
 * validé par `safeReturnTo`. Seule une langue de la liste fermée remplace le préfixe ; tout le reste du chemin est
 * gardé tel quel. Claim absent, inconnu ou chemin sans préfixe de langue : chemin inchangé.
 */
export function withLoginLocale(returnTo: string, claim: unknown): string {
  if (typeof claim !== 'string') return returnTo;
  const tag = claim.toLowerCase().split(/[-_]/)[0] ?? '';
  if (!isLocale(tag) || !LOCALE_PREFIX.test(returnTo)) return returnTo;
  return returnTo.replace(LOCALE_PREFIX, `/${tag}`);
}
