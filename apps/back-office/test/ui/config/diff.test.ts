import { deepEqual, diffSettings, isEmptyDiff } from '@/features/config/diff';
import { buildSettings, rebaseRows, rowsFromSettings, validateRows } from '@/features/config/rows';

describe('diffSettings', () => {
  it('ajouté, modifié, retiré', () => {
    const d = diffSettings({ a: 1, b: 2, c: 3 }, { a: 1, b: 5, d: 'x' });
    expect(d.added).toEqual([{ key: 'd', value: 'x' }]);
    expect(d.changed).toEqual([{ key: 'b', from: 2, to: 5 }]);
    expect(d.removed).toEqual([{ key: 'c', value: 3 }]);
  });
  it('inchangé : vide', () => {
    expect(isEmptyDiff(diffSettings({ a: 1, b: [1, 2] }, { a: 1, b: [1, 2] }))).toBe(true);
  });
  it('objets imbriqués et ordre des clés indifférent', () => {
    expect(
      isEmptyDiff(
        diffSettings(
          { o: { x: 1, y: { z: [1, { k: 2 }] } } },
          { o: { y: { z: [1, { k: 2 }] }, x: 1 } },
        ),
      ),
    ).toBe(true);
    const d = diffSettings({ o: { x: 1 } }, { o: { x: 2 } });
    expect(d.changed).toHaveLength(1);
  });
  it('un nombre n’est pas égal au texte du même chiffre ; l’ordre d’un tableau compte', () => {
    expect(deepEqual(1, '1')).toBe(false);
    expect(deepEqual([1, 2], [2, 1])).toBe(false);
    expect(deepEqual({ a: undefined }, {})).toBe(false);
  });
});

describe('lignes', () => {
  it('aller-retour sans altération (nombre, texte, booléen, objet, null)', () => {
    const s = { n: 12.5, s: '7', b: false, o: { a: [1] }, z: null };
    expect(buildSettings(rowsFromSettings(s))).toEqual(s);
  });
  it('une clé __proto__ reste une donnée', () => {
    const rows = rowsFromSettings(JSON.parse('{"__proto__": 1}') as Record<string, unknown>);
    const out = buildSettings(rows)!;
    expect(Object.keys(out)).toEqual(['__proto__']);
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });
  it('clé vide, doublon, valeur invalide', () => {
    const rows = rowsFromSettings({ a: 1, b: 2 });
    rows[1]!.key = 'a';
    expect([...validateRows(rows).values()]).toEqual(['keyDuplicate', 'keyDuplicate']);
    rows[1]!.key = '';
    expect(validateRows(rows).get(rows[1]!.id)).toBe('keyEmpty');
    rows[1]!.key = 'b';
    rows[0]!.text = 'abc';
    expect(validateRows(rows).get(rows[0]!.id)).toBe('valueInvalid');
    expect(buildSettings(rows)).toBeNull();
  });
  it('reprise sur une version plus récente : modifications gardées, le reste mis à jour', () => {
    const old = { a: 1, b: 2, c: 3 };
    const rows = rowsFromSettings(old);
    rows[0]!.text = '10'; // a touché
    rows[2]!.removed = true; // c retiré
    const out = rebaseRows(rows, old, { a: 1, b: 20, c: 3, d: 4 });
    expect(buildSettings(out)).toEqual({ a: 10, b: 20, d: 4 });
  });
});
