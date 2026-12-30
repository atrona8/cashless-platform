// Mission E (personnel et droits), WP14 (règles 2, 3 et 4 de CLAUDE.md) : OP-N331 à OP-N344 et ADR-358 à ADR-372. Aucune
// base : lit les documents et quelques fichiers de code dont l'état est une limite consignée. Échoue si :
//   - un OP ou un ADR de la mission manque dans le tableau ou en fiche, ou une fiche n'a pas son risque, sa levée ou son
//     test de borne ;
//   - un test ou un fichier cité n'existe plus sous ce chemin ;
//   - un OP ou un ADR n'est pas reporté dans `PRD.md` et `PROMPTS-A-ENVOYER.md` ;
//   - la liste fermée `APPROVAL_OPERATIONS` s'élargit sans ADR ;
//   - une migration de la mission nomme un rôle `cashless_*` (droits : `post-roles.sql` seul) ;
//   - un faux (identité du terminal du personnel, comptes, SMS, e-mail) n'est plus refusé au démarrage en production.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APPROVAL_OPERATIONS } from '../../../src/approval/issue/approval-binding';

const ROOT = join(__dirname, '../../../../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const OPS = range(331, 344).map((n) => `OP-N${n}`);
const ADRS = range(358, 372).map((n) => `ADR-${n}`);
/** Écarts qui affaiblissent la sécurité ou gardent une limite : OP -> ADR qui le porte (règle 3). */
const ADR_OF: Record<string, string> = {
  'OP-N331': 'ADR-358',
  'OP-N332': 'ADR-359',
  'OP-N333': 'ADR-360',
  'OP-N334': 'ADR-361',
  'OP-N335': 'ADR-362',
  'OP-N337': 'ADR-363',
  'OP-N338': 'ADR-364',
  'OP-N339': 'ADR-365',
  'OP-N340': 'ADR-366',
  'OP-N341': 'ADR-367',
  'OP-N342': 'ADR-368',
  'OP-N343': 'ADR-369',
  'OP-N344': 'ADR-371',
};

const ops = read('docs/POINTS_OUVERTS.md');
const adr = read('docs/DECISIONS_ADR.md');
const prd = read('PRD.md');
const prompts = read('PROMPTS-A-ENVOYER.md');
const adrSection = (id: string): string => {
  const match = adr.match(
    new RegExp(`^## ${id} — [^\\n]*\\n([\\s\\S]*?)(?=^## ADR-|(?![\\s\\S]))`, 'm'),
  );
  expect(match).not.toBeNull();
  return match![0];
};
const flat = (text: string): string => text.replace(/\s*\n\s*/g, ' ');
const citedPaths = (text: string): string[] => [
  ...new Set(
    [...text.matchAll(/`((?:apps|packages|tools)\/[\w./-]+\.(?:ts|tsx|sql|json|mjs|yml))`/g)].map(
      (m) => m[1]!,
    ),
  ),
];

describe('consignation de la mission E : points ouverts', () => {
  it.each(OPS)('%s : ligne du tableau (une seule) et fiche détaillée', (op) => {
    const rows = [...ops.matchAll(/^\| (OP-N\d+) \|/gm)].map((m) => m[1]!);
    expect(rows.filter((r) => r === op)).toHaveLength(1);
    expect(ops).toMatch(new RegExp(`^### ${op} — `, 'm'));
  });

  it.each(Object.entries(ADR_OF))(
    '%s : décrit par %s, reporté dans PROMPTS-A-ENVOYER.md',
    (op, id) => {
      expect(
        flat(
          ops.match(
            new RegExp(`^### ${op} — [^\\n]*\\n([\\s\\S]*?)(?=^### |(?![\\s\\S]))`, 'm'),
          )![0],
        ),
      ).toContain(id);
      expect(prompts).toContain(op);
    },
  );

  it('PRD.md consigne la mission E : tous les OP en plage, les réductions de droits (ADR-370), les preuves de clôture', () => {
    const section = prd.slice(prd.indexOf('### 2.10'));
    for (const token of [
      'OP-N331',
      'OP-N336',
      'OP-N337',
      'OP-N344',
      'ADR-370',
      'ADR-372',
      'staff-rights-matrix.spec.ts',
    ])
      expect(section).toContain(token);
  });
});

describe('consignation de la mission E : décisions', () => {
  it.each(ADRS)('%s : fiche et ligne du tableau de tête', (id) => {
    expect(adr).toMatch(new RegExp(`^## ${id} — `, 'm'));
    expect(adr.match(new RegExp(`^\\| ${id} \\|`, 'gm'))).toHaveLength(1);
  });

  it.each(Object.values(ADR_OF))('%s : risque, levée, bornes et tests, report', (id) => {
    const text = flat(adrSection(id));
    for (const field of ['**Risque.**', '**Levée.**', '**Report.**']) expect(text).toContain(field);
    expect(text).toMatch(/\*\*Bornes et tests\.\*\*|\*\*Option/);
  });

  it('ADR-370 est un renforcement : aucun OP, cite les ADR de la table de droits', () => {
    const text = flat(adrSection('ADR-370'));
    expect(text).toContain('renforcement');
    for (const ref of ['ADR-280', 'ADR-284', 'ADR-291']) expect(text).toContain(ref);
    expect(text).not.toMatch(/consigné : OP-N/);
  });

  it('les fichiers de test cités par les fiches existent', () => {
    const cited = new Set<string>();
    for (const id of ADRS) for (const p of citedPaths(adrSection(id))) cited.add(p);
    for (const path of cited) expect([path, existsSync(join(ROOT, path))]).toEqual([path, true]);
  });

  it('les ADR de la mission sont reportés dans PROMPTS-A-ENVOYER.md (mission E)', () => {
    for (const id of ['ADR-358', 'ADR-362', 'ADR-363', 'ADR-369', 'ADR-370'])
      expect(prompts).toContain(id);
  });
});

describe('bornes de la mission E (règles 2 et 3)', () => {
  it('APPROVAL_OPERATIONS : celles de interfaces.md §4.3 `createDeskTopup` (ADR-351) et `correctDeskTopup` (ADR-475), pas une de plus (OP-N335)', () => {
    expect([...APPROVAL_OPERATIONS]).toEqual([
      'releaseMedia',
      'reversePayment',
      'unlockVendor',
      'unlockCashier',
      // Mission RS : achat « Autre » au-delà du seuil du superviseur, confirmé par le porteur le 22/12/2026 (ADR-351).
      'createDeskTopup',
      // Mission RE : correction d'une recharge en espèces (ADR-475, SPEC §3.4, OP-N335).
      'correctDeskTopup',
    ]);
  });

  it('aucune migration de la mission (0128 à 0131) ne nomme un rôle cashless_*', () => {
    const dir = join(ROOT, 'packages/ledger-sql/migrations');
    // Les commentaires disent justement qu'aucun rôle n'est nommé : seul le code compte.
    const sqlCode = (file: string): string =>
      readFileSync(join(dir, file), 'utf8').replace(/--[^\n]*/g, '');
    const files = readdirSync(dir).filter((f) => /^01(28|29|30|31)_/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(3);
    for (const file of files)
      expect([file, /\bcashless_[a-z]+\b/.test(sqlCode(file))]).toEqual([file, false]);
  });

  it('un faux du personnel (terminal, comptes, SMS, e-mail) fait refuser le démarrage en production', () => {
    const guard = read('apps/api/src/processes/bootstrap.ts');
    const body = guard.slice(guard.indexOf('export function assertProcessIsSafe'));
    for (const key of ['TERMINAL_IDENTITY', 'IDENTITY_ACCOUNTS', 'SMS_SENDER', 'MAIL_SENDER'])
      expect([key, body.includes(`optional(app, ${key})`)]).toEqual([key, true]);
    // La preuve exécutable est dans `production-guard.spec.ts` (WP06) : ses cas du terminal du personnel existent.
    const proof = read('apps/api/test/unit/production-guard.spec.ts');
    for (const title of [
      'la garde de démarrage nomme FakeTerminalIdentity',
      'la garde de démarrage nomme FakeMailSender',
    ])
      expect(proof).toContain(title);
  });
});
