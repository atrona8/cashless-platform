// Registre des règles (mission AL, WP19 ; FR-030, AL-115 ; SPEC §16 « Traçabilité »). Aucune base :
// lit `docs/registre-regles-tests.md` et échoue si un fichier cité n'existe plus, si une ligne de
// l'inventaire de la mission manque, ou si une ligne faite ne cite aucun test.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

const register = read('docs/registre-regles-tests.md');
const inventory = read('kitty-specs/alignement-spec-01MAR4RK/revalidation.md');

const FILE = /`((?:apps|packages|tools)\/[\w./-]+\.(?:spec\.ts|test\.tsx?|sql|py))`/g;
const rows = register.split('\n').filter((line) => /^\| (?!Ligne|Règle|---)/.test(line));
const cells = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());

// Les lignes de l'inventaire : première colonne du tableau « État par ligne » (« AL-046, AL-057 »).
const table = inventory.slice(inventory.indexOf('## État par ligne'));
const lines = [...table.matchAll(/^\| (AL-\d{3}(?:, AL-\d{3})*) \|/gm)].flatMap((m) =>
  m[1]!.split(', '),
);

describe('registre des règles', () => {
  it('chaque fichier cité existe', () => {
    const cited = [...register.matchAll(FILE)].map((m) => m[1]!);
    expect(cited.length).toBeGreaterThan(50);
    expect(cited.filter((path) => !existsSync(join(ROOT, path)))).toEqual([]);
  });

  it('chaque ligne de l’inventaire a sa ligne, une seule', () => {
    expect(lines.length).toBeGreaterThanOrEqual(49);
    const listed = rows.map((r) => cells(r)[0]!).filter((id) => /^AL-\d{3}$/.test(id));
    expect(listed.sort()).toEqual([...lines].sort());
  });

  it('une ligne faite cite un test, une ligne consignée un point ouvert', () => {
    const open = read('docs/POINTS_OUVERTS.md');
    const bad = rows.filter((line) => {
      const row = cells(line);
      const outcome = row[row.length - 1]!;
      const proof = row[row.length - 2]!;
      if (outcome === 'faite' || outcome.startsWith('déjà faite'))
        return [...proof.matchAll(FILE)].length === 0;
      if (outcome === 'consignée')
        return !(proof.match(/OP-N\d+/g) ?? []).every((id) => open.includes(`| ${id} |`));
      return outcome !== 'texte' && outcome !== 'renvoyée';
    });
    expect(bad).toEqual([]);
    expect(rows.length).toBeGreaterThan(lines.length);
  });
});
