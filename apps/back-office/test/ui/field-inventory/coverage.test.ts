// Couverture de l'inventaire des champs (US6, T082 ; étendue par WP14 de la 14m, reste m6 de la revue 14k) :
// chaque champ de saisie de `src/**` (hors `components/ui`, qui ne fait que les définir) doit figurer dans un
// fragment `<lot>.json`. Champs repérés : composants de saisie de `components/ui` (`<Input`, `<Textarea`,
// `<Combobox`, `<DateField`) et éléments natifs (`<input`, `<select`, `<textarea`), hors `type` caché, radio ou
// case à cocher (valeurs fixes sans liste ouverte). Règle : par fichier, le nombre d'entrées DISTINCTES
// (écran + champ) dont le champ figure encore dans le fichier doit être au moins égal au nombre de champs : une
// entrée périmée (champ retiré ou renommé) ne compte plus et ne masque donc pas un champ manquant.
// Échec : ajouter l'entrée du champ au fragment du lot d'écran concerné (voir `field-inventory.test.ts`).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const APP_ROOT = resolve(__dirname, '../../..');
const SRC = join(APP_ROOT, 'src');
const UI = join(SRC, 'components/ui');
const CONTROL =
  /<(Input|Textarea|Combobox|DateField|select|input|textarea)\b(?![^>]*\btype="(?:hidden|radio|checkbox)")/g;

interface Entry {
  screen?: string;
  file: string;
  field: string;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (p !== UI) walk(p, out);
    } else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const escapeRe = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (src: string, field: string): boolean =>
  new RegExp(`(?<![\\w-])${escapeRe(field)}(?![\\w-])`).test(src);

/** Fichiers dont le nombre de champs dépasse celui des entrées de l'inventaire : « fichier : N champs, M entrées ». */
export function uncovered(sources: Record<string, string>, entries: Entry[]): string[] {
  const out: string[] = [];
  for (const [file, src] of Object.entries(sources)) {
    const fields = (src.match(CONTROL) ?? []).length;
    if (fields === 0) continue;
    // Seules comptent les entrées dont le champ figure encore dans le fichier, comme mot entier (et non comme
    // simple sous-chaîne d'un autre identifiant : `name` ne doit pas être « retrouvé » dans `display_name`).
    const known = new Set(
      entries
        .filter((e) => e.file === file && hasWord(src, e.field))
        .map((e) => `${e.screen ?? ''}|${e.field}`),
    ).size;
    if (known < fields) out.push(`${file} : ${fields} champ(s), ${known} entrée(s) d'inventaire`);
  }
  return out.sort();
}

const dir = __dirname;
const entries: Entry[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Entry[]);
const sources = Object.fromEntries(
  walk(SRC).map((f) => [relative(APP_ROOT, f), readFileSync(f, 'utf8')]),
);

describe('couverture de l’inventaire des champs', () => {
  it('trouve des champs et des entrées', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    expect(Object.keys(sources).some((f) => !f.startsWith('src/features/'))).toBe(true);
    expect(Object.keys(sources).some((f) => f.startsWith('src/components/ui/'))).toBe(false);
    expect(entries.length).toBeGreaterThan(100);
  });

  it('tout champ de saisie de src/** figure dans un fragment', () => {
    expect(uncovered(sources, entries)).toEqual([]);
  });

  it('sensibilité : un champ sans entrée est signalé, un champ couvert ne l’est pas', () => {
    const src = { 'src/features/x/a.tsx': '<Input id="a" />\n<Combobox id="b" />' };
    expect(uncovered(src, [])).toHaveLength(1);
    expect(uncovered(src, [{ file: 'src/features/x/a.tsx', field: 'a' }])).toHaveLength(1);
    // un champ n'est pas couvert par une entrée dont le nom n'est qu'une sous-chaîne d'un autre identifiant
    expect(
      uncovered({ 'src/features/x/b.tsx': '<Input id="display_name" />' }, [
        { file: 'src/features/x/b.tsx', field: 'name' },
      ]),
    ).toHaveLength(1);
    expect(
      uncovered(src, [
        { file: 'src/features/x/a.tsx', field: 'a' },
        { file: 'src/features/x/a.tsx', field: 'b' },
      ]),
    ).toEqual([]);
    expect(uncovered({ 'src/features/x/b.tsx': '<select>' }, [])).toHaveLength(1);
    expect(uncovered({ 'src/features/x/c.tsx': '<Button />' }, [])).toEqual([]);
    // Hors `features`, éléments natifs, champs cachés ignorés.
    expect(uncovered({ 'src/components/y.tsx': '<textarea />' }, [])).toHaveLength(1);
    expect(uncovered({ 'src/app/p.tsx': '<input type="hidden" name="l" />' }, [])).toEqual([]);
  });

  it('sensibilité : une entrée périmée ne masque pas un champ manquant, une entrée en double non plus', () => {
    const src = { 'src/features/x/a.tsx': '<Input id="a" />\n<Input id="b" />' };
    // `old` n'existe plus dans le fichier : l'entrée ne compte pas ; `a` seul couvre un champ sur deux.
    const stale = [
      { file: 'src/features/x/a.tsx', field: 'a' },
      { file: 'src/features/x/a.tsx', field: 'old' },
    ];
    expect(uncovered(src, stale)).toHaveLength(1);
    // Deux entrées pour le même champ de la même page : un seul champ couvert.
    const twice = [
      { file: 'src/features/x/a.tsx', field: 'a' },
      { file: 'src/features/x/a.tsx', field: 'a' },
    ];
    expect(uncovered(src, twice)).toHaveLength(1);
  });
});
