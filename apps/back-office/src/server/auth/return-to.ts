// Sécurité : `returnTo` n'accepte qu'un chemin relatif du site (pas de redirection ouverte, pas de boucle).
// À faire relire par une personne.

import type { Locale } from '@/lib/i18n/locales';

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
