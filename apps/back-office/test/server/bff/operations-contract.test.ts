import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { BFF_OPERATIONS, findOperation, type BffOperation } from '@/server/bff/operations';

type Param = {
  name: string;
  in: string;
  $ref?: string;
  schema?: { enum?: string[]; $ref?: string };
};
type Oper = { operationId: string; parameters?: Param[] };
const spec = parse(
  readFileSync(resolve(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
) as {
  paths: Record<string, Record<string, Oper>>;
  components: { parameters: Record<string, Param>; schemas: Record<string, { enum?: string[] }> };
};

const resolveParam = (p: Param): Param =>
  p.$ref ? (spec.components.parameters[p.$ref.split('/').pop() as string] as Param) : p;

function find(operationId: string) {
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (op && typeof op === 'object' && op.operationId === operationId) {
        const all = [
          ...((item as unknown as { parameters?: Param[] }).parameters ?? []),
          ...(op.parameters ?? []),
        ].map(resolveParam);
        return { path, method: method.toUpperCase(), params: all };
      }
    }
  }
  return undefined;
}

describe('registre du relais et contrat (garde de C-001)', () => {
  const entries = Object.entries(BFF_OPERATIONS) as [string, BffOperation][];

  it('compte exactement 251 opérations ; tout POST est sous garde, sauf la recherche', () => {
    expect(entries).toHaveLength(251);
    for (const [name, op] of entries) {
      if (op.method !== 'POST' || name === 'searchCustomerByPhone') continue;
      // `createPlatformAdmin` : pas d'`Idempotency-Key` au contrat (14k), écriture sous garde quand même.
      // AU, WP06 : `upsertPhoneModel` et `deletePhoneModel` de même.
      const idempotent = !['createPlatformAdmin', 'upsertPhoneModel', 'deletePhoneModel'].includes(
        name,
      );
      expect([name, op.write, op.idempotent === true]).toEqual([name, true, idempotent]);
    }
    expect(BFF_OPERATIONS.searchCustomerByPhone).not.toHaveProperty('write');
  });

  it.each(entries)('%s correspond au contrat', (name, op) => {
    const found = find(name);
    expect(found).toBeDefined();
    expect(found!.method).toBe(op.upstream ?? op.method);
    expect(found!.path).toBe(op.path);
    const pathNames = [...op.path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    expect([...op.pathParams]).toEqual(pathNames);
    for (const n of op.pathParams) {
      expect(found!.params.some((p) => p.in === 'path' && p.name === n)).toBe(true);
    }
    for (const [n, values] of Object.entries(op.enumParams ?? {})) {
      const p = found!.params.find((x) => x.in === 'path' && x.name === n);
      // l'énumération est en ligne, ou référencée (`$ref: …/ClosingStep`)
      const ref = p?.schema?.$ref?.split('/').pop();
      const enumValues = p?.schema?.enum ?? (ref ? spec.components.schemas[ref]?.enum : []) ?? [];
      expect([...enumValues].sort()).toEqual([...values].sort());
    }
    for (const [n, b] of Object.entries(op.intParams ?? {})) {
      const p = found!.params.find((x) => x.in === 'path' && x.name === n) as
        | (Param & { schema?: { type?: string; minimum?: number; maximum?: number } })
        | undefined;
      // Borne haute : celle du contrat ; seule `version` du catalogue (WP17) n'en a pas, le relais la borne.
      expect([
        p?.schema?.type,
        p?.schema?.minimum,
        p?.schema?.maximum ?? (name === 'getCatalogVersion' ? b.max : undefined),
      ]).toEqual(['integer', b.min, b.max]);
    }
    for (const q of op.query) {
      expect(found!.params.some((p) => p.in === 'query' && p.name === q)).toBe(true);
    }
    // Seules lectures sous garde : lecture croisée (14m, ADR-337) et fichier des versements (ADR-424).
    const guardedReads = ['listOperatorAuditEvents', 'exportPayoutBatch'];
    if (op.method === 'GET') expect(op.write === true).toBe(guardedReads.includes(name));
    if (op.idempotent) {
      expect(found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name))).toBe(
        true,
      );
    }
  });

  it('findOperation ignore les noms hérités d’Object', () => {
    for (const n of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '']) {
      expect(findOperation(n)).toBeUndefined();
    }
  });
});
