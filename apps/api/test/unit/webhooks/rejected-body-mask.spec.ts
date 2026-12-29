// Masque des contenus refusés (mission AL, lot WP14 ; ADR-435). Contenu d'un inconnu, traité sur le
// fil principal sans authentification : le coût doit rester proportionnel à la taille (une
// expression à retour arrière prenait 10,9 s sur 100 Kio).
import { maskAuthenticators } from '../../../src/webhooks/rejected-body';

const SIZE = 102_400;
const repeat = (unit: string, size: number) =>
  unit.repeat(Math.ceil(size / unit.length)).slice(0, size);

const HOSTILE: Array<[string, (size: number) => string]> = [
  ['hexadécimal', (n) => repeat('a', n)],
  ['un chiffre puis des blancs', (n) => `a${' '.repeat(n - 1)}`],
  ['alterné', (n) => repeat('a ', n)],
  ['%61 répété', (n) => repeat('%61', n)],
  ['%25 puis un chiffre', (n) => repeat('%25252561', n)],
  ['%25 sans fin', (n) => repeat('%252525', n)],
  ['%25 répété', (n) => repeat('%25', n)],
  ['coupures %20', (n) => `a${repeat('%20', n - 1)}`],
  ['coupures %0a', (n) => `a${repeat('%0a', n - 1)}`],
  ['coupures %2520', (n) => `a${repeat('%2520', n - 1)}`],
  ['coupures %2525252509', (n) => `a${repeat('%2525252509', n - 1)}`],
  ['longs blancs', (n) => repeat(`a${' '.repeat(300)}`, n)],
  ['plus', (n) => repeat('a+++++z', n)],
  ['pour cent', (n) => repeat('%', n)],
  ['mélange', (n) => repeat('a%2520%0a+', n)],
  ['mélange sans chiffre final', (n) => `f${repeat('%20 +%0D%250a\t', n - 1)}`],
];

/** Meilleur de trois, en millisecondes : insensible à une pause du poste. */
function cost(body: Buffer): number {
  let best = Infinity;
  for (let i = 0; i < 3; i += 1) {
    const started = process.hrtime.bigint();
    maskAuthenticators(body);
    best = Math.min(best, Number(process.hrtime.bigint() - started) / 1e6);
  }
  return best;
}

/** L'expression d'origine (quadratique) : la règle de référence, sur des entrées courtes. */
function reference(body: Buffer): Buffer {
  const HEX = String.raw`(?:[0-9a-f]|%(?:25){0,4}(?:3[0-9]|[46][1-6]))`;
  const CUT = String.raw`(?:\s|\+|%(?:25){0,4}(?:20|09|0a|0d))`;
  const text = body.toString('latin1');
  const masked = text.replace(new RegExp(`${HEX}(?:${CUT}*${HEX})*`, 'gi'), (run) => {
    const digits = run.replace(new RegExp(CUT, 'gi'), '').match(new RegExp(HEX, 'gi'))!.length;
    return digits < 64 ? run : '*'.repeat(run.length);
  });
  return Buffer.from(masked, 'latin1');
}

describe('masque des contenus refusés', () => {
  it.each(HOSTILE)('%s : borné, et doubler la taille double environ le temps', (_name, make) => {
    const half = cost(Buffer.from(make(SIZE / 2)));
    const full = cost(Buffer.from(make(SIZE)));
    expect(full).toBeLessThan(500);
    // Linéaire : environ 2 ; quadratique : environ 4. Plancher contre le bruit des petits temps.
    expect(full).toBeLessThan(3.2 * Math.max(half, 5));
  });

  it('même résultat que l’expression d’origine sur 4 000 entrées tirées au hasard', () => {
    let seed = 20_261_228;
    const random = (n: number): number => {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      return Math.floor((seed / 2 ** 32) * n);
    };
    const hex = ['a', 'F', '0', '2', '5', '9', '%61', '%41', '%30', '%2539', '%2525252541'];
    const cuts = [' ', '+', '\n', '\t', '\v', '\xa0', '%20', '%0A', '%2509', '%25252525250d'];
    const other = [
      '%',
      '%25',
      '%2',
      'g',
      '=',
      '&',
      '\0',
      '\x85',
      '\xff',
      '%7a',
      '%40',
      '%67',
      '%252525252541',
    ];
    let masked = 0;
    for (let i = 0; i < 4000; i += 1) {
      // Selon le tirage, surtout des chiffres : assez de suites atteignent le seuil.
      const noise = [0, 1, 5, 30][random(4)]!;
      let text = '';
      for (let n = random(200); n > 0; n -= 1) {
        const r = random(100);
        const from = r < noise ? other : r < noise * 2 ? cuts : hex;
        text += from[random(from.length)]!;
      }
      const body = Buffer.from(text, 'latin1');
      const expected = reference(body);
      if (!expected.equals(body)) masked += 1;
      expect([i, maskAuthenticators(body).toString('latin1')]).toEqual([
        i,
        expected.toString('latin1'),
      ]);
    }
    expect(masked).toBeGreaterThan(500);
  });

  it('coupe à 64 Kio : une empreinte à cheval reste masquée, la suite ne sort pas en clair', () => {
    for (const before of [1, 63, 64, 127]) {
      const hash = 'b'.repeat(128);
      const body = Buffer.from(`${'x'.repeat(65_536 - before)}${hash}&suite=abc`);
      const out = maskAuthenticators(body);
      expect(out).toHaveLength(body.length);
      expect(out.subarray(0, 65_536).equals(reference(body).subarray(0, 65_536))).toBe(true);
      expect(out.subarray(65_536).toString()).toBe('*'.repeat(body.length - 65_536));
    }
  });

  it('le contenu reçu n’est pas modifié', () => {
    const body = Buffer.from('e'.repeat(128));
    maskAuthenticators(body);
    expect(body.toString()).toBe('e'.repeat(128));
  });
});
