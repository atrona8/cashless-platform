// Contrôle de la carte des occurrences de la mission RS (T052 ; ADR-351, ADR-411) : `createCashTopup` a été remplacée par
// `createDeskTopup`. Le test échoue si l'ancien nom revient hors des exceptions de `occurrence_map.yaml` (migrations,
// fichiers SQL générés, historique) et des fichiers ci-dessous, qui doivent le lire ou le nommer. Il ne regarde que les
// fichiers suivis par git ; `docs/**` et `PRD.md` en sont exclus : documents, relus à part.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, matchesGlob } from 'node:path';
import { parse } from 'yaml';

const ROOT = join(__dirname, '../../../../..');
const MAP = 'kitty-specs/rattrapage-spec20-01MACG2E/occurrence_map.yaml';
const SELF = 'apps/api/test/integration/end-to-end/occurrence-map-c.spec.ts';

/** Fichiers qui gardent l'ancien nom à dessein, avec leur raison. */
const KEPT: Readonly<Record<string, string>> = {
  [SELF]: 'ce contrôle',
  'apps/api/test/unit/contracts/mission-rs-contract.json': 'contrat d’avant la mission',
  'apps/api/test/unit/contracts/mission-mu-contract.json': 'contrat d’avant la mission MU',
  'apps/gateway/src/queue/staff-audit-feed.ts': 'lignes persistées avant le renommage',
  'apps/gateway/test/counter/staff-token.spec.ts': 'test de ces lignes',
  'apps/gateway/test/startup/architecture.spec.ts': 'document de la mission 8, lu tel quel',
  'packages/contracts/openapi.yaml': 'description : « Remplace `createCashTopup` »',
  'packages/contracts/generated/openapi.ts': 'même description, générée',
  'packages/ledger-sql/schema_consolide.sql':
    'fonction et contrainte de 0142, qui lisent les lignes d’audit immuables',
  'packages/ledger-sql/tests/tests_edge_replication.sql': 'lignes d’audit immuables (0142)',
  'tools/contract-stability/check.mjs': 'remplacement épinglé',
  'tools/contract-stability/check.test.mjs': 'tests de ce remplacement',
  'tools/contract-stability/contract-baseline.json': 'retrait épinglé',
};

const grep = (repo: string, args: string[]): string[] => {
  try {
    return execFileSync('git', ['grep', '-l', ...args], { cwd: repo, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  } catch (error) {
    // 1 : aucune occurrence. Tout autre code est une panne, jamais un succès.
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
};

const map = parse(readFileSync(join(ROOT, MAP), 'utf8')) as {
  target: { term: string; replacement: string };
  exceptions: Array<{ path: string; action: string }>;
};
// `rename` : fichiers générés, régénérés avec le nouveau nom ; ils ne sont pas exemptés.
const exempted = map.exceptions.filter((e) => e.action !== 'rename').map((e) => e.path);

const leftovers = (repo: string): string[] =>
  grep(repo, ['-w', map.target.term]).filter(
    (file) =>
      !(file in KEPT) &&
      !file.startsWith('docs/') &&
      !file.startsWith('kitty-specs/') &&
      file !== 'PRD.md' &&
      !exempted.some((pattern) => matchesGlob(file, pattern)),
  );

/** Chemin et identifiants dérivés de l'ancien nom, dans le code et le contrat. */
const DERIVED =
  'topups/cash|CashTopupController|CashTopupService|CashTopupModule|CashTopupRequest|cash-topup\\.';
/** Tests qui nomment l'ancien chemin pour prouver qu'il n'est plus servi, ou qu'il l'était avant. */
const OLD_PATH_TESTS = new Set([
  'apps/gateway/test/counter/desk-topup.spec.ts',
  'apps/api/test/unit/contracts/mission-rs-strip.spec.ts',
]);
const derived = (repo: string): string[] =>
  grep(repo, ['-E', DERIVED, '--', 'apps', 'packages/contracts']).filter(
    (file) => !(file in KEPT) && !OLD_PATH_TESTS.has(file),
  );

describe('carte des occurrences : createCashTopup → createDeskTopup', () => {
  it('la carte est celle de ce renommage', () => {
    expect(map.target).toMatchObject({ term: 'createCashTopup', replacement: 'createDeskTopup' });
  });

  it('aucune occurrence hors des exceptions', () => {
    expect(leftovers(ROOT)).toEqual([]);
  });

  it('aucun ancien chemin ni identifiant dérivé dans le code et le contrat', () => {
    expect(derived(ROOT)).toEqual([]);
  });

  it('chaque fichier gardé porte encore l’ancien nom : sinon, sa ligne est à retirer', () => {
    const files = new Set(grep(ROOT, ['-w', map.target.term]));
    const tracked = (file: string) => file !== SELF;
    expect(Object.keys(KEPT).filter((file) => tracked(file) && !files.has(file))).toEqual([]);
  });

  it('copie fautive : une occurrence réintroduite est vue, une exception ne l’est pas', () => {
    const repo = mkdtempSync(join(tmpdir(), 'occurrence-map-'));
    try {
      const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, stdio: 'pipe' });
      git('init', '-q');
      writeFileSync(join(repo, 'fautif.ts'), "const operation = 'createCashTopup';\n");
      writeFileSync(join(repo, 'sain.ts'), "const operation = 'createDeskTopup';\n");
      writeFileSync(join(repo, 'PROMPTS-A-ENVOYER.md'), 'createCashTopup\n');
      git('add', '.');
      expect(leftovers(repo)).toEqual(['fautif.ts']);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });
});
