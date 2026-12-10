// Couverture de l'inventaire des champs (US6, T082) : chaque champ de saisie de `src/features/**`
// (`<Input`, `<select`, `<Textarea`, `<Combobox`, `<DateField`) doit figurer dans un fragment `<lot>.json`.
// Règle : par fichier, le nombre d'entrées de l'inventaire doit être au moins égal au nombre de champs du fichier
// (un fichier sans entrée échoue ; un champ ajouté sans entrée fait passer le compte sous le seuil).
// Échec : ajouter l'entrée du champ au fragment du lot d'écran concerné (voir `field-inventory.test.ts`).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const APP_ROOT = resolve(__dirname, '../../..');
const FEATURES = join(APP_ROOT, 'src/features');
const CONTROL = /<(Input|select|Textarea|Combobox|DateField)\b/g;

interface Entry {
  screen?: string;
  file: string;
  field: string;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

/** Fichiers dont le nombre de champs dépasse celui des entrées de l'inventaire : « fichier : N champs, M entrées ». */
export function uncovered(sources: Record<string, string>, entries: Entry[]): string[] {
  const out: string[] = [];
  for (const [file, src] of Object.entries(sources)) {
    const fields = (src.match(CONTROL) ?? []).length;
    if (fields === 0) continue;
    const known = new Set(
      entries.filter((e) => e.file === file).map((e) => `${e.screen ?? ''}|${e.field}`),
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
  walk(FEATURES).map((f) => [relative(APP_ROOT, f), readFileSync(f, 'utf8')]),
);

describe('couverture de l’inventaire des champs', () => {
  it('trouve des champs et des entrées', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    expect(entries.length).toBeGreaterThan(100);
  });

  it('tout champ de saisie de src/features figure dans un fragment', () => {
    expect(uncovered(sources, entries)).toEqual([]);
  });

  it('sensibilité : un champ sans entrée est signalé, un champ couvert ne l’est pas', () => {
    const src = { 'src/features/x/a.tsx': '<Input id="a" />\n<Combobox id="b" />' };
    expect(uncovered(src, [])).toHaveLength(1);
    expect(uncovered(src, [{ file: 'src/features/x/a.tsx', field: 'a' }])).toHaveLength(1);
    expect(
      uncovered(src, [
        { file: 'src/features/x/a.tsx', field: 'a' },
        { file: 'src/features/x/a.tsx', field: 'b' },
      ]),
    ).toEqual([]);
    expect(uncovered({ 'src/features/x/b.tsx': '<select>' }, [])).toHaveLength(1);
    expect(uncovered({ 'src/features/x/c.tsx': '<Button />' }, [])).toEqual([]);
  });
});
