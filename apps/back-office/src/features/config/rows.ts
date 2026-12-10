// Modèle de saisie des réglages d'un niveau, guidé par le catalogue (R-05). Une ligne porte une clé et une valeur
// typée selon la nature de la clé ; une clé hors catalogue (données anciennes) est gardée telle quelle, non modifiable.
import { deepEqual, type Settings } from './diff';
import { catalogEntry, type CatalogEntry } from './settings-catalog';

export type RowError = 'valueInvalid' | 'outOfRange';

export interface Row {
  id: number;
  key: string;
  /**
   * Valeur en cours de saisie : chaîne pour un entier ou un montant (texte du champ ; montant en unités mineures),
   * valeur du contrat pour une énumération, un ensemble ou un booléen ; valeur brute pour une clé inconnue.
   */
  value: unknown;
  removed: boolean;
  /** Ligne ajoutée dans cette session. */
  isNew: boolean;
}

let seq = 0;
export const nextRowId = (): number => ++seq;

/** Valeur de saisie d'une valeur du contrat. */
function toInput(entry: CatalogEntry | undefined, value: unknown): unknown {
  if (!entry) return value;
  switch (entry.type.kind) {
    case 'int':
      return typeof value === 'number' ? String(value) : '';
    case 'amount':
      // Aucune devise connue à ces niveaux : unités mineures, telles que le contrat les porte.
      return typeof value === 'number' ? String(value) : '';
    default:
      return value;
  }
}

export function rowFromValue(key: string, value: unknown, isNew = false): Row {
  return { id: nextRowId(), key, value: toInput(catalogEntry(key), value), removed: false, isNew };
}

export function rowsFromSettings(settings: Settings): Row[] {
  return Object.entries(settings).map(([k, v]) => rowFromValue(k, v));
}

/** Nouvelle ligne : le défaut du catalogue, sinon une valeur de départ de la nature. */
export function newRowFor(entry: CatalogEntry): Row {
  const t = entry.type;
  const start: unknown =
    entry.default !== undefined
      ? entry.default
      : t.kind === 'enum'
        ? t.values[0]
        : t.kind === 'enumSet'
          ? []
          : t.kind === 'boolean'
            ? false
            : t.kind === 'int'
              ? t.min
              : '';
  return { ...rowFromValue(entry.key, start, true) };
}

export function parseValue(
  row: Pick<Row, 'key' | 'value'>,
): { ok: true; value: unknown } | { ok: false; error: RowError } {
  const entry = catalogEntry(row.key);
  if (!entry) return { ok: true, value: row.value };
  const bad = { ok: false, error: 'valueInvalid' } as const;
  const v = row.value;
  const t = entry.type;
  switch (t.kind) {
    case 'enum':
      return typeof v === 'string' && t.values.includes(v) ? { ok: true, value: v } : bad;
    case 'enumSet':
      return Array.isArray(v) && v.every((x) => typeof x === 'string' && t.values.includes(x))
        ? { ok: true, value: t.values.filter((x) => v.includes(x)) }
        : bad;
    case 'boolean':
      return typeof v === 'boolean' ? { ok: true, value: v } : bad;
    case 'int': {
      if (typeof v !== 'string' || !/^\d+$/.test(v.trim())) return bad;
      const n = Number(v.trim());
      return n >= t.min && n <= t.max ? { ok: true, value: n } : { ok: false, error: 'outOfRange' };
    }
    case 'amount': {
      // Entier ≥ 0 en unités mineures (chaîne de chiffres, jamais un flottant), entier sûr.
      const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : Number.NaN;
      return Number.isSafeInteger(n) ? { ok: true, value: n } : bad;
    }
  }
  return bad;
}

/** Erreurs de saisie des lignes non retirées et connues du catalogue. */
export function validateRows(rows: Row[]): Map<number, RowError> {
  const errors = new Map<number, RowError>();
  for (const r of rows) {
    if (r.removed || !catalogEntry(r.key)) continue;
    const p = parseValue(r);
    if (!p.ok) errors.set(r.id, p.error);
  }
  return errors;
}

/** Contenu complet du niveau (lignes non retirées), ou `null` si la saisie est invalide. */
export function buildSettings(rows: Row[]): Settings | null {
  if (validateRows(rows).size > 0) return null;
  // `fromEntries` crée des propriétés propres : une clé `__proto__` ne modifie aucun prototype.
  return Object.fromEntries(
    rows.filter((r) => !r.removed).map((r) => [r.key, (parseValue(r) as { value: unknown }).value]),
  );
}

/** Taille maximale du corps relayé (16 Kio, `interfaces.md` §4) : vérifiée avant l'envoi par confort. */
export const MAX_BODY_BYTES = 16 * 1024;

/** Taille UTF-8 du corps `{ settings }` (sans `TextEncoder`, absent de certains environnements de test). */
export function bodySize(settings: Settings): number {
  let n = 0;
  for (const ch of JSON.stringify({ settings })) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/**
 * Reprise des modifications de la personne sur une version plus récente (après un `409`) : les lignes qu'elle
 * n'a pas touchées prennent la valeur de la nouvelle version ; ses ajouts, modifications et retraits restent.
 */
export function rebaseRows(rows: Row[], oldBase: Settings, newBase: Settings): Row[] {
  const has = (o: Settings, k: string) => Object.prototype.hasOwnProperty.call(o, k);
  const out: Row[] = [];
  for (const r of rows) {
    if (r.isNew) {
      out.push(r);
      continue;
    }
    const parsed = parseValue(r);
    const touched = r.removed || !parsed.ok || !deepEqual(parsed.value, oldBase[r.key]);
    if (touched) out.push(r);
    else if (has(newBase, r.key)) out.push(rowFromValue(r.key, newBase[r.key]));
  }
  for (const [k, v] of Object.entries(newBase)) {
    if (!rows.some((r) => r.key === k)) out.push(rowFromValue(k, v));
  }
  return out;
}
