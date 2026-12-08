import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, '../../../src/app/globals.css'), 'utf8');

/** Variables `--x: v;` du bloc qui suit le sélecteur donné. */
function vars(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThan(-1);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
}

describe('globals.css : thème sombre', () => {
  it("l'attribut et la media query déclarent les mêmes variables et valeurs", () => {
    const byAttr = vars("html[data-theme='dark']");
    const byMedia = vars("html:not([data-theme='light'])");
    expect(Object.keys(byAttr).length).toBeGreaterThan(20);
    expect(byMedia).toEqual(byAttr);
  });

  it('jetons de texte sur fond fixe : même valeur dans les deux thèmes', () => {
    expect(css).toMatch(/--color-ongold:\s*#121214;/);
    expect(vars("html[data-theme='dark']")).not.toHaveProperty('--color-ongold');
  });

  it('la pastille or du logo utilise le texte fixe, pas ink (illisible en sombre)', () => {
    const nav = readFileSync(
      join(__dirname, '../../../src/app/[locale]/(staff)/shell/side-nav.tsx'),
      'utf8',
    );
    expect(nav).toMatch(/bg-gold[^"]*text-ongold/);
  });
});
