// Déploiement de la coupure sous un propriétaire du schéma NOSUPERUSER NOBYPASSRLS, comme sur RDS
// (mission AL, WP15 ; ADR-436, précision du 28/12/2026) : la section 37 de post-roles.sql est
// rejouée par lui ; il n'hérite d'aucun des rôles coupés, donc d'aucune de leurs politiques RLS :
// une écriture d'audit par prestataire et une décision à deux par l'API fonctionnent encore.
// Les objets du schéma sont donnés à `al15_schema` après les migrations : elles ne passent pas sous
// NOBYPASSRLS sur une base neuve (0061, antérieur à AL). `identify_person` (authentification) reste
// aussi à `postgres` : sous NOBYPASSRLS elle échoue déjà (22P02), sans ou avec la section 37, et plus
// aucune requête ne serait identifiée. Rôle commun au serveur : créé et retiré ici ; la base est
// recréée avant et après.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { resetDatabase, withOwner } from '../../support/db';
import { DemoApprovalModule } from '../../support/demo-approval-action';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators } from '../transverse/fixtures';

jest.setTimeout(120_000);

const OWNER = 'al15_schema';
const CUTTER = 'ledger_tx_cutter';

const section37 = (): string => {
  const file = readFileSync(
    join(__dirname, '../../../../../packages/ledger-sql/post-roles.sql'),
    'utf8',
  );
  const start = file.indexOf('-- 37. Mission AL, lot WP15');
  const end = file.indexOf('\n-- 38.', start);
  expect(start).toBeGreaterThan(0);
  return file.slice(start, end < 0 ? undefined : end);
};

/** Donne au rôle la base et les objets du schéma public (hors extensions), comme s'il les avait créés. */
const HAND_OVER = `
DO $$
DECLARE o record;
BEGIN
  EXECUTE format('ALTER DATABASE %I OWNER TO ${OWNER}', current_database());
  FOR o IN
    SELECT c.oid::regclass::text AS name,
           CASE c.relkind WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW'
                          WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END AS kind
      FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'S')
       AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid
                        AND (d.deptype = 'e' OR (c.relkind = 'S' AND d.deptype IN ('a', 'i'))))
  LOOP EXECUTE format('ALTER %s %s OWNER TO ${OWNER}', o.kind, o.name); END LOOP;
  FOR o IN
    SELECT p.oid::regprocedure::text AS name FROM pg_proc p
     WHERE p.pronamespace = 'public'::regnamespace AND p.proname <> 'identify_person'
       AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP EXECUTE format('ALTER ROUTINE %s OWNER TO ${OWNER}', o.name); END LOOP;
END $$`;

describe('coupure : déploiement sous un propriétaire du schéma sans pouvoir', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let operators: { a: string; b: string };
  let listed: string[];
  let author: TestPerson;
  let approver: TestPerson;
  let authorB: TestPerson;
  let approverB: TestPerson;
  const organizer = { a: randomUUID(), b: randomUUID() };

  const dropOwnerRole = (): Promise<void> =>
    withOwner(async (db) => {
      const { rowCount } = await db.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [OWNER]);
      if (!rowCount) return;
      // CASCADE : retire aussi les appartenances qu'il a lui-même données au rôle de coupure.
      for (const role of [...(listed ?? []), CUTTER])
        await db.query(`REVOKE ${role} FROM ${OWNER} CASCADE`);
      await db.query(`DROP ROLE ${OWNER}`);
    });

  beforeAll(async () => {
    resetDatabase();
    idp = await FakeIdp.create();
    operators = await createOperators();
    await withOwner(async (db) => {
      listed = (await db.query('SELECT long_transaction_cut_roles() AS r')).rows[0].r as string[];
    });
    await dropOwnerRole();
    await withOwner(async (db) => {
      await db.query(`CREATE ROLE ${OWNER} NOLOGIN CREATEROLE NOSUPERUSER NOBYPASSRLS`);
      // Ce que reçoit d'office, sur RDS, celui qui a créé ces rôles : ADMIN, sans héritage ni SET.
      for (const role of [...listed, CUTTER])
        await db.query(`GRANT ${role} TO ${OWNER} WITH ADMIN TRUE, INHERIT FALSE, SET FALSE`);
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES
           ($1, 'ORGANIZER', $3, 'Organisateur A', 'SN'),
           ($2, 'ORGANIZER', $4, 'Organisateur B', 'CI')`,
        [organizer.a, organizer.b, operators.a, operators.b],
      );
      const admin = (operatorId: string, organizerId: string) =>
        idp.createPerson(db, {
          operatorId,
          roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizerId }],
        });
      author = await admin(operators.a, organizer.a);
      approver = await admin(operators.a, organizer.a);
      authorB = await admin(operators.b, organizer.b);
      approverB = await admin(operators.b, organizer.b);
      await db.query(HAND_OVER);
      await db.query(`SET ROLE ${OWNER}`);
      await db.query(section37()); // premier déploiement : les fonctions changent de propriétaire
      await db.query(section37()); // rejeu : elles appartiennent déjà au rôle de coupure
      const { rows } = await db.query('SELECT current_user::text AS me');
      expect(rows[0].me).toBe(OWNER); // le rôle de la session est rendu
    });
    app = await createTestApp({ identity: idp, imports: [DemoApprovalModule] });
  });

  afterAll(async () => {
    await app?.close();
    resetDatabase();
    await dropOwnerRole();
  });

  it('le propriétaire du schéma n’hérite d’aucun rôle coupé et ne peut pas prendre le rôle dédié', async () => {
    await withOwner(async (db) => {
      const { rows } = await db.query(
        `SELECT n FROM unnest($1::text[]) n
          WHERE pg_has_role('${OWNER}', n, 'USAGE') OR pg_has_role('${OWNER}', n, 'SET')`,
        [[...listed, CUTTER]],
      );
      expect(rows).toEqual([]);
      const members = await db.query(
        `SELECT member::regrole::text AS member, inherit_option, set_option
           FROM pg_auth_members WHERE roleid = '${CUTTER}'::regrole`,
      );
      expect(members.rows).toEqual([{ member: OWNER, inherit_option: false, set_option: false }]);
      const { rows: owners } = await db.query(
        `SELECT DISTINCT pg_get_userbyid(proowner)::text AS owner FROM pg_proc
          WHERE proname IN ('long_transaction_candidates', 'cut_long_transaction',
                            'ops_terminate_long_transactions')`,
      );
      expect(owners).toEqual([{ owner: CUTTER }]);
      await db.query('SET ROLE cashless_maint');
      const { rows: config } = await db.query('SELECT * FROM ops_terminate_long_transactions()');
      expect(config).toEqual([]);
    });
  });

  it('une décision à deux par l’API et une écriture d’audit par prestataire fonctionnent', async () => {
    for (const [who, second, organizerId, operatorId] of [
      [author, approver, organizer.a, operators.a],
      [authorB, approverB, organizer.b, operators.b],
    ] as const) {
      const post = (person: TestPerson, path: string, body: object = {}) =>
        request(app.getHttpServer())
          .post(path)
          .set('Authorization', `Bearer ${person.token}`)
          .set('Idempotency-Key', randomUUID())
          .send(body);
      const created = await post(who, '/v1/__test/demo-adjustments', {
        organizer_id: organizerId,
        note: `al15-${randomUUID()}`,
      });
      expect(created.status).toBe(202);
      const id = created.body.approval_request_id as string;
      const approved = await post(second, `/v1/approval-requests/${id}/approve`, { note: 'Vu' });
      expect(approved.status).toBe(200);
      expect(approved.body).toMatchObject({ status: 'EXECUTED' });
      await withOwner(async (db) => {
        const { rows } = await db.query(
          'SELECT action, operator_id FROM audit_log WHERE object_id = $1 ORDER BY seq',
          [id],
        );
        expect(rows).toEqual([
          { action: 'APPROVAL_REQUESTED', operator_id: operatorId },
          { action: 'APPROVAL_EXECUTED', operator_id: operatorId },
        ]);
      });
    }
  });
});
