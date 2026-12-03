// Génère src/generated/operation-roles.ts depuis packages/contracts/openapi.yaml (x-roles).
// `--check` : sort en code 1 si le fichier généré diffère de ce que produirait le contrat.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { parse } from 'yaml';

const SPEC = fileURLToPath(new URL('../../../packages/contracts/openapi.yaml', import.meta.url));
const OUT = fileURLToPath(new URL('../src/generated/operation-roles.ts', import.meta.url));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

const HEADER =
  '// Généré par scripts/gen-operation-roles.mjs depuis openapi.yaml (x-roles). Ne pas modifier à la main.\n';

export function renderOperationRoles(spec) {
  const roles = new Map();
  for (const item of Object.values(spec.paths ?? {})) {
    for (const method of METHODS) {
      const op = item?.[method];
      if (op?.operationId && Array.isArray(op['x-roles'])) roles.set(op.operationId, op['x-roles']);
    }
  }
  const lines = [...roles.keys()].sort().map((id) => {
    const values = roles.get(id).map((r) => `'${r}'`);
    const one = `  ${id}: [${values.join(', ')}],`;
    if (one.length <= 100) return one;
    return `  ${id}: [\n${values.map((v) => `    ${v},`).join('\n')}\n  ],`;
  });
  return (
    HEADER +
    'export const OPERATION_ROLES = {\n' +
    lines.join('\n') +
    '\n} as const satisfies Record<string, readonly string[]>;\n\n' +
    'export type OperationId = keyof typeof OPERATION_ROLES;\n'
  );
}

const contenu = renderOperationRoles(parse(readFileSync(SPEC, 'utf8')));
if (process.argv.includes('--check')) {
  let actuel = '';
  try {
    actuel = readFileSync(OUT, 'utf8');
  } catch {
    /* absent : traité comme différent */
  }
  if (actuel !== contenu) {
    console.error(
      'src/generated/operation-roles.ts diffère du contrat : lancer `npm run gen:roles`.',
    );
    process.exit(1);
  }
} else {
  writeFileSync(OUT, contenu);
}
