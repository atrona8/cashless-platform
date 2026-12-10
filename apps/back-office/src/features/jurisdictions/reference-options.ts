// Listes de référence des champs à valeur connue (pays, devise, fuseau) : libellés selon la langue de l'interface.
import type { ComboboxOption } from '@/components/ui/combobox';

/** Codes ISO 3166-1 alpha-2 (liste du contrat : `^[A-Z]{2}$`, validée côté API). */
export const ISO_COUNTRIES: readonly string[] = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO ' +
  'JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR ' +
  'MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO ' +
  'RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV ' +
  'TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ');

function displayName(locale: string, type: 'region' | 'currency', code: string): string {
  try {
    return new Intl.DisplayNames([locale], { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

const sorter = (locale: string) => new Intl.Collator(locale, { sensitivity: 'base' });

/** Pays : `Nom · code`, triés par nom dans la langue de l'interface. */
export function countryOptions(locale: string, only?: readonly string[]): ComboboxOption[] {
  const c = sorter(locale);
  return (only ?? ISO_COUNTRIES)
    .map((code) => ({ value: code, label: displayName(locale, 'region', code), hint: code }))
    .sort((a, b) => c.compare(a.label, b.label));
}

export function currencyOptions(locale: string): ComboboxOption[] {
  const codes = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.(
    'currency',
  ) ?? ['EUR', 'USD', 'XOF', 'XAF', 'GBP', 'CHF', 'MAD', 'DZD', 'TND'];
  const c = sorter(locale);
  return codes
    .map((code) => ({ value: code, label: displayName(locale, 'currency', code), hint: code }))
    .sort((a, b) => c.compare(a.label, b.label));
}

export function timezoneOptions(): ComboboxOption[] {
  const zones = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.(
    'timeZone',
  ) ?? ['UTC', 'Europe/Paris', 'Africa/Dakar', 'Africa/Abidjan'];
  const all = zones.includes('UTC') ? zones : ['UTC', ...zones];
  return all.map((z) => ({ value: z, label: z }));
}
