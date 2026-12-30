// Balayage d'isolement de la mission routes-backoffice (11b, WP05 ; interfaces.md §5, NFR-006, SC-003). Les 11
// opérations de `MISSION_11B_OPERATIONS` (liste figée, recoupée avec le contrat) sont appelées sur les objets du
// prestataire A par le personnel d'un AUTRE prestataire (B) : 403 ou 404, jamais un succès, aucune donnée de A dans
// la réponse, rien de modifié chez A ; puis sans jeton (401), avec un festivalier (refus) et avec un terminal
// (refus). Une opération SERVIE par l'application (route inscrite dans Nest, lue dans la table des routes) sans cas
// du registre fait échouer le test ; une opération pas encore servie est sautée et NOMMÉE dans la sortie.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { parse } from 'yaml';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createTestCustomer, type TestCustomer } from '../../support/fake-customer';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import {
  MISSION_11B_OPERATIONS,
  MISSION_E_STAFF_OPERATIONS,
} from '../../support/mission-11b-operations';
import { MISSION_14O_OPERATIONS } from '../../support/mission-14o-operations';
import { MISSION_AL_SERVED_OPERATIONS } from '../../support/mission-al-operations';
import { MISSION_MU_OPERATIONS } from '../../support/mission-mu-operations';
import { MISSION_PE_OPERATIONS } from '../../support/mission-pe-operations';
import { MISSION_RE_LIST_OPERATIONS } from '../../support/mission-re-operations';
import { MISSION_RS_OPERATIONS } from '../../support/mission-rs-operations';
import { MISSION_AU_MERCHANT_ADMINS_OPERATIONS } from '../../support/mission-au-merchant-admins-operations';
import { MISSION_14H_OPERATIONS } from '../../support/mission-14h-operations';
import { MISSION_14K_OPERATIONS } from '../../support/mission-14k-operations';
import {
  MISSION_14M_CONTRACT_OPERATIONS,
  MISSION_14M_DEVICE_OPERATIONS,
  MISSION_14M_PLATFORM_OPERATIONS,
  MISSION_14M_STAFF_OPERATIONS,
} from '../../support/mission-14m-operations';
import { MISSION_K_SWEPT_OPERATIONS } from '../../support/mission-k-operations';
import {
  MISSION_14I_OPERATIONS,
  MISSION_14I_STAFF_OPERATIONS,
} from '../../support/mission-14i-operations';
import {
  loadCases,
  type BackofficeFixture,
  type BackofficeIsolationCase,
} from './backoffice-isolation-cases/registry';

jest.setTimeout(300_000);

/** Mission AU, WP06 : les trois lectures du relais sans cas ailleurs (`audit-corrections.cases.ts`). */
const MISSION_AU_OPERATIONS = [
  'getParticipation',
  'getPointOfSale',
  'listPlatformFeeRules',
] as const;

const CONTRACT = join(__dirname, '../../../../../packages/contracts/openapi.yaml');
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

interface ContractRoute {
  method: string;
  path: string;
}

/** Route du contrat de chaque opération de la mission (`GET /staff/me`). */
function contractRoutes(): Map<string, ContractRoute> {
  const contract = parse(readFileSync(CONTRACT, 'utf8')) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const out = new Map<string, ContractRoute>();
  for (const [path, operations] of Object.entries(contract.paths))
    for (const method of METHODS) {
      const id = operations[method]?.operationId;
      if (id) out.set(id, { method: method.toUpperCase(), path });
    }
  return out;
}

/** Forme comparable d'un chemin : `{x}` et `:x` deviennent `{}`. */
const shape = (path: string): string => path.replace(/\{[^}]+\}|:[A-Za-z_]+/g, '{}');

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** Routes inscrites dans Nest (table de l'application Express), préfixe `/v1` retiré. */
function servedRoutes(app: INestApplication): Set<string> {
  const express = app.getHttpAdapter().getInstance() as {
    router?: { stack: RouteLayer[] };
    _router?: { stack: RouteLayer[] };
  };
  const stack = express.router?.stack ?? express._router?.stack ?? [];
  const out = new Set<string>();
  for (const layer of stack)
    if (layer.route)
      for (const method of Object.keys(layer.route.methods))
        out.add(`${method.toUpperCase()} ${shape(layer.route.path.replace(/^\/v1(?=\/)/, ''))}`);
  return out;
}

describe('balayage d’isolement des routes du back-office (mission 11b)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let operatorAdminB: TestPerson;
  let organizerAdminB: TestPerson;
  let supervisorB: TestPerson;
  let customerB: TestCustomer;
  let deviceB: TestDevice;
  let fx: BackofficeFixture;
  const registry = loadCases();
  const contract = contractRoutes();
  let served: Set<string>;
  const nameA = `NOM-SECRET-A-${Date.now().toString(36)}`;

  const isServed = (operationId: string): boolean => {
    const route = contract.get(operationId);
    return route !== undefined && served.has(`${route.method} ${shape(route.path)}`);
  };
  /** Détection de la mission : même règle pour toute opération du contrat, paramètres de chemin compris. */
  const servedAnywhere = isServed;
  // 11b (liste figée de 11), 14h (liste figée séparée : la garde d'effectif des 11 reste entière) puis 14i (les 16
  // opérations du personnel ; les 3 du terminal ont leurs cas dans les balayages du terminal). Une opération de la 14i
  // non servie est sautée et nommée ; servie, son cas est exigé (`stand-calls`, `royalty`, `closed-days` : `.cases.ts`).
  const swept = [
    ...MISSION_11B_OPERATIONS,
    ...MISSION_14H_OPERATIONS,
    ...MISSION_14I_STAFF_OPERATIONS,
    ...MISSION_14K_OPERATIONS,
    // 14m : les 15 opérations du personnel balayées ; les 2 du terminal (balayages du terminal, WP03) et les 2 de la
    // plateforme (preuves dédiées WP08, WP09, matrice `x-roles`) n'y entrent pas.
    ...MISSION_14M_STAFF_OPERATIONS,
    // Mission K (WP09) : les 9 lectures du profil par le support et les statistiques du public.
    ...MISSION_K_SWEPT_OPERATIONS,
    // Mission E (WP14) : 5 opérations de personne (fiche, désactivation, réactivation, déblocages).
    ...MISSION_E_STAFF_OPERATIONS,
    // Mission AU (WP06) : trois lectures du relais.
    ...MISSION_AU_OPERATIONS,
    // Mission AU (WP16, ADR-380) : inviter, relancer et retirer un administrateur du commerçant (MCH-08).
    ...MISSION_AU_MERCHANT_ADMINS_OPERATIONS,
    // Mission 14o (ADR-409) : les quatre graphes d'un événement.
    ...MISSION_14O_OPERATIONS,
    // Mission RS (ADR-351, ADR-413) : achats « Autre » et versements de la plateforme.
    ...MISSION_RS_OPERATIONS,
    // Mission MU (WP10, ADR-429) : virement PSP, plateforme seule.
    ...MISSION_MU_OPERATIONS,
    // Mission AL : résolution d'une anomalie (ADR-433), puis les lots suivants.
    ...MISSION_AL_SERVED_OPERATIONS,
    // Mission RE (WP07, FR-018) : liste des corrections de recharges en espèces.
    ...MISSION_RE_LIST_OPERATIONS,
    // Mission PE (ADR-477) : perte groupée, annulation d'une perte, liste des pertes.
    ...MISSION_PE_OPERATIONS,
  ];
  const servedOperations = () => swept.filter(isServed);

  beforeAll(async () => {
    w = await createMediaWorld();
    fx = { w, data: {}, secrets: [] };
    await withOwner(async (db) => {
      const person = (roles: Parameters<MediaWorld['idp']['createPerson']>[1]['roles']) =>
        w.idp.createPerson(db, { operatorId: w.ops.b, roles });
      operatorAdminB = await person([
        { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b },
      ]);
      organizerAdminB = await person([
        { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB },
      ]);
      supervisorB = await person([
        { role: 'SUPERVISOR', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB },
      ]);
      customerB = await createTestCustomer(db, w.ops.b);
      deviceB = await createTestDevice(db, { operatorId: w.ops.b });
      // Nom affiché reconnaissable des personnes de A : il ne doit jamais apparaître chez B.
      await db.query(`UPDATE app_user SET display_name = $2 WHERE operator_id = $1`, [
        w.ops.a,
        nameA,
      ]);
    });
    fx.secrets.push(
      nameA,
      w.ops.a,
      w.operatorAdminA.userId,
      w.organizerAdminA.userId,
      w.supervisorA.userId,
      w.cashierA.userId,
    );
    app = await createTestApp({ identity: w.idp });
    served = servedRoutes(app);
    for (const id of servedOperations()) await registry.cases[id]?.prepare?.(fx);
  });

  afterAll(async () => {
    await app?.close();
  });

  const send = (c: BackofficeIsolationCase, headers: Record<string, string>) => {
    const method = c.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    const req = request(app.getHttpServer())
      [method](`/v1${c.path(fx)}`)
      .set(headers)
      // Écritures idempotentes (`bo:`, mission 14i) : sans clé, la requête serait refusée en 400 avant la portée.
      .set(c.method === 'GET' ? {} : { 'Idempotency-Key': randomUUID() });
    return c.method === 'GET' || c.method === 'DELETE' ? req : req.send(c.body?.(fx) ?? {});
  };
  const bearer = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });
  const leaks = (text: string) => fx.secrets.filter((secret) => text.includes(secret));

  /** Ce qui, chez A, ne doit pas bouger pendant le balayage. */
  const stateA = async () =>
    (
      await ownerRows<Record<string, string>>(
        `SELECT (SELECT count(*) FROM audit_log WHERE operator_id = $1)::text AS audits,
                (SELECT count(*) FROM journal_transaction WHERE operator_id = $1)::text AS tx,
                (SELECT count(*) FROM app_user WHERE operator_id = $1)::text AS people,
                (SELECT count(*) FROM role_assignment r JOIN app_user u ON u.id = r.user_id
                  WHERE u.operator_id = $1 AND r.revoked_at IS NULL)::text AS roles`,
        [w.ops.a],
      )
    )[0]!;

  it('garde : 11 opérations (11b), 6 (14h), 19 (14i, dont 16 du personnel) 2 (14k) et 15 (14m, sur 19 ajoutées), toutes déclarées dans le contrat, aucun cas orphelin', () => {
    expect(MISSION_11B_OPERATIONS).toHaveLength(11);
    expect(new Set(MISSION_11B_OPERATIONS).size).toBe(11);
    expect(MISSION_11B_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_14H_OPERATIONS).toHaveLength(6);
    expect(MISSION_14I_OPERATIONS).toHaveLength(19);
    expect(MISSION_14K_OPERATIONS).toHaveLength(2);
    expect(MISSION_14K_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_14M_STAFF_OPERATIONS).toHaveLength(15);
    expect(MISSION_14M_DEVICE_OPERATIONS).toHaveLength(2);
    expect(MISSION_14M_PLATFORM_OPERATIONS).toHaveLength(2);
    expect(MISSION_14M_CONTRACT_OPERATIONS).toHaveLength(19);
    expect(new Set(MISSION_14M_CONTRACT_OPERATIONS).size).toBe(19);
    expect(MISSION_14M_CONTRACT_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_K_SWEPT_OPERATIONS).toHaveLength(9);
    expect(MISSION_K_SWEPT_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_E_STAFF_OPERATIONS).toHaveLength(5);
    expect(MISSION_E_STAFF_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_AU_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_AU_MERCHANT_ADMINS_OPERATIONS).toHaveLength(3);
    expect(MISSION_AU_MERCHANT_ADMINS_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_14O_OPERATIONS).toHaveLength(4);
    expect(MISSION_14O_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_RS_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_MU_OPERATIONS).toHaveLength(2);
    expect(MISSION_PE_OPERATIONS).toHaveLength(3);
    expect(MISSION_PE_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_MU_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_AL_SERVED_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_RE_LIST_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(new Set(swept).size).toBe(
      87 + MISSION_AL_SERVED_OPERATIONS.length + MISSION_RE_LIST_OPERATIONS.length,
    );
    expect(MISSION_14I_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(MISSION_14H_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(Object.keys(registry.cases).filter((id) => !swept.includes(id))).toEqual([]);
    for (const [id, c] of Object.entries(registry.cases)) expect(c.operationId).toBe(id);
  });

  it('chaque opération servie a un cas ; les autres sont sautées et nommées', () => {
    const missing: string[] = [];
    for (const id of swept) {
      if (!isServed(id)) {
        console.info(`skipped: ${id} (route non servie)`);
        continue;
      }
      if (!(id in registry.cases)) missing.push(id);
    }
    expect(missing).toEqual([]);
    // Le profil du personnel est servi par ce lot : sa détection ne doit pas être laxiste.
    expect(servedOperations()).toContain('getStaffProfile');
  });

  it('détection des routes servies : routes déjà servies à paramètre de chemin comptées servies', () => {
    for (const id of ['getMediaAdmin', 'getMediaBatch', 'getPayment']) {
      expect(contract.get(id)!.path).toMatch(/\{[^}]+\}/);
      expect({ id, served: servedAnywhere(id) }).toEqual({ id, served: true });
    }
  });

  it('personnel de B (OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR, CASHIER) : refus, jamais de donnée de A', async () => {
    const before = await stateA();
    const problems: string[] = [];
    let calls = 0;
    const callers: Array<[string, TestPerson]> = [
      ['OPERATOR_ADMIN de B', operatorAdminB],
      ['ORGANIZER_ADMIN de B', organizerAdminB],
      ['SUPERVISOR de B', supervisorB],
      ['CASHIER de B', w.cashierB],
    ];
    for (const id of servedOperations()) {
      const c = registry.cases[id];
      if (!c) continue;
      for (const [label, person] of callers) {
        const res = await send(c, bearer(person));
        calls += 1;
        const refused = res.status === 403 || res.status === 404;
        const allowed = c.selfScoped === true && [200, 201].includes(res.status);
        if (!refused && !allowed) problems.push(`${id} par ${label} : ${res.status}`);
        for (const secret of leaks(res.text)) problems.push(`${id} par ${label} : fuite ${secret}`);
      }
    }
    expect(problems).toEqual([]);
    expect(calls).toBeGreaterThan(0);
    expect(await stateA()).toEqual(before);
  });

  it('sans jeton : 401 ; festivalier de B : refus ; terminal de B : refus', async () => {
    const before = await stateA();
    const problems: string[] = [];
    for (const id of servedOperations()) {
      const c = registry.cases[id];
      if (!c) continue;
      const none = await send(c, {});
      if (none.status !== 401) problems.push(`${id} sans jeton : ${none.status}`);
      for (const [label, headers] of [
        ['festivalier de B', customerB.headers],
        ['terminal de B', deviceB.headers],
      ] as const) {
        const res = await send(c, headers);
        if (![401, 403].includes(res.status)) problems.push(`${id} par ${label} : ${res.status}`);
        for (const secret of leaks(res.text)) problems.push(`${id} par ${label} : fuite ${secret}`);
      }
    }
    expect(problems).toEqual([]);
    expect(await stateA()).toEqual(before);
  });

  it('témoin : le personnel de A atteint ses propres données (les refus viennent de l’isolement)', async () => {
    const c = registry.cases.getStaffProfile!;
    const res = await send(c, bearer(w.operatorAdminA));
    expect(res.status).toBe(200);
    expect(res.text).toContain(nameA);
    expect(res.text).toContain(w.ops.a);
  });
});
