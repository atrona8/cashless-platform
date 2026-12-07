// Sans 'use client' : utilisable par les composants serveur (layouts) comme par le client.
// Cinq langues (maquettes, GUIDE_IA_CODAGE §5.9) : français (défaut et repli), anglais, espagnol, italien, portugais.
export type Locale = 'fr' | 'en' | 'es' | 'it' | 'pt';
export const LOCALES: readonly Locale[] = ['fr', 'en', 'es', 'it', 'pt'];
export const DEFAULT_LOCALE: Locale = 'fr';

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Préfixe de langue d'un chemin (`/es/...`), avec ou sans suite. Source unique des expressions de chemin. */
export const LOCALE_PREFIX = /^\/(fr|en|es|it|pt)(?=\/|$)/;
export const LOCALE_PREFIX_STRICT = /^\/(fr|en|es|it|pt)(\/|$)/;

/** Langues que comprend l'API (`Accept-Language`) : les autres reçoivent le français. */
export type ApiLocale = 'fr' | 'en';
export function toApiLocale(locale: Locale): ApiLocale {
  return locale === 'en' ? 'en' : 'fr';
}

/** Première langue prise en charge d'un en-tête `Accept-Language`, sinon le français. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  for (const part of (header ?? '').split(',')) {
    const tag = part.split(';')[0]?.trim().toLowerCase().split('-')[0] ?? '';
    if (isLocale(tag)) return tag;
  }
  return DEFAULT_LOCALE;
}
