// Mission AU, WP16 (ADR-380) : les 3 opérations des administrateurs du commerçant correspondent au contrat (chemin,
// méthode, paramètres, clé d'idempotence, corps) et suivent les gardes du relais (écriture, réauth récente).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { ADDED_AU_MERCHANT_ADMINS as ADDED } from './added-au-merchant-admins';

type Param = { name: string; in: string; $ref?: string };
type Oper = { operationId: string; parameters?: Param[]; requestBody?: { content: object } };
const spec = parse(
  readFileSync(resolve(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
) as {
  paths: Record<string, Record<string, Oper>>;
  components: { parameters: Record<string, Param> };
};
const resolveParam = (p: Param): Param =>
  p.$ref ? (spec.components.parameters[p.$ref.split('/').pop() as string] as Param) : p;

function find(operationId: string) {
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (op && typeof op === 'object' && op.operationId === operationId) {
        const params = [
          ...((item as unknown as { parameters?: Param[] }).parameters ?? []),
          ...(op.parameters ?? []),
        ].map(resolveParam);
        return {
          path,
          method: method.toUpperCase(),
          params,
          mediaTypes: op.requestBody ? Object.keys(op.requestBody.content) : [],
        };
      }
    }
  }
  return undefined;
}

describe('AU WP16 : les 3 relais des administrateurs du commerçant', () => {
  it('la liste en compte 3, sans doublon', () => {
    expect(ADDED).toHaveLength(3);
    expect(new Set(ADDED.map((a) => a[0])).size).toBe(3);
  });

  it.each(ADDED)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    expect(op.query).toEqual([]);
    const hasKey = found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name));
    expect([hasKey, op.idempotent === true, op.write === true]).toEqual([true, true, true]);
    expect(op.upstream).toBeUndefined();
    expect(op.textParams).toBeUndefined();
    expect(op.body).toBe(found!.mediaTypes.includes('application/json') ? 'json' : 'none');
  });
});
