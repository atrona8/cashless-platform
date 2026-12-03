import type { Locale } from '@/lib/i18n';

const NBSP = ' ';
const INTL_LOCALE: Record<Locale, string> = { fr: 'fr-SN', en: 'en-GB' };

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
  }).format(value);
}

/** Les UV sont des unités entières du contrat. */
export function formatUv(minor: number, locale: Locale): string {
  return `${formatNumber(minor, 0, locale)}${NBSP}UV`;
}

/** Unités mineures du contrat ; décimales selon la devise ; XOF → « FCFA ». */
export function formatMoney(minor: number, currency: string, locale: Locale): string {
  const digits = fractionDigits(currency, locale);
  const major = digits === 0 ? minor : minor / 10 ** digits;
  if (currency === 'XOF') return `${formatNumber(major, digits, locale)}${NBSP}FCFA`;
  return new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency }).format(major);
}

/**
 * UTC → fuseau de l'événement. Sans fuseau : celui du navigateur, avec son nom affiché.
 */
export function formatDateTime(iso: string, timeZone: string | undefined, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...(timeZone ? { timeZone } : { timeZoneName: 'short' }),
  }).format(new Date(iso));
}
