// Cloisonnement du processus notifier (mission 14m, WP07 ; ADR-335) : il n'atteint ni `kms/`, ni PlatformTx, ni TenantTx,
// ni le pool de l'API, et rien dans `notifier/` n'écrit un texte de message ou de fournisseur dans un journal.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const SRC = join(__dirname, '../../../src');

// `process-base.ts` (filtre d'erreurs, commun à tous les processus) est exclu : il tire des fichiers partagés que ce
// processus ne fournit pas (aucun TenantTx n'est un fournisseur ici, prouvé par le test d'intégration du processus).
function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const todo = [join(SRC, entry)];
  while (todo.length > 0) {
    const file = todo.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/(?:from|import)\s+'(\.[^']*)'/g)) {
      if (m[1]!.endsWith('/process-base')) continue;
      const base = resolve(dirname(file), m[1]!);
      const found = [`${base}.ts`, join(base, 'index.ts')].find((p) => existsSync(p));
      if (found) todo.push(found);
    }
  }
  return seen;
}

describe('architecture du notifier', () => {
  const rel = (set: Set<string>) => [...set].map((p) => p.slice(SRC.length + 1));

  it('n’atteint ni kms/, ni PlatformTx, ni TenantTx, ni le pool ou le module de base de l’API, ni l’audit', () => {
    const files = rel(reachable('processes/notifier.module.ts'));
    const forbidden = files.filter((p) =>
      /^kms\/|platform-tx|tenant-tx|db\/db\.module|pool\.token|^audit\/|platform-db|process-db/.test(
        p,
      ),
    );
    expect(forbidden).toEqual([]);
    expect(files).toContain('db/notifier-db.module.ts');
  });

  it('la connexion ne nomme ni la chaîne de l’API ni celle de la plateforme', () => {
    const text = readFileSync(join(SRC, 'db/notifier-db.module.ts'), 'utf8').replace(
      /\/\/.*$/gm,
      '',
    );
    expect(text).not.toMatch(/config\.databaseUrl|platformDatabaseUrl|PG_PLATFORM_POOL|PG_POOL\b/);
  });

  it('notifier/ n’écrit aucun texte d’erreur, de message ni de secret dans un journal', () => {
    const dir = join(SRC, 'notifier');
    for (const name of readdirSync(dir)) {
      const text = readFileSync(join(dir, name), 'utf8').replace(/\/\/.*$/gm, '');
      expect(text).not.toMatch(/console\.(log|info|warn|debug)|new Logger|logger\./);
      for (const call of text.matchAll(/console\.error\(([^;]*)\);/g))
        expect(call[1]).not.toMatch(
          /\.message|\berror\b(?!:)|\bjob\b|\bmessage\b|password|secret/i,
        );
    }
  });
});
