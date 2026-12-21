// Paramètres des graphes d'un événement (mission 14o). Les jours sont ceux du fuseau de l'événement : `from` et `to` sont
// des dates sans heure, converties en instants par la base. Un paramètre mal formé est refusé en `422`.
import { ProblemException } from '../errors/problem';

export type Period = 'TODAY' | 'EVENT' | 'DATES';
export type Granularity = 'HOUR' | 'DAY';

export interface PeriodQuery {
  period?: string;
  from?: string;
  to?: string;
}
export interface ActivityQuery extends PeriodQuery {
  granularity?: string;
  merchant_id?: string;
}

export interface PeriodFilter {
  period: Period;
  from: string | null;
  to: string | null;
}

export const MAX_DAYS = 366;
/** Pas automatique : à l'heure jusqu'à ce nombre de jours. */
export const AUTO_HOUR_DAYS = 3;
/** Au-delà, `HOUR` est rendu au jour (plus de 336 barres ne se lisent pas). */
export const MAX_HOUR_DAYS = 14;

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const invalid = (detail: string): ProblemException =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });

const text = (value: unknown, name: string): string | null => {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string') throw invalid(`${name} : une seule valeur attendue.`);
  return value;
};

function day(value: unknown, name: string): string | null {
  const v = text(value, name);
  if (v === null) return null;
  // Aller-retour : `2026-02-30` déborderait sur mars ; l'année 0 n'existe pas en base.
  const t = DATE.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN;
  if (Number.isNaN(t) || v < '1970-01-01' || new Date(t).toISOString().slice(0, 10) !== v)
    throw invalid(`${name} : date AAAA-MM-JJ attendue.`);
  return v;
}

/** Nombre de jours de `from` à `to`, les deux compris. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;

export function parsePeriod(query: PeriodQuery): PeriodFilter {
  const period = text(query.period, 'period') ?? 'EVENT';
  const from = day(query.from, 'from');
  const to = day(query.to, 'to');
  if (period !== 'TODAY' && period !== 'EVENT' && period !== 'DATES')
    throw invalid('period : TODAY, EVENT ou DATES attendu.');
  if (period !== 'DATES') {
    if (from !== null || to !== null) throw invalid('from et to : avec period=DATES seulement.');
    return { period, from: null, to: null };
  }
  if (from === null || to === null) throw invalid('from et to : obligatoires avec period=DATES.');
  const days = daysBetween(from, to);
  if (days < 1) throw invalid('to : ne doit pas précéder from.');
  if (days > MAX_DAYS) throw invalid(`Période de ${MAX_DAYS} jours au plus.`);
  return { period, from, to };
}

export function parseGranularity(value: unknown): Granularity | null {
  const v = text(value, 'granularity');
  if (v !== null && v !== 'HOUR' && v !== 'DAY')
    throw invalid('granularity : HOUR ou DAY attendu.');
  return v;
}

export function parseMerchantId(value: unknown): string | null {
  const v = text(value, 'merchant_id');
  if (v !== null && !UUID.test(v)) throw invalid('merchant_id : identifiant (uuid) attendu.');
  return v === null ? null : v.toLowerCase();
}

/** Pas réel selon le nombre de jours couverts. */
export function granularityFor(asked: Granularity | null, days: number): Granularity {
  if (asked === 'DAY') return 'DAY';
  return days <= (asked === 'HOUR' ? MAX_HOUR_DAYS : AUTO_HOUR_DAYS) ? 'HOUR' : 'DAY';
}

/** Débuts de pas du premier jour au dernier (heure locale, sans décalage) : `AAAA-MM-JJTHH:00`. */
export function bucketStarts(from: string, to: string, granularity: Granularity): string[] {
  const step = granularity === 'HOUR' ? DAY_MS / 24 : DAY_MS;
  const end = Date.parse(`${to}T00:00:00Z`) + DAY_MS;
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t < end; t += step)
    out.push(`${new Date(t).toISOString().slice(0, 13)}:00`);
  return out;
}
