// Lecture et validation des entrées des jours fermés (`listClosedDays`, `addClosedDay`, `removeClosedDay` ; mission
// 14i, WP05). Toute forme invalide répond 422 `VALIDATION_FAILED` (contrat), jamais 400. Liste fermée de champs :
// un champ inconnu est refusé (`additionalProperties: false`). Un seul des trois champs de date selon `kind`.
import { ProblemException } from '../../errors/problem';
import { isCountryCode } from './iso3166';

export type ClosedDayKind = 'WEEKLY' | 'FIXED' | 'DATED';

export interface ClosedDayInput {
  country_code: string;
  kind: ClosedDayKind;
  weekday: number | null;
  month_day: string | null;
  on_date: string | null;
  label: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const KINDS: readonly ClosedDayKind[] = ['WEEKLY', 'FIXED', 'DATED'];
const FIELDS = ['country_code', 'kind', 'weekday', 'month_day', 'on_date', 'label'];

const unprocessable = (detail: string): ProblemException =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });

// Jours par mois d'une année bissextile : le 29 février est un jour fixe permis (chaque année où il existe).
const MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function parseCountry(value: unknown): string {
  if (!isCountryCode(value)) throw unprocessable('country_code : code pays ISO 3166-1 attendu.');
  return value;
}

export function parseYear(raw: string | undefined, now: Date): number {
  if (raw === undefined) return now.getUTCFullYear();
  if (!/^\d{4}$/.test(raw)) throw unprocessable('year : entier de 2000 à 2100.');
  const year = Number(raw);
  if (year < 2000 || year > 2100) throw unprocessable('year : entier de 2000 à 2100.');
  return year;
}

export function parseClosedDayId(value: string): string | null {
  return UUID.test(value) ? value : null;
}

function realDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function parseClosedDayCreate(raw: unknown): ClosedDayInput {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw unprocessable('Corps JSON attendu.');
  const body = raw as Record<string, unknown>;
  const unknown = Object.keys(body).find((key) => !FIELDS.includes(key));
  if (unknown !== undefined) throw unprocessable(`${unknown} : champ inconnu.`);

  const country_code = parseCountry(body.country_code);
  const kind = body.kind;
  if (typeof kind !== 'string' || !KINDS.includes(kind as ClosedDayKind))
    throw unprocessable('kind : WEEKLY, FIXED ou DATED.');
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  if (label.length < 1 || label.length > 80)
    throw unprocessable('label : texte de 1 à 80 caractères.');

  const present = (name: string) => body[name] !== undefined;
  const only = (name: string) => {
    for (const other of ['weekday', 'month_day', 'on_date'])
      if (other !== name && present(other))
        throw unprocessable(`${other} : non permis pour kind ${String(kind)}.`);
  };
  let weekday: number | null = null;
  let month_day: string | null = null;
  let on_date: string | null = null;
  if (kind === 'WEEKLY') {
    only('weekday');
    const v = body.weekday;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 7)
      throw unprocessable('weekday : entier de 1 (lundi) à 7 (dimanche).');
    weekday = v;
  } else if (kind === 'FIXED') {
    only('month_day');
    const v = body.month_day;
    const m = typeof v === 'string' ? MONTH_DAY.exec(v) : null;
    if (typeof v !== 'string' || !m || Number(m[2]) > MONTH_LENGTHS[Number(m[1]) - 1]!)
      throw unprocessable('month_day : jour du calendrier au format MM-JJ.');
    month_day = v;
  } else {
    only('on_date');
    const v = body.on_date;
    if (typeof v !== 'string' || !realDate(v))
      throw unprocessable('on_date : date du calendrier au format AAAA-MM-JJ.');
    on_date = v;
  }
  return { country_code, kind: kind as ClosedDayKind, weekday, month_day, on_date, label };
}
