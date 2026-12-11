/**
 * @jest-environment node
 */
// Export Excel (demande du porteur du 10/12/2026 : CSV et Excel au moins pour tout document généré).
import { inflateRawSync } from 'node:zlib';
import { parseCsv, tableRows } from '@/lib/csv';
import { toXlsx } from '@/lib/xlsx';

/** Lit les entrées d'une archive zip stockée (méthode 0) : nom → texte. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Map<string, string>();
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const method = view.getUint16(at + 8, true);
    const size = view.getUint32(at + 18, true);
    const nameLen = view.getUint16(at + 26, true);
    const extra = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + nameLen));
    const start = at + 30 + nameLen + extra;
    const data = bytes.subarray(start, start + size);
    out.set(name, new TextDecoder().decode(method === 0 ? data : inflateRawSync(data)));
    at = start + size;
  }
  return out;
}

describe('export Excel', () => {
  it('classeur valide : les cinq parties, texte jamais en formule, nombres en nombres', () => {
    const rows = tableRows(
      [
        { name: '=HYPERLINK("x")', amount: 1500, phone: '0771234567' },
        { name: 'Bar <principal> & co', amount: -20, phone: null },
      ],
      [
        { header: 'Nom', value: (r) => r.name },
        { header: 'Montant', value: (r) => r.amount },
        { header: 'Téléphone', value: (r) => r.phone },
      ],
    );
    const parts = unzip(toXlsx(rows, 'Ventes'));
    expect([...parts.keys()].sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
    ]);
    const sheet = parts.get('xl/worksheets/sheet1.xml')!;
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain(
      't="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;)</t>',
    );
    expect(sheet).toContain('<c r="B2"><v>1500</v></c>');
    expect(sheet).toContain('<c r="B3"><v>-20</v></c>');
    expect(sheet).toContain('0771234567');
    expect(sheet).toContain('Bar &lt;principal&gt; &amp; co');
    expect(parts.get('xl/workbook.xml')).toContain('name="Ventes"');
  });

  it('un CSV de l’API se relit : séparateur deviné, guillemets, formule neutralisée rendue en texte', () => {
    const csv = '﻿Nom;Montant;Code\r\n"Le ""Baobab"";bar";1500;0012\r\n\'=SUM(A1);-3.5;x\r\n';
    expect(parseCsv(csv)).toEqual([
      ['Nom', 'Montant', 'Code'],
      ['Le "Baobab";bar', 1500, '0012'],
      ['=SUM(A1)', -3.5, 'x'],
    ]);
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      [1, 2],
    ]);
  });
});

// Règle du porteur (10/12/2026) : tout document généré se propose au moins en CSV et en Excel. Un écran qui fabrique
// un CSV (`downloadCsv`) doit aussi fabriquer un classeur (`toXlsx`) ; les CSV de l'API passent par
// `CsvDownloadButton`, qui propose les deux formats.
describe('CSV et Excel partout', () => {
  const { readdirSync, readFileSync, statSync } =
    jest.requireActual<typeof import('node:fs')>('node:fs');
  const { join } = jest.requireActual<typeof import('node:path')>('node:path');
  const SRC = join(__dirname, '..', '..', '..', 'src');
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : [];
    });

  it('chaque écran qui exporte un CSV exporte aussi en Excel', () => {
    const missing = walk(SRC)
      .filter((f) => !f.endsWith(join('lib', 'csv.ts')))
      .filter((f) => {
        const text = readFileSync(f, 'utf8');
        return /\bdownloadCsv\(/.test(text) && !/\btoXlsx\(/.test(text);
      })
      .map((f) => f.slice(SRC.length + 1));
    expect(missing).toEqual([]);
  });

  it('le bouton de téléchargement des CSV de l’API propose aussi Excel', () => {
    const text = readFileSync(join(SRC, 'features', 'finance', 'csv-download.tsx'), 'utf8');
    expect(text).toMatch(/run\('xlsx'\)/);
  });
});
