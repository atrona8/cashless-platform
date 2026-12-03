// Mission A (passerelle locale reportée en V2, ADR-304, ADR-307, ADR-308) : le contrat marque V2 les
// opérations de la passerelle, documente `422 GATEWAY_V2_ONLY`, déclare `cash_topup_offline` obsolète, et
// ne retire rien (C-001, C-003). Base de comparaison : `main` au lancement de la mission.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

const BASE_COMMIT = 'e47fd7d8c9a9';
const CONTRACT = 'packages/contracts/openapi.yaml';
const ROOT = join(__dirname, '../../../../..');
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

function loadBase(): Obj {
  try {
    const text = execFileSync('git', ['show', `${BASE_COMMIT}:${CONTRACT}`], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return parse(text) as Obj;
  } catch (error) {
    throw new Error(
      `Contrat de base introuvable (git show ${BASE_COMMIT}:${CONTRACT}) : le checkout doit avoir ` +
        `l'historique de main. ${String(error)}`,
    );
  }
}

const isObj = (v: Json | undefined): v is Obj =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

/** Parcourt le contrat de base : tout ce qui existait doit exister encore (clés, valeurs d'enum, required). */
export function removals(base: Json | undefined, next: Json | undefined, pointer = ''): string[] {
  if (next === undefined) return [`${pointer || '/'} retiré`];
  if (isObj(base)) {
    if (!isObj(next)) return [`${pointer} change de nature`];
    return Object.keys(base).flatMap((key) =>
      removals(base[key], next[key], `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`),
    );
  }
  if (Array.isArray(base)) {
    if (!Array.isArray(next)) return [`${pointer} change de nature`];
    if (base.every((item) => item === null || typeof item !== 'object')) {
      const scalars = base as Json[];
      const out = scalars
        .filter((item) => !(next as Json[]).includes(item))
        .map((v) => `${pointer} : ${String(v)}`);
      const isRequired = pointer.endsWith('/required');
      const added = isRequired ? (next as Json[]).filter((item) => !scalars.includes(item)) : [];
      return [
        ...out.map((o) => `${o} retiré`),
        ...added.map((a) => `${pointer} : ${String(a)} ajouté`),
      ];
    }
    return base.flatMap((item, i) => removals(item, next[i], `${pointer}/${i}`));
  }
  // Valeur scalaire : les textes (description, exemples) peuvent être précisés ; un type ou une borne non.
  if (typeof base === 'string' && /\/(description|summary|example|examples?)(\/|$)/.test(pointer))
    return [];
  if (typeof base === 'string' && /\/(example|examples)\//.test(pointer)) return [];
  return base === next ? [] : [`${pointer} : ${String(base)} -> ${String(next)}`];
}

const GATEWAY_OPERATIONS = [
  'getCurrentEdgeHandover',
  'ackEdgeHandover',
  'releaseEdgeHandover',
  'getEdgeReplicationFeed',
  'submitEdgeSyncBatch',
];

function operations(doc: Obj): Map<string, Obj> {
  const out = new Map<string, Obj>();
  for (const item of Object.values(doc.paths as Obj)) {
    for (const method of METHODS) {
      const op = (item as Obj)[method];
      if (isObj(op) && typeof op.operationId === 'string') out.set(op.operationId, op);
    }
  }
  return out;
}

const next = parse(readFileSync(join(ROOT, CONTRACT), 'utf8')) as Obj;
const ops = operations(next);
const schemas = (next.components as Obj).schemas as Obj;

describe('contrat de la passerelle reportée en V2 (mission A)', () => {
  it.each(GATEWAY_OPERATIONS)('%s porte x-release: V2 et la phrase de tête', (id) => {
    const op = ops.get(id) as Obj;
    expect(op['x-release']).toBe('V2');
    expect(String(op.description)).toContain(
      'Réservée à la V2 (SPEC 2.0, ADR-304) : le processus `edge` ne démarre pas en V1.',
    );
  });

  it.each(['requestDebitAuthorityChange', 'getDebitAuthority'])(
    '%s ne porte pas x-release: V2 (sert aussi la reprise forcée, V1)',
    (id) => {
      expect((ops.get(id) as Obj)['x-release']).toBeUndefined();
    },
  );

  it('GATEWAY_V2_ONLY est un code de ProblemCode, avec sa puce de statut 422', () => {
    const problem = schemas.ProblemCode as Obj;
    expect(problem.enum as string[]).toContain('GATEWAY_V2_ONLY');
    expect(String(problem.description)).toMatch(/^ *- `GATEWAY_V2_ONLY` \(422, `CL070`\)/m);
  });

  it('requestDebitAuthorityChange documente 422 GATEWAY_V2_ONLY', () => {
    const op = ops.get('requestDebitAuthorityChange') as Obj;
    const r422 = (op.responses as Obj)['422'] as Obj;
    expect(r422).toBeDefined();
    expect(String(r422.description)).toContain('GATEWAY_V2_ONLY');
    expect(String(op.description)).toContain('GATEWAY_V2_ONLY');
    const content = (r422.content as Obj)['application/problem+json'] as Obj;
    expect((content.example as Obj).code).toBe('GATEWAY_V2_ONLY');
  });

  it.each(['OfflinePolicy', 'OfflinePolicyLevel'])(
    '%s : cash_topup_offline est obsolète, le champ est gardé',
    (name) => {
      const schema = schemas[name] as Obj;
      const field = (schema.properties as Obj).cash_topup_offline as Obj;
      expect(field.deprecated).toBe(true);
      expect(String(field.description)).toMatch(
        /^Toujours faux\. Recharge en espèces hors ligne retirée \(SPEC 2\.0, ADR-307\)\./,
      );
      if (name === 'OfflinePolicy')
        expect(schema.required as string[]).toContain('cash_topup_offline');
      else expect(field.const).toBe(false);
    },
  );

  it("cash_topup_offline reste obligatoire partout où il l'était", () => {
    const base = loadBase();
    const baseSchemas = (base.components as Obj).schemas as Obj;
    for (const [name, schema] of Object.entries(baseSchemas)) {
      const required = (schema as Obj).required;
      if (Array.isArray(required) && required.includes('cash_topup_offline')) {
        expect(((schemas[name] as Obj).required as string[]).includes('cash_topup_offline')).toBe(
          true,
        );
      }
    }
  });

  it("rien n'est retiré du contrat de main (chemins, opérations, champs, valeurs d'enum, required)", () => {
    const base = loadBase();
    // Mission B (ADR-307) retire ensuite des éléments du contrat (gardés par `contract-refund-removal.spec.ts`) :
    // la propriété « la mission A ne retire rien » se mesure sur le contrat tel que la mission A l'a laissé.
    const afterA = parse(
      execFileSync('git', ['show', `e5cd2052:${CONTRACT}`], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    ) as Obj;
    expect(removals(base as Json, afterA as Json)).toEqual([]);
    expect([...operations(base).keys()].filter((id) => !operations(afterA).has(id))).toEqual([]);
  });

  it('le détecteur de retraits voit un champ, un enum et un required retirés (mutation)', () => {
    const base = {
      a: { properties: { x: { type: 'string' }, y: {} }, required: ['x'] },
      e: ['A', 'B'],
    };
    const cut = { a: { properties: { x: { type: 'string' } }, required: [] }, e: ['A'] };
    expect(removals(base, cut as Json).length).toBe(3);
  });
});
