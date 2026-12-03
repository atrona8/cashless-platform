import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// `server-only` n'est pas fourni (C-002) : ce test échoue si un fichier `'use client'` importe le code serveur.
const SRC = join(__dirname, '../../../src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

const USE_CLIENT = /^\s*(\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*['"]use client['"]/;
const SERVER_IMPORT =
  /(from\s+|import\s*\(\s*|require\(\s*|import\s+)['"]((@\/server\/)|((\.\.?\/)+([\w./-]*\/)?server\/))/;

export function violations(files: Array<{ path: string; text: string }>): string[] {
  return files
    .filter((f) => USE_CLIENT.test(f.text) && SERVER_IMPORT.test(f.text))
    .map((f) => f.path);
}

describe('aucun fichier client ne dépend du code serveur', () => {
  it('le parcours de src/ ne trouve aucun fichier use client important @/server/', () => {
    const files = walk(SRC).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
    expect(files.length).toBeGreaterThan(0);
    expect(violations(files)).toEqual([]);
  });

  it('détecte bien un fichier fautif (le test est sensible)', () => {
    expect(
      violations([{ path: 'a.tsx', text: `'use client';\nimport { x } from '@/server/config';` }]),
    ).toEqual(['a.tsx']);
    expect(
      violations([
        { path: 'b.tsx', text: `"use client"\nimport x from "../../server/session/store";` },
      ]),
    ).toEqual(['b.tsx']);
    expect(violations([{ path: 'c.ts', text: `import { x } from '@/server/config';` }])).toEqual(
      [],
    );
  });
});
