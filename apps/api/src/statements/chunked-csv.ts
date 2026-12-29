// CSV d'un gros relevé, fabriqué par paquets (ADR-446) : le fil principal est rendu entre deux.
// Même texte, octet pour octet, que `Csv.write` en une fois ; `common/csv.ts` n'est pas modifié.
import { Csv, type CsvColumn, type CsvRow } from '../common/csv';

export const CSV_CHUNK_ROWS = 500;

/** Laisse passer les autres travaux du processus avant de continuer. */
export const breathe = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** `toRow` est appelé une fois par élément, dans l'ordre (il peut tenir un solde courant). */
export async function writeCsvInChunks<T>(
  items: readonly T[],
  toRow: (item: T) => CsvRow,
  columns: readonly CsvColumn[],
): Promise<string> {
  const header = Csv.write([], columns);
  const parts = [header];
  for (let from = 0; from < items.length; from += CSV_CHUNK_ROWS) {
    const rows = items.slice(from, from + CSV_CHUNK_ROWS).map(toRow);
    parts.push(Csv.write(rows, columns).slice(header.length));
    await breathe();
  }
  return parts.join('');
}

/** Fusion de suites déjà triées, en rendant le fil principal en cours de route. */
export async function mergeSorted<T>(
  runs: ReadonlyArray<readonly T[]>,
  before: (a: T, b: T) => boolean,
): Promise<readonly T[]> {
  let pending = runs.filter((run) => run.length > 0);
  while (pending.length > 1) {
    const merged: Array<readonly T[]> = [];
    for (let k = 0; k < pending.length; k += 2) {
      const left = pending[k]!;
      const right = pending[k + 1];
      if (!right) {
        merged.push(left);
        continue;
      }
      const out: T[] = [];
      let i = 0;
      let j = 0;
      while (i < left.length || j < right.length) {
        const takeLeft = j >= right.length || (i < left.length && before(left[i]!, right[j]!));
        out.push(takeLeft ? left[i++]! : right[j++]!);
        if (out.length % CSV_CHUNK_ROWS === 0) await breathe();
      }
      merged.push(out);
    }
    pending = merged;
  }
  return pending[0] ?? [];
}
