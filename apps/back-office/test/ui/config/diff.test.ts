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
  it('aller-retour sans altération (entier, montant, énumération, ensemble, booléen, clé inconnue)', () => {
    const s = {
      online_retries: 2,
      deposit_cash_return_single_max_cap: 50000,
      spend_order: 'PAID_FIRST',
      activation_modes: ['DESK', 'SELF_APP'],
      ancien: { a: [1], b: null },
    };
    expect(buildSettings(rowsFromSettings(s))).toEqual(s);
  });
  it('une clé __proto__ reste une donnée (clé inconnue)', () => {
    const rows = rowsFromSettings(JSON.parse('{"__proto__": 1}') as Record<string, unknown>);
    const out = buildSettings(rows)!;
    expect(Object.keys(out)).toEqual(['__proto__']);
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });
  it('valeur invalide ou hors bornes : refusée avant l’envoi', () => {
    const rows = rowsFromSettings({ online_retries: 2, spend_order: 'PAID_FIRST' });
    rows[0]!.value = 'abc';
    expect(validateRows(rows).get(rows[0]!.id)).toBe('valueInvalid');
    rows[0]!.value = '4'; // borne : 0 à 3
    expect(validateRows(rows).get(rows[0]!.id)).toBe('outOfRange');
    expect(buildSettings(rows)).toBeNull();
    rows[0]!.value = '3';
    rows[1]!.value = 'AUTRE';
    expect(validateRows(rows).get(rows[1]!.id)).toBe('valueInvalid');
  });
  it('montant : unités mineures, entier ≥ 0, jamais de flottant ni de décimale', () => {
    const row = (v: string) =>
      rowsFromSettings({ deposit_cash_return_single_max_cap: 1 }).map((r) => ({ ...r, value: v }));
    expect(buildSettings(row('100000'))).toEqual({ deposit_cash_return_single_max_cap: 100000 });
    for (const bad of ['15.5', '15,5', '-1', 'abc', '', '99999999999999999999']) {
      expect(buildSettings(row(bad))).toBeNull();
    }
  });
  it('reprise sur une version plus récente : modifications gardées, le reste mis à jour', () => {
    const old = { online_retries: 1, heartbeat_seconds: 40, pending_sync_seconds: 20 };
    const rows = rowsFromSettings(old);
    rows[0]!.value = '3'; // touché
    rows[2]!.removed = true; // retiré
    const out = rebaseRows(rows, old, {
      online_retries: 1,
      heartbeat_seconds: 90,
      pending_sync_seconds: 20,
      local_retention_days: 10,
    });
    expect(buildSettings(out)).toEqual({
      online_retries: 3,
      heartbeat_seconds: 90,
      local_retention_days: 10,
    });
  });
});
