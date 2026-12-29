// CSV par paquets (ADR-446) : même texte, octet pour octet, que l'écriture en une fois.
import { Csv, type CsvColumn, type CsvRow } from '../../../src/common/csv';
import { CSV_CHUNK_ROWS, mergeSorted, writeCsvInChunks } from '../../../src/statements/chunked-csv';

const COLUMNS: CsvColumn[] = [
  { key: 'label', header: 'label', kind: 'text' },
  { key: 'amount', header: 'amount', kind: 'number' },
];
const LABELS = ['Vente', '=1+1', '-2', 'a,b', 'dit "oui"', 'deux\nlignes', '\tcmd', '', 'é — ✓'];
const rows = (n: number): CsvRow[] =>
  Array.from({ length: n }, (_, i) => ({ label: LABELS[i % LABELS.length]!, amount: i - 7 }));

describe('CSV par paquets', () => {
  it.each([0, 1, CSV_CHUNK_ROWS, CSV_CHUNK_ROWS + 1, 4 * CSV_CHUNK_ROWS + 3])(
    '%i lignes : identique à Csv.write, lignes prises dans l’ordre',
    async (n) => {
      const seen: unknown[] = [];
      const text = await writeCsvInChunks(
        rows(n),
        (row) => {
          seen.push(row.amount);
          return row;
        },
        COLUMNS,
      );
      expect(text).toBe(Csv.write(rows(n), COLUMNS));
      expect(seen).toEqual(rows(n).map((r) => r.amount));
    },
  );

  it('rend le fil principal entre deux paquets', async () => {
    let turns = 0;
    let done = false;
    const count = () => {
      turns += 1;
      if (!done) setImmediate(count);
    };
    setImmediate(count);
    await writeCsvInChunks(rows(10 * CSV_CHUNK_ROWS), (r) => r, COLUMNS);
    done = true;
    expect(turns).toBeGreaterThanOrEqual(10);
  });

  it('fusion de suites triées : ni perte ni doublon, ordre gardé', async () => {
    const runs = [0, 1, 2, 3, 4].map((k) => Array.from({ length: 700 * k }, (_, i) => i * 5 + k));
    const merged = await mergeSorted(runs, (a, b) => a < b);
    expect(merged).toEqual(runs.flat().sort((a, b) => a - b));
    expect(await mergeSorted<number>([], (a, b) => a < b)).toEqual([]);
  });
});
