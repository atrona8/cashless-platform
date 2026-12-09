// Générateur des codes du journal : `--check` vert sur le dépôt, et prouvé sensible (contrôle du contrôle) sur des
// copies temporaires : le dépôt n'est jamais modifié.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const APP = resolve(__dirname, '../../..');
const REPO = resolve(APP, '../..');
const SCRIPT = join(APP, 'scripts/gen-audit-codes.mjs');
const UNION = join(REPO, 'apps/api/src/audit/audit.service.ts');
const GENERATED = join(APP, 'src/generated/audit-codes.ts');

const run = (...args: string[]) =>
  spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

let tmp: string;
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'audit-codes-'));
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

describe('gen-audit-codes', () => {
  it('--check est vert : le fichier généré est à jour', () => {
    const r = run('--check');
    expect(r.status).toBe(0);
  });

  it('chaque membre de l’union AuditAction figure dans le fichier généré', () => {
    const union = readFileSync(UNION, 'utf8');
    const body = /export type AuditAction\s*=([\s\S]*?);/.exec(union)![1]!;
    const codes = [...body.replace(/\/\/[^\n]*/g, '').matchAll(/'([A-Z0-9_]+)'/g)].map((m) => m[1]);
    expect(codes.length).toBeGreaterThan(100);
    const generated = readFileSync(GENERATED, 'utf8');
    for (const code of codes) expect(generated).toContain(`{ code: '${code}', source:`);
  });

  it('chaque appel littéral d’une fonction d’audit à paramètre figure dans le fichier généré', () => {
    // Recherche indépendante du générateur : tout appel `edge_admin_audit(x, 'CODE', …)` des migrations.
    const dir = join(REPO, 'packages/ledger-sql/migrations');
    const generated = readFileSync(GENERATED, 'utf8');
    const codes = new Set<string>();
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql'))) {
      const sql = readFileSync(join(dir, f), 'utf8').replace(/--[^\n]*/g, '');
      for (const m of sql.matchAll(/PERFORM\s+edge_admin_audit\(\s*[^,]+,\s*'([A-Z0-9_]+)'/g)) {
        codes.add(m[1]!);
      }
    }
    expect(codes.size).toBeGreaterThanOrEqual(8);
    for (const code of codes) expect(generated).toContain(`{ code: '${code}', source:`);
  });

  it('un appel de fonction d’audit portant un code absent du fichier est détecté (copie temporaire)', () => {
    mkdirSync(join(tmp, 'apps/api/src/audit'), { recursive: true });
    mkdirSync(join(tmp, 'packages/ledger-sql/migrations'), { recursive: true });
    writeFileSync(
      join(tmp, 'apps/api/src/audit/audit.service.ts'),
      "export type AuditAction =\n  | 'A_ONE';\n",
    );
    const mig = join(tmp, 'packages/ledger-sql/migrations/0001_w.sql');
    const wrapper = [
      'CREATE FUNCTION wrap_audit(p_operator uuid, p_action text, p_label text) RETURNS void AS $$',
      'BEGIN',
      '  INSERT INTO audit_log (operator_id, action, object_type, after)',
      "  VALUES (p_operator, p_action, 'thing', jsonb_build_object('label', p_label));",
      'END $$;',
      "SELECT wrap_audit(NULL, 'CODE_VU', 'x');",
    ].join('\n');
    writeFileSync(mig, wrapper);
    const out = join(tmp, 'out.ts');
    expect(run('--root', tmp, '--out', out).status).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain("{ code: 'CODE_VU', source: 'migration' }");
    expect(run('--root', tmp, '--out', out, '--check').status).toBe(0);
    // Un nouvel appel avec un code absent du fichier généré : --check échoue.
    writeFileSync(mig, `${wrapper}\nSELECT wrap_audit(NULL, 'CODE_NOUVEAU', 'y');\n`);
    expect(run('--root', tmp, '--out', out, '--check').status).toBe(1);
  });

  it('un code ajouté à une copie de l’union est détecté par --check', () => {
    const copy = join(tmp, 'audit.service.ts');
    writeFileSync(
      copy,
      readFileSync(UNION, 'utf8').replace(
        "  | 'USER_CREATED'",
        "  | 'CODE_AJOUTE_POUR_LE_TEST'\n  | 'USER_CREATED'",
      ),
    );
    expect(run('--check', '--union', copy).status).toBe(1);
    // Contrôle du contrôle : la même copie, non modifiée, est acceptée.
    const same = join(tmp, 'same.ts');
    writeFileSync(same, readFileSync(UNION, 'utf8'));
    expect(run('--check', '--union', same).status).toBe(0);
  });

  it('un code retiré de l’union est détecté aussi', () => {
    const copy = join(tmp, 'audit.service.ts');
    writeFileSync(copy, readFileSync(UNION, 'utf8').replace("  | 'USER_DISABLED'\n", ''));
    expect(run('--check', '--union', copy).status).toBe(1);
  });

  it('extrait types d’objet de l’API et constantes des migrations (racine temporaire)', () => {
    mkdirSync(join(tmp, 'apps/api/src/audit'), { recursive: true });
    mkdirSync(join(tmp, 'packages/ledger-sql/migrations'), { recursive: true });
    writeFileSync(
      join(tmp, 'apps/api/src/audit/audit.service.ts'),
      "export type AuditAction =\n  | 'A_ONE'\n  // commentaire 'IGNORE'\n  | 'A_TWO';\n",
    );
    writeFileSync(
      join(tmp, 'apps/api/src/x.ts'),
      "audit({ objectType: 'type_api', action: 'A_ONE' });\n",
    );
    writeFileSync(
      join(tmp, 'packages/ledger-sql/migrations/0001_x.sql'),
      [
        'INSERT INTO audit_log (operator_id, actor_id, action, object_type, object_id, after)',
        "VALUES (NULL, f(a, 'b,c'), 'A_MIGRATION', 'type_migration', p_id::text,",
        "        jsonb_build_object('k', 'v'));",
        'INSERT INTO audit_log (operator_id, action, object_type)',
        '  VALUES (NULL, p_action, p_type);', // variables : rien d'extrait
      ].join('\n'),
    );
    const out = join(tmp, 'out.ts');
    expect(run('--root', tmp, '--out', out).status).toBe(0);
    const text = readFileSync(out, 'utf8');
    expect(text).toContain("{ code: 'A_ONE', source: 'union' }");
    expect(text).toContain("{ code: 'A_TWO', source: 'union' }");
    expect(text).toContain("{ code: 'A_MIGRATION', source: 'migration' }");
    expect(text).toContain("{ code: 'type_api', source: 'api' }");
    expect(text).toContain("{ code: 'type_migration', source: 'migration' }");
    expect(text).not.toContain('IGNORE');
    expect(text).not.toContain('p_action');
    expect(run('--root', tmp, '--out', out, '--check').status).toBe(0);
  });
});
