// Bornes de l'accès P10 (ADR-430, OP-N388) : pour toute action du registre autre que
// `PSP_SETTLEMENT`, une personne de la plateforme reçoit, sur la demande d'un prestataire, la
// même réponse (statut et corps) que pour un identifiant inconnu, et rien ne change. La liste des
// actions vient du registre, du contrat et de la contrainte de la base : une action ajoutée plus
// tard est couverte d'office.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { ApprovalActionRegistry } from '../../../src/approval/action-registry';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import {
  createSettlementWorld,
  decide,
  pending,
  readRequest,
  server,
  bearer,
  type SettlementWorld,
} from './psp-settlement-fixtures';

jest.setTimeout(300_000);

const CONTRACT = join(__dirname, '../../../../../packages/contracts/openapi.yaml');
const OPEN_ACTION = 'PSP_SETTLEMENT';

async function everyAction(s: SettlementWorld): Promise<string[]> {
  const registry = s.app.get(ApprovalActionRegistry, { strict: false });
  const contract = parse(readFileSync(CONTRACT, 'utf8')) as {
    components: { schemas: { ApprovalAction: { enum: string[] } } };
  };
  const [constraint] = await ownerRows<{ def: string }>(
    `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
      WHERE conname = 'approval_request_action_check'`,
  );
  const inBase = [...constraint!.def.matchAll(/'([A-Z_]+)'::text/g)].map((m) => m[1]!);
  const registered = registry.all().map((d) => d.action as string);
  expect(registered).toContain(OPEN_ACTION);
  expect(registered.length).toBeGreaterThan(20);
  expect(inBase.length).toBeGreaterThan(20);
  // Une action du registre absente de la base ne pourrait pas être amorcée : échec, pas oubli.
  expect(registered.filter((a) => !inBase.includes(a))).toEqual([]);
  return [...new Set([...registered, ...contract.components.schemas.ApprovalAction.enum])].filter(
    (action) => action !== OPEN_ACTION && inBase.includes(action),
  );
}

describe('accès de la plateforme à la demande d’un prestataire : PSP_SETTLEMENT seule', () => {
  let s: SettlementWorld;
  let stale: TestPerson;
  const ids = new Map<string, string>();
  let platformActions: string[] = [];

  beforeAll(async () => {
    s = await createSettlementWorld();
    // Écoute posée une fois : des appels simultanés partagent le serveur sans que l'un le ferme.
    await s.app.listen(0, '127.0.0.1');
    stale = { ...s.admin2, token: await s.w.idp.accessToken(s.admin2.subject, { auth_time: 1 }) };
    const registry = s.app.get(ApprovalActionRegistry, { strict: false });
    const all = await everyAction(s);
    platformActions = all.filter((action) => registry.get(action)?.platform === true);
    expect(platformActions.length).toBeGreaterThan(0);
    const actions = all.filter((action) => !platformActions.includes(action));
    await withOwner(async (db) => {
      for (const action of actions) {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
           VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id`,
          [
            s.w.ops.a,
            action,
            s.ledger,
            JSON.stringify({
              ledger_id: s.ledger,
              scope_type: 'EVENT',
              scope_id: s.w.ids.eventA,
              secret: `SECRET-${action}`,
            }),
            s.w.operatorAdminA.userId,
          ],
        );
        ids.set(action, rows[0]!.id);
      }
    });
  });
  afterAll(async () => {
    await s.app.close();
  });

  /** Statut et corps, hors identifiants propres à la requête (`instance`, `request_id`). */
  const shape = (res: { status: number; body: Record<string, unknown> }, id: string) => ({
    status: res.status,
    body: JSON.parse(
      JSON.stringify({ ...res.body, request_id: undefined, instance: undefined }).replaceAll(
        id,
        'ID',
      ),
    ) as unknown,
  });

  type Call = (who: TestPerson, id: string) => ReturnType<typeof readRequest>;
  const calls: Array<[string, Call]> = [
    ['get', (who, id) => readRequest(s, who, id)],
    ['approve', (who, id) => decide(s, who, id)],
    ['reject', (who, id) => decide(s, who, id, 'reject')],
    // Refus sans note : la validation du corps passe avant la recherche, comme avant.
    [
      'reject sans note',
      (who, id) =>
        server(s)
          .post(`/v1/approval-requests/${id}/reject`)
          .set(bearer(who))
          .set('Idempotency-Key', randomUUID())
          .send({}),
    ],
  ];

  /** Les seules demandes de son prestataire : une autre suite peut écrire dans la même base. */
  const ownRequests = () =>
    ownerRows('SELECT * FROM approval_request WHERE operator_id = $1 ORDER BY id', [s.w.ops.a]);

  // Chaque appel fait chercher la garde chez tous les prestataires, un à un (plus de 170 dans une
  // base remplie) : l'un après l'autre, les quelque 240 appels dépassent le délai de la suite.
  const AT_ONCE = 8;

  it('chaque autre action : réponse d’un identifiant inconnu, connexion récente ou non', async () => {
    const before = await ownRequests();
    expect(before.length).toBeGreaterThanOrEqual(ids.size);
    const persons = [
      ['récente', s.admin2],
      ['ancienne', stale],
    ] as const;
    const expected = new Map<string, unknown>();
    for (const [label, call] of calls)
      for (const [age, who] of persons) {
        const unknown = randomUUID();
        const res = await call(who, unknown);
        expect(res.status).toBe(label === 'reject sans note' ? 400 : 404);
        expected.set(`${label} ${age}`, shape(res, unknown));
      }
    const cases = [...ids].flatMap(([action, id]) =>
      calls.flatMap(([label, call]) =>
        persons.map(([age, who]) => async (): Promise<string | null> => {
          const res = await call(who, id);
          return JSON.stringify(shape(res, id)) !==
            JSON.stringify(expected.get(`${label} ${age}`)) || res.text.includes('SECRET-')
            ? `${action} ${label} ${age} : ${res.status} ${res.text}`
            : null;
        }),
      ),
    );
    expect(cases).toHaveLength(ids.size * calls.length * persons.length);
    const problems: string[] = [];
    for (let i = 0; i < cases.length; i += AT_ONCE) {
      const found = await Promise.all(cases.slice(i, i + AT_ONCE).map((run) => run()));
      problems.push(...found.filter((p): p is string => p !== null));
    }
    expect(problems).toEqual([]);
    expect(await ownRequests()).toEqual(before);
    const list = await server(s).get('/v1/approval-requests?limit=200').set(bearer(s.admin2));
    expect(list.status).toBe(200);
    const listed = (list.body.data as Array<{ approval_request_id: string }>).map(
      (r) => r.approval_request_id,
    );
    // Des demandes de plateforme d'autres suites peuvent y figurer : aucune d'un prestataire.
    expect(listed.filter((id) => [...ids.values()].includes(id))).toEqual([]);
  });

  it('personne de la plateforme sans PLATFORM_ADMIN : la demande de virement ne se devine pas', async () => {
    const norole = await withOwner((db) =>
      s.w.idp.createPerson(db, { operatorId: null, roles: [] }),
    );
    const old = { ...norole, token: await s.w.idp.accessToken(norole.subject, { auth_time: 1 }) };
    const id = await pending(s, 1);
    const before = await ownerRows('SELECT * FROM approval_request WHERE id = $1', [id]);
    for (const [label, call] of calls.slice(0, 3))
      for (const [age, who] of [
        ['récente', norole],
        ['ancienne', old],
      ] as const) {
        const unknown = randomUUID();
        const expected = shape(await call(who, unknown), unknown);
        expect([label, age, expected.status]).toEqual([label, age, 403]);
        expect([label, age, shape(await call(who, id), id)]).toEqual([label, age, expected]);
      }
    expect(await ownerRows('SELECT * FROM approval_request WHERE id = $1', [id])).toEqual(before);
  });

  it('actions de niveau plateforme : jamais chez un prestataire, lecture inchangée', async () => {
    const registry = s.app.get(ApprovalActionRegistry, { strict: false });
    for (const action of platformActions) {
      expect(registry.get(action)?.platform).toBe(true);
      const insert = (operatorId: string | null) =>
        withOwner((db) =>
          db.query<{ id: string }>(
            `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
             VALUES ($1, $2, NULL, '{}'::jsonb, $3) RETURNING id`,
            [operatorId, action, s.admin1.userId],
          ),
        );
      await expect(insert(s.w.ops.a)).rejects.toMatchObject({
        constraint: 'approval_request_platform_scope',
      });
      // Demande de plateforme : aucune connexion récente exigée, comme avant.
      const { rows } = await insert(null);
      expect((await readRequest(s, stale, rows[0]!.id)).status).toBe(200);
    }
  });
});
