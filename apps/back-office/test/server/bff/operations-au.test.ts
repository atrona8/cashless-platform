// Mission AU, WP06 : les 27 opérations de interfaces.md §1 correspondent au contrat (chemin, méthode amont,
// paramètres, clé d'idempotence, corps) et suivent les gardes du relais.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { ADDED_AU, AU_WITHOUT_KEY } from './added-au';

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

describe('AU WP06 : les 27 relais', () => {
  it('la liste en compte 27, sans doublon', () => {
    expect(ADDED_AU).toHaveLength(27);
    expect(new Set(ADDED_AU.map((a) => a[0])).size).toBe(27);
  });

  it.each(ADDED_AU)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    const hasKey = found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name));
    expect(op.idempotent === true).toBe(hasKey);
    expect(op.write === true).toBe(method !== 'GET');
    expect(op.method).toBe(method === 'GET' ? 'GET' : 'POST');
    if (method !== 'GET') {
      const media = found!.mediaTypes;
      expect(op.body).toBe(
        media.includes('text/csv') ? 'csv' : media.includes('application/json') ? 'json' : 'none',
      );
    }
  });

  it.each(ADDED_AU)('%s : méthode envoyée à l’API selon le contrat', (name, method) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    if (method === 'GET' || method === 'POST') expect(op.upstream).toBeUndefined();
    else expect(op.upstream).toBe(method);
  });

  it('seules upsertPhoneModel et deletePhoneModel sont sans clé d’idempotence', () => {
    const noKey = ADDED_AU.filter(
      ([n, m]) => m !== 'GET' && (BFF_OPERATIONS[n] as BffOperation).idempotent !== true,
    ).map((a) => a[0]);
    expect(noKey.sort()).toEqual([...AU_WITHOUT_KEY].sort());
  });

  it('les paramètres texte ne concernent que manufacturer et model, 1 à 100', () => {
    for (const [name] of ADDED_AU) {
      const op = BFF_OPERATIONS[name] as BffOperation;
      if (name === 'upsertPhoneModel' || name === 'deletePhoneModel') {
        expect(op.textParams).toEqual({
          manufacturer: { maxLength: 100 },
          model: { maxLength: 100 },
        });
      } else expect([name, op.textParams]).toEqual([name, undefined]);
    }
  });
});
