// Contrat de la mission MU (WP01 ; FR-004, FR-013, FR-015, C-003 ; ADR-428, ADR-429) : l'ancien modèle n'y figure plus,
// les versements perdent les rôles listés, le virement PSP est décrit. Liste : `contracts/contract-delta.md`.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { withoutMissionAl } from './mission-al-strip';
import { withoutMissionPe } from './mission-pe-strip';
import { MISSION_MU_CONTRACT, withoutMissionMu } from './mission-mu-strip';

type Obj = Record<string, unknown>;

const ROOT = join(__dirname, '../../../../..');
const CONTRACT = 'packages/contracts/openapi.yaml';
const text = readFileSync(join(ROOT, CONTRACT), 'utf8');
// Sans les changements des missions PE et AL, postérieures (`mission-pe-strip.ts`, `mission-al-strip.ts`).
const spec = withoutMissionAl(withoutMissionPe(parse(text) as Obj));
const at = (doc: Obj, ...path: string[]): Obj =>
  path.reduce<Obj>((node, key) => node[key] as Obj, doc);
const paths = at(spec, 'paths') as Record<string, Record<string, Obj>>;
const operation = (id: string): Obj => {
  const found = Object.values(paths)
    .flatMap((item) => Object.values(item))
    .find((op) => op?.operationId === id);
  if (!found) throw new Error(`opération absente : ${id}`);
  return found;
};
const schema = (name: string): Obj => at(spec, 'components', 'schemas', name);
const altered = (change: (doc: Obj) => void): Obj => {
  const copy = structuredClone(spec);
  change(copy);
  return copy;
};

const EVENT_PROPERTIES_REMOVED = ['funds_model'];
const PSP = '/ledgers/{ledger_id}/psp-settlements';

describe('contrat de la mission MU : retraits', () => {
  it('ne nomme plus l’ancien modèle', () => {
    expect(text).not.toMatch(/LEGACY|funds_model|FundsModel/);
  });

  it('Event perd funds_model et rien d’autre ; funds_holder reste', () => {
    const main = parse(
      execFileSync('git', ['show', `${MISSION_MU_CONTRACT.main}:${CONTRACT}`], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      }),
    ) as Obj;
    const before = Object.keys(at(main, 'components', 'schemas', 'Event', 'properties'));
    expect(Object.keys(at(schema('Event'), 'properties'))).toEqual(
      before.filter((name) => !EVENT_PROPERTIES_REMOVED.includes(name)),
    );
    expect(at(schema('Event'), 'properties')).toHaveProperty('funds_holder');
    expect(at(spec, 'components', 'schemas')).not.toHaveProperty('FundsModel');
  });

  it.each([
    ['requestPayoutBatch', ['OPERATOR_ADMIN']],
    ['exportPayoutBatch', ['OPERATOR_ADMIN']],
    ['listPayoutEntitlements', ['OPERATOR_ADMIN']],
    ['listPayouts', ['PLATFORM_ADMIN', 'OPERATOR_ADMIN']],
    ['confirmPayout', ['PLATFORM_ADMIN']],
  ])('%s : rôles exacts', (id, roles) => {
    expect(operation(id)['x-roles']).toEqual(roles);
  });

  it('garde le code OTHER_PAYMENT_NOT_ALLOWED', () => {
    expect(schema('ProblemCode').enum).toContain('OTHER_PAYMENT_NOT_ALLOWED');
  });
});

describe('contrat de la mission MU : virement PSP', () => {
  const request = () => operation('requestPspSettlement');
  const list = () => operation('listPspSettlements');
  const responses = (op: Obj) => Object.keys(op.responses as Obj).sort();

  it('les deux opérations sont à leur chemin, au seul PLATFORM_ADMIN', () => {
    expect(paths[`${PSP}/approval-requests`]!.post).toBe(request());
    expect(paths[PSP]!.get).toBe(list());
    for (const op of [request(), list()]) {
      expect(op['x-roles']).toEqual(['PLATFORM_ADMIN']);
      expect(op.security).toEqual([{ humanBearer: [] }]);
    }
  });

  it('demande : corps fermé, trois champs exigés, bornes', () => {
    const body = at(request(), 'requestBody', 'content', 'application/json', 'schema');
    expect(body.required).toEqual(['channel', 'amount', 'bank_reference']);
    expect(body.additionalProperties).toBe(false);
    expect(Object.keys(at(body, 'properties'))).toEqual(['channel', 'amount', 'bank_reference']);
    expect(at(body, 'properties', 'amount').$ref).toBe('#/components/schemas/Amount');
    expect(schema('Amount')).toMatchObject({ type: 'integer', minimum: 1 });
    expect(at(body, 'properties', 'bank_reference')).toMatchObject({
      minLength: 1,
      maxLength: 200,
    });
    expect(String(request().description)).toContain('REAUTH_REQUIRED');
  });

  it('mêmes paramètres et mêmes réponses que le dépôt d’espèces', () => {
    for (const [op, model] of [
      [request(), operation('requestCashDeposit')],
      [list(), operation('listCashDeposits')],
    ] as const) {
      const names = (o: Obj) => (o.parameters as Obj[]).map((p) => p.$ref ?? p.name);
      expect(names(op)).toEqual(names(model));
      expect(responses(op)).toEqual(responses(model));
    }
  });

  it('schémas : champs de PspSettlement, page comme CashDepositPage', () => {
    const settlement = schema('PspSettlement');
    expect(Object.keys(at(settlement, 'properties'))).toEqual([
      'approval_request_id',
      'status',
      'channel',
      'amount',
      'currency',
      'bank_reference',
      'requested_by',
      'requested_at',
      'decided_by',
      'decided_at',
      'transaction_id',
    ]);
    expect(settlement.required).toEqual(
      expect.arrayContaining(schema('CashDeposit').required as string[]),
    );
    const page = structuredClone(schema('CashDepositPage'));
    at(page, 'properties', 'data', 'items').$ref = '#/components/schemas/PspSettlement';
    expect(schema('PspSettlementPage')).toEqual(page);
  });

  it('ApprovalAction : PSP_SETTLEMENT, avec sa charge et ses refus', () => {
    const action = schema('ApprovalAction');
    expect(action.enum).toContain('PSP_SETTLEMENT');
    for (const word of [
      'requestPspSettlement',
      '{ledger_id, channel, amount, bank_reference}',
      'REAUTH_REQUIRED',
      '403 FORBIDDEN',
    ])
      expect(String(action.description).replace(/\s+/g, ' ')).toContain(word);
  });
});

describe('withoutMissionMu', () => {
  it('rend le contrat d’avant la mission', () => {
    const before = withoutMissionMu(spec);
    expect(Object.keys(at(before, 'paths'))).not.toContain(PSP);
    expect(at(before, 'components', 'schemas')).toHaveProperty('FundsModel');
  });

  it('un ajout absent, un retrait revenu ou un changement différent lève une erreur', () => {
    expect(() => withoutMissionMu(altered((d) => delete at(d, 'paths')[PSP]))).toThrow(
      /ajout introuvable/,
    );
    const back = altered((d) => (at(d, 'components', 'schemas').FundsModel = {}));
    expect(() => withoutMissionMu(back)).toThrow(/changement introuvable/);
    const other = altered((d) => {
      (at(d, 'components', 'schemas', 'ApprovalAction').enum as string[]).pop();
    });
    expect(() => withoutMissionMu(other)).toThrow(/changement introuvable/);
  });

  it('un changement hors de la liste reste visible', () => {
    const doc = altered((d) => delete at(d, 'components', 'schemas', 'Event', 'properties').name);
    expect(
      at(withoutMissionMu(doc), 'components', 'schemas', 'Event', 'properties'),
    ).not.toHaveProperty('name');
  });
});
