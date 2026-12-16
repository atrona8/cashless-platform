// UX-056 : législation et contrat se choisissent et se lisent par pays, version et date, jamais par identifiant.
import { formatDate } from '@/lib/format';
import type { Locale, TFunction } from '@/lib/i18n';

export interface JurisdictionRow {
  profile_id: string;
  country_code: string;
  version: number;
  valid_from?: string | null;
}
export interface ContractRow {
  contract_id: string;
  version: number;
  valid_from?: string | null;
}

/** « Sénégal · version 2 · depuis le 1 janvier 2026 ». */
export function jurisdictionLabel(j: JurisdictionRow, t: TFunction, locale: Locale): string {
  let country = j.country_code;
  try {
    country = new Intl.DisplayNames([locale], { type: 'region' }).of(j.country_code) ?? country;
  } catch {
    // Code pays inattendu : rendu tel quel.
  }
  return [country, ...versionParts(j, t, locale)].join(' · ');
}

export function contractLabel(c: ContractRow, t: TFunction, locale: Locale): string {
  return versionParts(c, t, locale).join(' · ');
}

function versionParts(
  row: { version: number; valid_from?: string | null },
  t: TFunction,
  locale: Locale,
): string[] {
  const parts = [t('choice.version', { n: row.version })];
  if (row.valid_from && !Number.isNaN(Date.parse(row.valid_from)))
    parts.push(t('choice.since', { date: formatDate(row.valid_from, 'UTC', locale) }));
  return parts;
}
