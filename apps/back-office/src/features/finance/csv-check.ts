// Contrôles purs du formulaire d'import d'un relevé (confort : le relais et l'API refusent aussi).
// Le contenu du CSV n'est jamais réécrit : il est transmis tel quel ou refusé.

/** Taille maximale du corps CSV (1 Mio, R-07). */
export const CSV_MAX_BYTES = 1_048_576;
export const CSV_HEADER = 'external_ref;value_date;amount;currency';
export const SOURCE_MAX = 64;

export type CsvProblem = 'empty' | 'tooLarge' | 'badHeader' | 'noData';

/** `undefined` si le CSV est acceptable. Compte les octets UTF-8, pas les caractères. */
export function checkCsv(text: string): CsvProblem | undefined {
  if (text.trim().length === 0) return 'empty';
  if (new Blob([text]).size > CSV_MAX_BYTES) return 'tooLarge';
  const lines = text.split(/\r?\n/);
  if (lines[0] !== CSV_HEADER) return 'badHeader';
  if (!lines.slice(1).some((l) => l.trim().length > 0)) return 'noData';
  return undefined;
}

/** Entier signé en unités mineures : ni décimales, ni texte, ni virgule. */
export function parseClosingBalance(raw: string): number | undefined {
  const s = raw.trim();
  if (!/^-?\d+$/.test(s)) return undefined;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : undefined;
}

/** `AAAA-MM-JJ`, date réelle du calendrier, pas dans le futur (`today` au même format, UTC). */
export function checkStatementDate(raw: string, today: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return false;
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw) return false;
  return raw <= today;
}

export function checkSource(raw: string): boolean {
  const s = raw.trim();
  return s.length >= 1 && s.length <= SOURCE_MAX;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(raw: string): boolean {
  return UUID.test(raw.trim());
}
