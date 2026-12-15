// Monde commun des preuves de clôture de la mission E (WP14) : un prestataire A avec deux organisateurs, leurs
// événements (dont un clos), des commerçants (interne, externe, d'un autre organisateur), les cinq administrateurs de la
// matrice et un prestataire B à un seul `OPERATOR_ADMIN`. Amorçage en propriétaire seulement ; tout appel de test passe
// ensuite par l'API. Aucun secret réel, aucun serveur d'identité du porteur : le faux du royaume des terminaux.
import { randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { Client } from 'pg';
import request from 'supertest';
import type { Role, ScopeType } from '../../../src/identity/principal';
import { createTestApp, testPinDigester } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';
import { seedVendor } from '../vendors/vendor-fixtures';

export type Admin =
  | 'PLATFORM_ADMIN'
  | 'OPERATOR_ADMIN'
  | 'ORGANIZER_ADMIN'
  | 'MERCHANT_ADMIN'
  | 'SUPERVISOR';

export interface RoleSpec {
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
}

export interface Reply {
  status: number;
  body: Record<string, unknown>;
  text: string;
  /** Durée de l'appel, en millisecondes. */
  ms: number;
}

export interface StaffRightsWorld {
  idp: FakeIdp;
  app: INestApplication;
  ops: Operators;
  ids: {
    org1: string;
    org2: string;
    event1: string;
    event2: string;
    eventClosed: string;
    /** Commerçant interne de l'organisateur 1 (participation `INTERNAL` à l'événement 1). */
    merchant1: string;
    /** Commerçant externe de l'organisateur 1 (participation `EXTERNAL`). */
    merchantExt: string;
    /** Commerçant de l'organisateur 2. */
    merchant2: string;
  };
  /** Les cinq administrateurs de la matrice (personnes réelles du faux serveur d'identité). */
  people: Record<Admin, TestPerson>;
  /** Second `OPERATOR_ADMIN` de A (le premier n'est jamais « le dernier »). */
  opAdmin2: TestPerson;
  orgAdmin2: TestPerson;
  /** Seul `OPERATOR_ADMIN` du prestataire B. */
  opAdminB: TestPerson;
  /** Appel de l'API au nom d'une personne (jeton du royaume `cashless`), clé d'idempotence fraîche. */
  call(
    token: string | null,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<Reply>;
  /** Personne neuve du prestataire A (amorçage), avec ses rôles ; `createdBy` : sa descendance directe. */
  makePerson(input: {
    operatorId?: string | null;
    createdBy?: string | null;
    roles?: RoleSpec[];
    disabled?: boolean;
  }): Promise<{ userId: string; subject: string; assignmentIds: string[] }>;
  /** Vendeur neuf (empreinte réelle de 6 chiffres `pin`) du commerçant donné ; rend son identifiant. */
  makeVendor(merchantId: string, pin?: string): Promise<string>;
  close(): Promise<void>;
}

export async function createStaffRightsWorld(): Promise<StaffRightsWorld> {
  const idp = await FakeIdp.create();
  const ops = await createOperators();
  const ids = {
    org1: randomUUID(),
    org2: randomUUID(),
    event1: randomUUID(),
    event2: randomUUID(),
    eventClosed: randomUUID(),
    merchant1: randomUUID(),
    merchantExt: randomUUID(),
    merchant2: randomUUID(),
  };
  const people = {} as Record<Admin, TestPerson>;
  let opAdmin2!: TestPerson;
  let orgAdmin2!: TestPerson;
  let opAdminB!: TestPerson;
  await withOwner(async (db) => {
    const jurisdiction = randomUUID();
    await db.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
       VALUES ($1, 'SN', $2, '2026-01-01', 'ORGANIZER')`,
      [jurisdiction, randomInt(1_000_000, 2_000_000_000)],
    );
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
         ($1, 'ORGANIZER', $5, 'Organisateur 1', 'SN', NULL),
         ($2, 'ORGANIZER', $5, 'Organisateur 2', 'SN', NULL),
         ($3, 'MERCHANT', $5, 'Commerçant interne 1', 'SN', $1),
         ($4, 'MERCHANT', $5, 'Commerçant de 2', 'SN', $2),
         ($6, 'MERCHANT', $5, 'Commerçant externe 1', 'SN', $1)`,
      [ids.org1, ids.org2, ids.merchant1, ids.merchant2, ops.a, ids.merchantExt],
    );
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES
         ($1, $3, $4, 'Festival 1', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER'),
         ($2, $3, $5, 'Festival 2', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER')`,
      [ids.event1, ids.event2, ops.a, ids.org1, ids.org2, jurisdiction],
    );
    // Un événement déjà clos (seule voie de passage : set_event_status, trop longue ici).
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
       SELECT $1, operator_id, organizer_id, 'Clos', currency, timezone, jurisdiction_id, funds_holder, 'CLOSED'
         FROM event WHERE id = $2`,
      [ids.eventClosed, ids.event1],
    );
    await db.query(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to) VALUES
         (gen_random_uuid(), $1, $2, $3, 'INTERNAL', $4),
         (gen_random_uuid(), $1, $2, $5, 'EXTERNAL', $5)`,
      [ops.a, ids.event1, ids.merchant1, ids.org1, ids.merchantExt],
    );
    const person = (operatorId: string | null, roles: RoleSpec[]) =>
      idp.createPerson(db, { operatorId, roles });
    people.PLATFORM_ADMIN = await person(null, [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }]);
    people.OPERATOR_ADMIN = await person(ops.a, [
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a },
    ]);
    opAdmin2 = await person(ops.a, [
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a },
    ]);
    people.ORGANIZER_ADMIN = await person(ops.a, [
      { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ids.org1 },
    ]);
    orgAdmin2 = await person(ops.a, [
      { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ids.org2 },
    ]);
    people.MERCHANT_ADMIN = await person(ops.a, [
      { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: ids.merchant1 },
    ]);
    people.SUPERVISOR = await person(ops.a, [
      { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: ids.event1 },
    ]);
    opAdminB = await person(ops.b, [
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.b },
    ]);
  });
  const app = await createTestApp({ identity: idp, vendorPin: true });

  const call: StaffRightsWorld['call'] = async (token, method, path, body, headers) => {
    let req = request(app.getHttpServer())[method === 'GET' ? 'get' : 'post'](`/v1${path}`);
    if (token) req = req.set('Authorization', `Bearer ${token}`);
    if (method === 'POST') req = req.set('Idempotency-Key', randomUUID());
    if (headers) req = req.set(headers);
    const started = performance.now();
    const res = method === 'GET' ? await req : await req.send(body ?? {});
    const ms = performance.now() - started;
    return { status: res.status, body: res.body as Record<string, unknown>, text: res.text, ms };
  };

  const makePerson: StaffRightsWorld['makePerson'] = (input) =>
    withOwner(async (db: Client) => {
      const operatorId = input.operatorId === undefined ? ops.a : input.operatorId;
      const subject = `sub-${randomUUID()}`;
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO app_user (operator_id, issuer, subject, email, display_name, created_by)
         VALUES ($1, $2, $3, $4, 'Personne de la matrice', $5) RETURNING id`,
        [operatorId, idp.config.issuer, subject, `${subject}@test.local`, input.createdBy ?? null],
      );
      const userId = rows[0]!.id;
      const assignmentIds: string[] = [];
      for (const r of input.roles ?? []) {
        const res = await db.query<{ id: string }>(
          `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [userId, r.role, r.scopeType, r.scopeId ?? null],
        );
        assignmentIds.push(res.rows[0]!.id);
      }
      if (input.disabled)
        await db.query(
          `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1`,
          [userId],
        );
      return { userId, subject, assignmentIds };
    });

  const makeVendor: StaffRightsWorld['makeVendor'] = async (merchantId, pin = '135790') => {
    const pinHash = await testPinDigester().hash(pin);
    return withOwner((db) =>
      seedVendor(db, {
        operatorId: ops.a,
        merchantId,
        actorId: people.OPERATOR_ADMIN.userId,
        displayName: `Vendeur ${randomUUID().slice(0, 8)}`,
        pinHash,
      }),
    );
  };

  return {
    idp,
    app,
    ops,
    ids,
    people,
    opAdmin2,
    orgAdmin2,
    opAdminB,
    call,
    makePerson,
    makeVendor,
    close: () => app.close(),
  };
}
