// Modèle de saisie de la table des réglages (R-08) : le contrat n'expose pas de catalogue, aucune clé connue
// n'est codée en dur. Une ligne porte un type et un texte ; la valeur est calculée à la publication.
import { deepEqual, type Settings } from './diff';

export type ValueType = 'number' | 'string' | 'boolean' | 'json';
export type RowError = 'keyEmpty' | 'keyDuplicate' | 'valueInvalid';

export interface Row {
  id: number;
  key: string;
  type: ValueType;
  text: string;
  removed: boolean;
  /** Ligne ajoutée dans cette session : seule sa clé est modifiable. */
  isNew: boolean;
}

/** Taille maximale du corps relayé (16 Kio, `interfaces.md` §4) : vérifiée avant l'envoi par confort. */
export const MAX_BODY_BYTES = 16 * 1024;

let seq = 0;
export const nextRowId = (): number => ++seq;

export function rowFromValue(key: string, value: unknown, isNew = false): Row {
  const base = { id: nextRowId(), key, removed: false, isNew };
  if (typeof value === 'number') return { ...base, type: 'number', text: String(value) };
  if (typeof value === 'string') return { ...base, type: 'string', text: value };
  if (typeof value === 'boolean') return { ...base, type: 'boolean', text: String(value) };
  return { ...base, type: 'json', text: JSON.stringify(value) ?? 'null' };
}

export function rowsFromSettings(settings: Settings): Row[] {
  return Object.entries(settings).map(([k, v]) => rowFromValue(k, v));
}

export function newRow(): Row {
  return { id: nextRowId(), key: '', type: 'string', text: '', removed: false, isNew: true };
}

export function parseValue(
  row: Pick<Row, 'type' | 'text'>,
): { ok: true; value: unknown } | { ok: false } {
  switch (row.type) {
    case 'string':
      return { ok: true, value: row.text };
    case 'number': {
      const n = row.text.trim() === '' ? Number.NaN : Number(row.text);
      return Number.isFinite(n) ? { ok: true, value: n } : { ok: false };
    }
    case 'boolean':
      return row.text === 'true' || row.text === 'false'
        ? { ok: true, value: row.text === 'true' }
        : { ok: false };
    case 'json':
      try {
        return { ok: true, value: JSON.parse(row.text) as unknown };
      } catch {
        return { ok: false };
      }
  }
}

/** Erreurs de saisie des lignes non retirées : clé vide, clé en double, valeur illisible. */
export function validateRows(rows: Row[]): Map<number, RowError> {
  const errors = new Map<number, RowError>();
  const seen = new Map<string, number>();
  for (const r of rows) {
    if (r.removed) continue;
    if (r.key.trim() === '') errors.set(r.id, 'keyEmpty');
    else if (seen.has(r.key)) {
      errors.set(r.id, 'keyDuplicate');
      errors.set(seen.get(r.key)!, 'keyDuplicate');
    } else seen.set(r.key, r.id);
    if (!errors.has(r.id) && !parseValue(r).ok) errors.set(r.id, 'valueInvalid');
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
