// Correspondance au contrat des 14 ajouts de la 14e : chemin, méthode amont, paramètres de chemin et
// de requête, énumération `step` (égalité exacte avec `ClosingStep`), garde d'écriture.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { ADDED_14E } from './added-14e';
import { ADDED_14F } from './added-14f';
import { ADDED_14I } from './added-14i';
import { ADDED_14K } from './added-14k';
import { ADDED_14M } from './added-14m';
import { ADDED_E } from './added-e';

type Param = { name: string; in: string; $ref?: string };
type Oper = { operationId: string; parameters?: Param[]; requestBody?: unknown };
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
        const params = [
          ...((item as unknown as { parameters?: Param[] }).parameters ?? []),
          ...(op.parameters ?? []),
        ].map(resolveParam);
        return {
          path,
          method: method.toUpperCase(),
          params,
          hasBody: op.requestBody !== undefined,
        };
      }
    }
  }
  return undefined;
}

describe('14e : correspondance des 15 ajouts au contrat', () => {
  it('la liste en dur compte 15 noms distincts', () => {
    expect(new Set(ADDED_14E.map((a) => a[0])).size).toBe(15);
  });

  it.each(ADDED_14E)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect(found!.path).toBe(path);
    expect(found!.method).toBe(method);
    expect(op.upstream ?? op.method).toBe(found!.method);
    expect(op.path).toBe(found!.path);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    expect(op.write === true).toBe(op.idempotent === true);
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });

  it('step : égalité exacte avec l’énumération ClosingStep, sur les deux opérations', () => {
    const contract = spec.components.schemas.ClosingStep?.enum ?? [];
    expect(contract).toHaveLength(6);
    for (const name of ['previewEventClosingStep', 'executeEventClosingStep'] as const) {
      const op = BFF_OPERATIONS[name] as BffOperation;
      expect([...(op.enumParams?.step ?? [])].sort()).toEqual([...contract].sort());
    }
  });

  it('seules les opérations PATCH/PUT/DELETE du contrat portent `upstream`', () => {
    const withUpstream = Object.entries(BFF_OPERATIONS)
      .filter(([, o]) => 'upstream' in o)
      .map(([n]) => n)
      .sort();
    // 14e : trois ; 14f : `setOperatorEmailSettings` (PUT) ; 14i : `setRoyaltyContestDelay` (PUT), `removeClosedDay` (DELETE) ; 14k : `setEventPspSelection` (PUT) ; 14m : `setOperatorSmsAccount` et `setOperatorSmsAccountState` (PUT)
    // K : `putMyStaffUserProfile`, `putMyStaffProfilePhoto` (PUT), `deleteMyStaffProfilePhoto` (DELETE)
    // AU, WP06 : dix (huit à clé d'idempotence, `upsertPhoneModel` PUT et `deletePhoneModel` DELETE sans clé)
    expect(withUpstream).toEqual([
      'deleteMyStaffProfilePhoto',
      'deletePhoneModel',
      'putMyStaffProfilePhoto',
      'putMyStaffUserProfile',
      'removeClosedDay',
      'renamePointOfSale',
      'setCatalogPolicy',
      'setDeviceOfflinePolicy',
      'setEventOfflinePolicy',
      'setEventPspSelection',
      'setOfflineCeiling',
      'setOperatorEmailSettings',
      'setOperatorSmsAccount',
      'setOperatorSmsAccountState',
      'setOrganizerOfflinePolicy',
      // AL, WP13 : `setPlatformSmsPolicy` (PUT).
      'setPlatformSmsPolicy',
      'setRoyaltyContestDelay',
      // AL, WP11 : `setVendorPosAccess` (PUT).
      'setVendorPosAccess',
      'updateCatalogCategory',
      'updateCatalogItem',
      'updateEvent',
      'updateMediaBatch',
      'updateMerchant',
      'updateOperator',
      'updateOrganizer',
      'updateParticipation',
      'upsertPhoneModel',
    ]);
  });
});

describe('14f : correspondance des 31 ajouts au contrat', () => {
  it('la liste en dur compte 31 noms distincts', () => {
    expect(new Set(ADDED_14F.map((a) => a[0])).size).toBe(31);
  });

  it.each(ADDED_14F)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    // ADR-424 : `exportPayoutBatch`, lecture sous garde.
    expect(op.write === true).toBe(op.idempotent === true || name === 'exportPayoutBatch');
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });
});

describe('14i : correspondance des 16 ajouts au contrat', () => {
  it('la liste en dur compte 16 noms distincts', () => {
    expect(new Set(ADDED_14I.map((a) => a[0])).size).toBe(16);
  });

  it.each(ADDED_14I)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    expect(op.write === true).toBe(op.idempotent === true);
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });
});

describe('14k : correspondance des 16 ajouts au contrat', () => {
  it('la liste en dur compte 16 noms distincts', () => {
    expect(new Set(ADDED_14K.map((a) => a[0])).size).toBe(16);
  });

  it.each(ADDED_14K)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    expect(op.write === true).toBe(op.method === 'POST');
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });
});

describe('14m : correspondance des 18 ajouts au contrat', () => {
  it('la liste en dur compte 18 noms distincts', () => {
    expect(new Set(ADDED_14M.map((a) => a[0])).size).toBe(18);
  });

  it.each(ADDED_14M)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    // L'en-tête `X-Audit-Reason` n'est relayé que pour l'opération dont le contrat le déclare.
    expect(op.auditReason === true).toBe(
      found!.params.some((p) => p.in === 'header' && /audit-reason/i.test(p.name)),
    );
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });
});

describe('mission E : correspondance des 5 ajouts au contrat', () => {
  it.each(ADDED_E)('%s (%s %s) correspond à openapi.yaml', (name, method, path) => {
    const op = BFF_OPERATIONS[name] as BffOperation;
    const found = find(name);
    expect(found).toBeDefined();
    expect([found!.method, found!.path]).toEqual([method, path]);
    expect([op.upstream ?? op.method, op.path]).toEqual([method, path]);
    const pathNames = found!.params.filter((p) => p.in === 'path').map((p) => p.name);
    expect([...op.pathParams].sort()).toEqual([...pathNames].sort());
    const queryNames = found!.params.filter((p) => p.in === 'query').map((p) => p.name);
    expect([...op.query].sort()).toEqual([...queryNames].sort());
    expect(op.idempotent === true).toBe(
      found!.params.some((p) => p.in === 'header' && /idempotency/i.test(p.name)),
    );
    if (op.method === 'POST') expect(op.body === 'none').toBe(!found!.hasBody);
  });
});
