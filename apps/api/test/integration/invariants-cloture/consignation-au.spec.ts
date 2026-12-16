// Mission AU (corrections de l'audit UI/UX), règles 3 et 4 de CLAUDE.md : OP-N345 à OP-N353 et ADR-373 à ADR-382.
// Aucune base : lit les documents. Échoue si :
//   - un OP ou un ADR de la mission manque dans le tableau ou en fiche ;
//   - un écart n'a pas son risque, sa levée, ses bornes et tests ou son report ;
//   - un test cité n'existe plus sous ce chemin ;
//   - un OP ou un ADR n'est pas reporté dans `PRD.md` et `PROMPTS-A-ENVOYER.md` ;
//   - la reprise de la PR #68 réintroduit une seconde désactivation (`assertOwnStaff`).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const OPS = range(345, 353).map((n) => `OP-N${n}`);
const ADRS = range(373, 382).map((n) => `ADR-${n}`);
/** Écarts ouverts : OP -> ADR qui le porte (règle 3). OP-N346 est sans objet (ADR-374 remplacée par E). */
const ADR_OF: Record<string, string> = {
  'OP-N345': 'ADR-373',
  'OP-N347': 'ADR-375',
  'OP-N348': 'ADR-377',
  'OP-N349': 'ADR-378',
  'OP-N350': 'ADR-379',
  'OP-N351': 'ADR-380',
  'OP-N352': 'ADR-382',
};

const ops = read('docs/POINTS_OUVERTS.md');
const adr = read('docs/DECISIONS_ADR.md');
const prd = read('PRD.md');
const prompts = read('PROMPTS-A-ENVOYER.md');
const section = (text: string, level: string, prefix: string, id: string): string => {
  const match = text.match(
    new RegExp(`^${level} ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^${level} ${prefix}|(?![\\s\\S]))`, 'm'),
  );
  expect([id, match !== null]).toEqual([id, true]);
  return match![0];
};
const adrSection = (id: string) => section(adr, '##', 'ADR-', id);
const opSection = (id: string) => section(ops, '###', '', id);
const flat = (text: string): string => text.replace(/\s*\n\s*/g, ' ');
const citedPaths = (text: string): string[] => [
  ...new Set(
    [...text.matchAll(/`((?:apps|packages|tools)\/[\w./-]+\.(?:ts|tsx|sql|json|mjs|yml))`/g)].map(
      (m) => m[1]!,
    ),
  ),
];

describe('consignation de la mission AU : points ouverts', () => {
  it.each(OPS)('%s : ligne du tableau (une seule), fiche, report dans PRD.md et PROMPTS', (op) => {
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    expect(rows.filter((r) => r === op)).toHaveLength(1);
    expect(ops).toMatch(new RegExp(`^### ${op} — `, 'm'));
    expect(prd).toContain(op);
    expect(prompts).toContain(op);
  });

  it.each(Object.entries(ADR_OF))('%s : fiche décrite par %s', (op, id) => {
    expect(flat(opSection(op))).toContain(id);
  });

  it('OP-N346 est sans objet et ne cite plus le code retiré de la PR #68', () => {
    const text = flat(opSection('OP-N346'));
    expect(text).toContain('SANS OBJET');
    expect(text).not.toContain('assertOwnStaff');
  });
});

describe('consignation de la mission AU : décisions', () => {
  it.each(ADRS)('%s : fiche, ligne du tableau de tête, report', (id) => {
    expect(adr).toMatch(new RegExp(`^## ${id} — `, 'm'));
    expect(adr.match(new RegExp(`^\\| ${id} \\|`, 'gm'))).toHaveLength(1);
    expect(prd).toContain(id);
    expect(prompts).toContain(id);
  });

  it.each(Object.values(ADR_OF))('%s : risque, bornes et tests, levée, report', (id) => {
    const text = flat(adrSection(id));
    for (const field of ['**Risque.**', '**Bornes et tests.**', '**Levée.**', '**Report.**'])
      expect([id, field, text.includes(field)]).toEqual([id, field, true]);
  });

  it('OP-N352 et OP-N353 (dettes de WP16 et de WP07) ont risque, levée et test cités', () => {
    const n352 = flat(opSection('OP-N352'));
    expect(n352).toContain('Bloque la production : non');
    expect(n352).toContain('Levée');
    expect(n352).toContain('merchant-admins-write.spec.ts');
    expect(
      existsSync(
        join(ROOT, 'apps/api/test/integration/merchant-admins/merchant-admins-write.spec.ts'),
      ),
    ).toBe(true);
    const n353 = flat(opSection('OP-N353'));
    expect(n353).toContain('two-clicks.test.ts');
    expect(existsSync(join(ROOT, 'apps/back-office/test/ui/nav/two-clicks.test.ts'))).toBe(true);
  });

  it('limites relevées par les relectures : pose de la marque sans acteur (WP02), règle copiée (WP05)', () => {
    expect(flat(adrSection('ADR-379'))).toContain("ne reçoit pas l'acteur");
    expect(flat(opSection('OP-N350'))).toContain("ne reçoit pas l'acteur");
    expect(flat(adrSection('ADR-377'))).toContain('vendors.service.ts');
    expect(flat(opSection('OP-N348'))).toContain('vendors.service.ts');
  });

  it('suites de la revue de la mission E : RISK-1 à RISK-4, DRIFT-1 et DRIFT-2 levés avec leur test', () => {
    const match = ops.match(/^### Suites de la revue de la mission E[^\n]*\n([\s\S]*)$/m);
    expect(match).not.toBeNull();
    const text = match![0];
    for (const id of ['DRIFT-1', 'DRIFT-2', 'RISK-1', 'RISK-2', 'RISK-3', 'RISK-4'])
      expect([id, text.includes(id)]).toEqual([id, true]);
    expect(text).toContain('Question A8');
    for (const path of citedPaths(text))
      expect([path, existsSync(join(ROOT, path))]).toEqual([path, true]);
  });

  it('le code d’audit ajouté par la mission a un libellé dans les cinq langues', () => {
    for (const lang of ['fr', 'en', 'es', 'it', 'pt']) {
      const labels = JSON.parse(
        read(`apps/back-office/src/features/audit/messages.${lang}.json`),
      ) as Record<string, string>;
      expect([lang, (labels['action.USER_KC_SYNC_RECOVERED'] ?? '').length > 0]).toEqual([
        lang,
        true,
      ]);
    }
  });

  it('ADR-381 (A8, WP18) : champ en lecture seule, hors required, sans nouvelle migration ni droit', () => {
    const text = flat(adrSection('ADR-381'));
    expect(text).toContain('`kc_sync_pending`');
    expect(text).toContain('**Risque.**');
    expect(text).toContain('**Levée.**');
    expect(text).toContain('**Report.**');
    expect(text).toContain('pas** dans `StaffUser.required`');
    expect(text).toContain('Aucune migration, aucun droit');
    expect(flat(adrSection('ADR-379'))).toContain('ADR-381');
  });

  it('ADR-374 est remplacée par la mission E, levée consignée', () => {
    const text = flat(adrSection('ADR-374'));
    expect(text).toContain('remplacée par la mission E');
    expect(text).toContain('**Levée.**');
  });

  it('les fichiers cités par les fiches existent', () => {
    const cited = new Set<string>();
    for (const id of ADRS) for (const p of citedPaths(adrSection(id))) cited.add(p);
    for (const op of OPS) for (const p of citedPaths(opSection(op))) cited.add(p);
    for (const path of cited) expect([path, existsSync(join(ROOT, path))]).toEqual([path, true]);
  });
});

describe('reprise de la PR #68 : une seule désactivation', () => {
  it('aucune trace de la désactivation propre à la PR dans l’API', () => {
    const users = read('apps/api/src/identity/users/users.service.ts');
    expect(users).not.toContain('assertOwnStaff');
  });
});
