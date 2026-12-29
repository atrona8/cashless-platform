// Intégration (mission AL, WP05 ; FR-007) : deux écritures simultanées de règles de frais d'une
// même portée se suivent (verrou consultatif pris avant le contrôle), sur chaque voie d'écriture.
// Les deux requêtes sont retenues par un verrou de table (lectures permises, écritures en attente),
// puis relâchées ensemble : sans le verrou consultatif, toutes deux ont déjà passé leur contrôle.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApiConfigFixture, type ApiConfigFixture } from '../../scenario/api-config-fixture';
import { createTestApp } from '../../support/app';
import { OWNER_URL, connect, withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';

jest.setTimeout(180_000);

describe('règles de frais : écritures simultanées', () => {
  let app: INestApplication;
  let fx: ApiConfigFixture;
  let secondOrganizerAdmin: TestPerson;

  beforeAll(async () => {
    const idp = await FakeIdp.create();
    app = await createTestApp({ identity: idp });
    fx = await createApiConfigFixture(app, idp);
    secondOrganizerAdmin = await withOwner((db) =>
      idp.createPerson(db, {
        operatorId: fx.parties.OPE,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: fx.parties.ORG }],
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (who: TestPerson, path: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', randomUUID())
      .send(body);
  const base = () => `/v1/operators/${fx.parties.OPE}`;

  /** Lance les requêtes pendant que les écritures de `fee_rule` attendent, puis les relâche. */
  async function together(send: Array<() => PromiseLike<request.Response>>) {
    const holder = await connect(OWNER_URL);
    // Autre connexion : dans la transaction qui tient le verrou, `pg_stat_activity` est figée.
    const observer = await connect(OWNER_URL);
    try {
      await holder.query('BEGIN');
      await holder.query('LOCK TABLE fee_rule IN EXCLUSIVE MODE');
      const { rows } = await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const pending = send.map((one) => Promise.resolve(one()));
      const deadline = Date.now() + 15_000;
      for (;;) {
        // Celles qui attendent ce verrou, et celles qui attendent l'une d'elles.
        const waiting = await observer.query<{ n: number }>(
          `WITH first AS (SELECT pid FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid)))
           SELECT count(*)::int AS n FROM pg_stat_activity a
            WHERE a.pid IN (SELECT pid FROM first)
               OR pg_blocking_pids(a.pid) && ARRAY(SELECT pid FROM first)`,
          [rows[0]!.pid],
        );
        if (waiting.rows[0]!.n >= send.length) break;
        if (Date.now() > deadline) throw new Error('les requêtes ne se sont pas retrouvées');
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      await holder.query('COMMIT');
      return await Promise.all(pending);
    } finally {
      await holder.end();
      await observer.end();
    }
  }

  const statuses = (responses: request.Response[]) => responses.map((r) => r.status).sort();
  const openRules = (scopeId: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<{ n: number }>(
            'SELECT count(*)::int AS n FROM fee_rule WHERE scope_id = $1 AND valid_to IS NULL',
            [scopeId],
          )
        ).rows[0]!.n,
    );
  const close = (scopeId: string) =>
    withOwner((db) =>
      db.query(
        'UPDATE fee_rule SET valid_to = clock_timestamp() WHERE scope_id = $1 AND valid_to IS NULL',
        [scopeId],
      ),
    );
  const psp = (over: object = {}) => ({
    scope_type: 'PSP_CONFIGURATION',
    scope_id: fx.pspConfigurations.WAVE,
    payer_purpose: 'ORG_FPSP',
    beneficiary_purpose: 'PSP_FRAIS',
    basis: 'TOPUP_AMOUNT',
    fixed_amount: 10,
    trigger: 'REALTIME',
    ...over,
  });
  const commission = (participationId: string, over: object = {}) => ({
    scope_type: 'PARTICIPATION',
    scope_id: participationId,
    payer_purpose: 'MERCHANT',
    beneficiary_purpose: 'ORG_COM',
    basis: 'SALE_AMOUNT',
    rate_bps: 100,
    trigger: 'REALTIME',
    ...over,
  });
  const royalty = () => ({
    scope_type: 'PLATFORM_CONTRACT',
    scope_id: fx.platformContractId,
    payer_purpose: 'OPE_REDEV',
    beneficiary_purpose: 'PLT_REDEV',
    basis: 'FEE_AMOUNT',
    rate_bps: 100,
    trigger: 'CLOSING',
  });

  it('création : deux règles PSP à d’autres comptes, une seule est ouverte', async () => {
    await close(fx.pspConfigurations.WAVE);
    const responses = await together([
      () => post(fx.people.operatorAdmin, `${base()}/fee-rules`, psp()),
      () =>
        post(
          fx.people.operatorAdmin,
          `${base()}/fee-rules`,
          psp({ beneficiary_purpose: 'OPE_FPSP', fixed_amount: 999 }),
        ),
    ]);
    expect(statuses(responses)).toEqual([201, 409]);
    expect(await openRules(fx.pspConfigurations.WAVE)).toBe(1);
  });

  it('remplacement : deux remplacements de la même règle, un seul passe', async () => {
    const [rule] = await withOwner(
      async (db) =>
        (
          await db.query<{ id: string }>(
            'SELECT id FROM fee_rule WHERE scope_id = $1 AND valid_to IS NULL',
            [fx.pspConfigurations.OM],
          )
        ).rows,
    );
    const replace = () =>
      post(
        fx.people.operatorAdmin,
        `${base()}/fee-rules/${rule!.id}/replacements`,
        psp({ scope_id: fx.pspConfigurations.OM }),
      );
    const responses = await together([replace, replace]);
    expect(statuses(responses)).toEqual([201, 409]);
    expect(await openRules(fx.pspConfigurations.OM)).toBe(1);
  });

  it('redevance de la plateforme : deux créations, une seule est ouverte', async () => {
    await close(fx.platformContractId);
    const create = () => post(fx.people.platformAdmin, `${base()}/platform-fee-rules`, royalty());
    const responses = await together([create, create]);
    expect(statuses(responses)).toEqual([201, 409]);
    expect(await openRules(fx.platformContractId)).toBe(1);
  });

  it('approbation : deux demandes approuvées ensemble, une s’exécute, l’autre échoue', async () => {
    const participationId = fx.participations.FOOD;
    await close(participationId);
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [fx.parties.OPE]);
      await db.query(`SELECT set_event_status($1, 'LIVE', $2)`, [
        fx.eventId,
        fx.people.organizerAdmin.userId,
      ]);
      await db.query('COMMIT');
    });
    const demands: string[] = [];
    for (let i = 0; i < 2; i++) {
      const res = await post(
        fx.people.organizerAdmin,
        `${base()}/fee-rules`,
        commission(participationId),
      );
      expect(res.status).toBe(202);
      demands.push((res.body as { approval_request_id: string }).approval_request_id);
    }
    const responses = await together(
      demands.map((id) => () => post(secondOrganizerAdmin, `/v1/approval-requests/${id}/approve`)),
    );
    expect(responses.map((r) => (r.body as { status: string }).status).sort()).toEqual([
      'EXECUTED',
      'FAILED',
    ]);
    expect(await openRules(participationId)).toBe(1);
  });
});
