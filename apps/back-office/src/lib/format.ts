import type { Locale } from '@/lib/i18n';

const NBSP = '\u00a0';
const MINUS = '\u2212';
const INTL_LOCALE: Record<Locale, string> = {
  fr: 'fr-SN',
  en: 'en-GB',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-PT',
};

function fractionDigits(currency: string, locale: Locale): number {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: 'currency',
    currency,
  }).resolvedOptions().maximumFractionDigits!;
}

function formatNumber(value: number, digits: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    // Espagnol et portugais ne groupent pas les nombres à quatre chiffres par défaut : on groupe toujours.
    useGrouping: true,
  }).format(value);
}

/** Remplace le tiret ASCII d'un signe négatif par le vrai signe moins (U+2212). */
function withMinus(text: string): string {
  return text.replace(/-/g, MINUS);
}

/** Les UV sont des unités entières du contrat. */
export function formatUv(minor: number, locale: Locale): string {
  return withMinus(`${formatNumber(minor, 0, locale)}${NBSP}UV`);
}

/** Nom de la devise dans un libellé de saisie, comme `formatMoney` l'écrit. */
export const currencyUnit = (currency: string): string => (currency === 'XOF' ? 'FCFA' : currency);

/** Unités mineures du contrat ; décimales selon la devise ; XOF → « FCFA », négatif préfixé de U+2212. */
export function formatMoney(minor: number, currency: string, locale: Locale): string {
  const digits = fractionDigits(currency, locale);
  const major = digits === 0 ? minor : minor / 10 ** digits;
  if (currency === 'XOF') {
    const sign = major < 0 ? MINUS : '';
    return `${sign}${formatNumber(Math.abs(major), digits, locale)}${NBSP}FCFA`;
  }
  return withMinus(
    new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency }).format(major),
  );
}

function partsOf(date: Date, options: Intl.DateTimeFormatOptions, locale: Locale) {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat(INTL_LOCALE[locale], options).formatToParts(date)) {
    out[p.type] = p.value;
  }
  return out;
}

/**
 * UTC → fuseau de l'événement : « 4 déc., 10:12 » (« 4 Dec, 10:12 »), avec l'année si elle diffère de
 * l'année courante dans ce fuseau. Sans fuseau : celui du navigateur, avec son nom court affiché.
 */
/** Vrai si la chaîne se lit comme une date (une date invalide fait lever `Intl.DateTimeFormat.format`). */
export const isDate = (value: string): boolean => !Number.isNaN(new Date(value).getTime());

export function formatDateTime(iso: string, timeZone: string | undefined, locale: Locale): string {
  if (!isDate(iso)) return iso;
  const date = new Date(iso);
  const tz = timeZone ? { timeZone } : {};
  const p = partsOf(
    date,
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      ...(timeZone ? { timeZone } : { timeZoneName: 'short' }),
    },
    locale,
  );
  // « pt-PT » écrit le mois court en chiffres dès qu'un jour l'accompagne (« 2/03 ») : le mois est lu seul.
  const month = partsOf(date, { month: 'short', ...tz }, locale).month;
  const currentYear = partsOf(new Date(), { year: 'numeric', ...tz }, locale).year;
  const year = p.year !== currentYear ? ` ${p.year}` : '';
  const zone = p.timeZoneName ? ` ${p.timeZoneName}` : '';
  return `${p.day} ${month}${year}, ${p.hour}:${p.minute}${zone}`;
}

/** Date longue : « 4 décembre 2026 » (« 4 December 2026 »). */
/** Date seule ; une valeur qui n'est pas une date est rendue telle quelle (jamais d'exception d'affichage). */
export function formatDate(iso: string, timeZone: string | undefined, locale: Locale): string {
  if (!isDate(iso)) return iso;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}
