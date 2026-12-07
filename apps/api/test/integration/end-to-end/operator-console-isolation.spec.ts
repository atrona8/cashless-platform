// Balayage d'isolement de la console du prestataire (mission 14f, WP03 ; NFR-003, SC-004). Les 5 opérations de
// `OPERATOR_CONSOLE_OPERATIONS` (liste figée, recoupée avec le contrat) sont appelées sur le prestataire A par le
// personnel du prestataire B : 404 pour son administrateur, jamais un succès, aucune valeur propre à A dans la
// réponse, aucun audit ni journal créé ; puis sans jeton (401), festivalier et terminal (refus). Une opération SERVIE
// sans cas du registre fait échouer le test ; une opération pas encore servie est sautée et NOMMÉE.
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
import { seedConsoleWorld, type WorldIds } from '../operator-console/console-world';
import {
  loadCases,
  OPERATOR_CONSOLE_OPERATIONS,
  type BackofficeFixture,
  type BackofficeIsolationCase,
} from './operator-console-isolation-cases/registry';

jest.setTimeout(300_000);

const CONTRACT = join(__dirname, '../../../../../packages/contracts/openapi.yaml');
const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
const shape = (path: string): string => path.replace(/\{[^}]+\}|:[A-Za-z_]+/g, '{}');

interface RouteLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

function contractRoutes(): Map<string, { method: string; path: string }> {
  const contract = parse(readFileSync(CONTRACT, 'utf8')) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const out = new Map<string, { method: string; path: string }>();
  for (const [path, operations] of Object.entries(contract.paths))
    for (const method of METHODS) {
      const id = operations[method]?.operationId;
      if (id) out.set(id, { method: method.toUpperCase(), path });
    }
  return out;
}

/** Routes inscrites dans Nest (table Express), préfixe `/v1` retiré. */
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

describe('balayage d’isolement de la console du prestataire (mission 14f)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let operatorAdminB: TestPerson;
  let organizerAdminB: TestPerson;
  let customerB: TestCustomer;
  let deviceB: TestDevice;
  let worldA: WorldIds;
  let fx: BackofficeFixture;
  const registry = loadCases();
  const contract = contractRoutes();
  let served: Set<string>;
  const isServed = (operationId: string): boolean => {
    const route = contract.get(operationId);
    return route !== undefined && served.has(`${route.method} ${shape(route.path)}`);
  };
  const servedOperations = () => OPERATOR_CONSOLE_OPERATIONS.filter(isServed);

  beforeAll(async () => {
    w = await createMediaWorld();
    fx = { w, data: {}, secrets: [] };
    await withOwner(async (db) => {
      worldA = await seedConsoleWorld(db, w.ops.a, { label: 'SECRET-ALPHA', amountBase: 3 });
      await seedConsoleWorld(db, w.ops.b, { label: 'BRAVO' });
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      organizerAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
      customerB = await createTestCustomer(db, w.ops.b);
      deviceB = await createTestDevice(db, { operatorId: w.ops.b });
    });
    // Valeurs propres à A : noms, identifiants, montants (3 x 1 000 = 3 000 ; 3 x 1 500 = 4 500).
    fx.secrets.push(
      'SECRET-ALPHA',
      w.ops.a,
      worldA.live1,
      worldA.liveEnded,
      worldA.liveEur,
      worldA.organizer1,
      worldA.anomalyRefund1,
      worldA.anomalyRefund2,
      '4500',
    );
    app = await createTestApp({ identity: w.idp });
    served = servedRoutes(app);
  });
  afterAll(async () => {
    await app?.close();
  });

  const send = (c: BackofficeIsolationCase, headers: Record<string, string>) => {
    const method = c.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    const req = request(app.getHttpServer())
      [method](`/v1${c.path(fx)}`)
      .set(c.method === 'GET' ? headers : { 'Idempotency-Key': randomUUID(), ...headers });
    return c.method === 'GET' || c.method === 'DELETE' ? req : req.send(c.body?.(fx) ?? {});
  };
  const bearer = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });
  const leaks = (text: string) => fx.secrets.filter((secret) => text.includes(secret));
  const stateA = async () =>
    (
      await ownerRows<Record<string, string>>(
        `SELECT (SELECT count(*) FROM audit_log WHERE operator_id = $1)::text AS audits,
                (SELECT count(*) FROM journal_transaction WHERE operator_id = $1)::text AS tx,
                (SELECT count(*) FROM anomaly WHERE operator_id = $1)::text AS anomalies,
                (SELECT count(*) FROM psp_topup WHERE operator_id = $1)::text AS topups`,
        [w.ops.a],
      )
    )[0]!;

  it('garde : 5 opérations, toutes déclarées dans le contrat, aucun cas orphelin', () => {
    expect(OPERATOR_CONSOLE_OPERATIONS).toHaveLength(5);
    expect(new Set(OPERATOR_CONSOLE_OPERATIONS).size).toBe(5);
    expect(OPERATOR_CONSOLE_OPERATIONS.filter((id) => !contract.has(id))).toEqual([]);
    expect(
      Object.keys(registry.cases).filter((id) => !OPERATOR_CONSOLE_OPERATIONS.includes(id)),
    ).toEqual([]);
    for (const [id, c] of Object.entries(registry.cases)) expect(c.operationId).toBe(id);
  });

  it('chaque opération servie a un cas ; les autres sont sautées et nommées', () => {
    const missing: string[] = [];
    for (const id of OPERATOR_CONSOLE_OPERATIONS) {
      if (!isServed(id)) {
        console.info(`skipped: ${id} (route non servie)`);
        continue;
      }
      if (!(id in registry.cases)) missing.push(id);
    }
    expect(missing).toEqual([]);
    expect(servedOperations()).toEqual(
      expect.arrayContaining(['getOperatorDashboard', 'getOperatorAppLedger']),
    );
  });

  it('personnel de B : 404 pour son administrateur, refus pour les autres, jamais de valeur de A', async () => {
    const before = await stateA();
    const problems: string[] = [];
    let calls = 0;
    for (const id of servedOperations()) {
      const c = registry.cases[id];
      if (!c) continue;
      const admin = await send(c, bearer(operatorAdminB));
      calls += 1;
      if (admin.status !== 404) problems.push(`${id} par OPERATOR_ADMIN de B : ${admin.status}`);
      const organizer = await send(c, bearer(organizerAdminB));
      calls += 1;
      if (![403, 404].includes(organizer.status))
        problems.push(`${id} par ORGANIZER_ADMIN de B : ${organizer.status}`);
      for (const res of [admin, organizer])
        for (const secret of leaks(res.text)) problems.push(`${id} : fuite ${secret}`);
    }
    expect(problems).toEqual([]);
    expect(calls).toBeGreaterThan(0);
    expect(await stateA()).toEqual(before);
  });

  it('sans jeton : 401 ; festivalier de B : refus ; terminal de B : refus', async () => {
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
  });

  it('témoin : l’administrateur de A atteint ses propres données ; la lecture ne crée aucune trace', async () => {
    const before = await stateA();
    for (const id of ['getOperatorDashboard', 'getOperatorAppLedger']) {
      const res = await send(registry.cases[id]!, bearer(w.operatorAdminA));
      expect(res.status).toBe(200);
    }
    const dashboard = await send(registry.cases.getOperatorDashboard!, bearer(w.operatorAdminA));
    expect(dashboard.text).toContain('SECRET-ALPHA');
    expect(await stateA()).toEqual(before);
  });
});
