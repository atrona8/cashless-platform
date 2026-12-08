import { csvSeparatorFor, downloadCsv, toCsv, type CsvColumn } from '@/lib/csv';

interface Row {
  a: string | number | null | undefined;
}
const col: CsvColumn<Row>[] = [{ header: 'A', value: (r) => r.a }];

describe('toCsv', () => {
  it('sépare par ligne avec \\r\\n et ajoute les en-têtes', () => {
    expect(toCsv([{ a: 'x' }, { a: 'y' }], col, { separator: ';' })).toBe('A\r\nx\r\ny\r\n');
  });

  it('entoure de guillemets et double les guillemets', () => {
    const out = toCsv([{ a: 'a;b' }, { a: 'dit "oui"' }, { a: 'l1\nl2' }], col, { separator: ';' });
    expect(out).toBe('A\r\n"a;b"\r\n"dit ""oui"""\r\n"l1\nl2"\r\n');
    expect(toCsv([{ a: 'a,b' }, { a: 'a;b' }], col, { separator: ',' })).toBe(
      'A\r\n"a,b"\r\na;b\r\n',
    );
  });

  it('neutralise les formules des textes, pas les nombres', () => {
    const out = toCsv(
      [{ a: '=SUM(A1)' }, { a: '+1' }, { a: '@x' }, { a: '\tx' }, { a: -5 }, { a: '-5' }],
      col,
      { separator: ';' },
    );
    expect(out).toBe("A\r\n'=SUM(A1)\r\n'+1\r\n'@x\r\n'\tx\r\n-5\r\n'-5\r\n");
  });

  it('cellule vide pour null et undefined', () => {
    expect(toCsv([{ a: null }, { a: undefined }], col, { separator: ';' })).toBe('A\r\n\r\n\r\n');
  });
});

describe('csvSeparatorFor', () => {
  it('point-virgule sauf en anglais', () => {
    expect(csvSeparatorFor('fr')).toBe(';');
    expect(csvSeparatorFor('pt')).toBe(';');
    expect(csvSeparatorFor('en')).toBe(',');
  });
});

describe('downloadCsv', () => {
  it("télécharge un Blob avec BOM puis libère l'URL", async () => {
    const created: Blob[] = [];
    const create = jest.fn((b: Blob) => (created.push(b), 'blob:x'));
    const revoke = jest.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadCsv('ventes.csv', 'A\r\n');
    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:x');
    expect(created[0]!.type).toBe('text/csv;charset=utf-8');
    expect(created[0]!.size).toBe(3 + 3); // BOM (3 octets) + « A\r\n »
    click.mockRestore();
  });
});
