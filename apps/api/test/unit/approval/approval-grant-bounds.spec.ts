// Bornes du jeton d'approbation lié à l'action en base (mission E, WP10 ; ADR-362, OP-N335, OP-N336) : la liste des
// opérations est figée, un jeton à claims seuls n'est jamais accepté, et la liaison (opération, corps, valideur,
// usage unique) est la seule source de l'action approuvée. Un test qui échoue si la limite s'élargit (règle 3).
import { randomUUID } from 'node:crypto';
import { Body, Controller, Inject, Module, Post, Req, type INestApplication } from '@nestjs/common';
import type { Request } from 'express';
import request from 'supertest';
import { actHash } from '../../../src/approval/onsite/act-hash';
import {
  consumeOnsiteApproval,
  RequiresOnsiteApproval,
} from '../../../src/approval/onsite/onsite-approval';
import { APPROVAL_OPERATIONS } from '../../../src/approval/issue/approval-binding';
import { AuditService } from '../../../src/audit/audit.service';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../../src/idempotency/idempotent.decorator';
import { seedEventWithDevice } from '../../support/approval-event';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { issueApproval, type IssueInput } from '../../support/terminal-realm-tokens';
import { createOperators } from '../../integration/transverse/fixtures';

const PATH = '/v1/__test/grant-bounds';

@Controller('__test')
class BoundsController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Post('grant-bounds')
  @Idempotent({ scope: 'bo:' })
  @RequiresOnsiteApproval({
    operationId: 'releaseMedia',
    role: 'SUPERVISOR',
    scope: (req) => ({ type: 'EVENT', id: String((req.body as { event_id: string }).event_id) }),
  })
  run(@Req() req: Request, @Body() _body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    return tx.run(async (client) => ({
      approved_by: await consumeOnsiteApproval(client, req, this.audit),
    }));
  }
}

@Module({ controllers: [BoundsController] })
class BoundsModule {}

describe('liste fermée des opérations (APPROVAL_OPERATIONS)', () => {
  it('instantané : en ajouter une sans ADR fait échouer ce test', () => {
    expect([...APPROVAL_OPERATIONS]).toEqual([
      'releaseMedia',
      'reversePayment',
      'unlockVendor',
      'unlockCashier',
      // ADR-351, SPEC §3.4 : achat « Autre » au-delà du seuil du superviseur.
      'createDeskTopup',
      // ADR-475, SPEC §3.4 : correction d'une recharge en espèces.
      'correctDeskTopup',
    ]);
  });
});

describe('liaison du jeton d’approbation en base', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let operatorId: string;
  let eventId: string;
  let deviceId: string;
  let caller: TestPerson;
  let supervisor: TestPerson;
  let organizerAdmin: TestPerson;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    const ops = await createOperators();
    operatorId = ops.a;
    const organizer = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Org', 'SN')`,
        [organizer, operatorId],
      );
      ({ eventId, deviceId } = await seedEventWithDevice(db, operatorId, organizer));
      const make = (role: 'CASHIER' | 'SUPERVISOR' | 'ORGANIZER_ADMIN') =>
        idp.createPerson(db, {
          operatorId,
          roles:
            role === 'ORGANIZER_ADMIN'
              ? [{ role, scopeType: 'ORGANIZER', scopeId: organizer }]
              : [{ role, scopeType: 'EVENT', scopeId: eventId }],
        });
      caller = await make('CASHIER');
      supervisor = await make('SUPERVISOR');
      organizerAdmin = await make('ORGANIZER_ADMIN');
    });
    app = await createTestApp({ identity: idp, imports: [BoundsModule] });
  });
  afterAll(async () => {
    await app.close();
  });

  const body = () => ({ event_id: eventId, note: randomUUID() });
  const issue = (who: TestPerson, input: Partial<IssueInput> & { payload: object }) =>
    withOwner((db) =>
      issueApproval(idp.terminal, db, {
        approver: who,
        operatorId,
        deviceId,
        act: 'releaseMedia',
        actHash: actHash('POST', PATH, input.payload),
        ...input,
      }),
    );
  const send = (payload: object, token: string) =>
    request(app.getHttpServer())
      .post(PATH)
      .set('Authorization', `Bearer ${caller.token}`)
      .set('Idempotency-Key', randomUUID())
      .set('X-Approval-Token', token)
      .send(payload);
  const uses = (jti: string) =>
    withOwner(
      async (db) =>
        (await db.query('SELECT 1 FROM approval_token_use WHERE jti = $1', [jti])).rowCount,
    );

  it('jeton à claims act et act_hash SANS ligne de liaison : refusé', async () => {
    const payload = body();
    const jti = randomUUID();
    const token = await issue(supervisor, {
      payload,
      jti,
      bind: false,
      claims: { act: 'releaseMedia', act_hash: actHash('POST', PATH, payload) },
    });
    const res = await send(payload, token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('APPROVAL_INVALID');
    expect(await uses(jti)).toBe(0);
  });

  it.each([
    ['rejoué (même jeton, autre clé)', 'replay'],
    ['d’une autre action', 'act'],
    ['d’un autre corps', 'body'],
    ['du valideur = appelant', 'caller'],
    ['d’un ORGANIZER_ADMIN sur terminal', 'orgadmin'],
  ])('jeton %s : 403 APPROVAL_INVALID', async (_label, kind) => {
    const payload = body();
    const jti = randomUUID();
    const input: Parameters<typeof issue>[1] = { payload, jti };
    let who = supervisor;
    if (kind === 'act') input.act = 'reversePayment';
    if (kind === 'body') input.actHash = actHash('POST', PATH, { ...payload, autre: 1 });
    if (kind === 'caller') who = caller;
    if (kind === 'orgadmin') who = organizerAdmin;
    const token = await issue(who, input);
    if (kind === 'replay') expect((await send(payload, token)).status).toBe(201);
    const res = await send(payload, token);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('APPROVAL_INVALID');
    expect(await uses(jti)).toBe(kind === 'replay' ? 1 : 0);
  });

  it('jeton valide : accepté UNE fois, valideur lu en base', async () => {
    const payload = body();
    const jti = randomUUID();
    const token = await issue(supervisor, { payload, jti });
    const first = await send(payload, token);
    expect(first.status).toBe(201);
    expect(first.body).toEqual({ approved_by: supervisor.userId });
    expect((await send(payload, token)).status).toBe(403);
    expect(await uses(jti)).toBe(1);
  });

  it('rôle SUPERVISOR retiré après l’émission : refusé à l’usage (relu en base)', async () => {
    const payload = body();
    const jti = randomUUID();
    const other = await withOwner((db) =>
      idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: eventId }],
      }),
    );
    const token = await issue(other, { payload, jti });
    await withOwner((db) =>
      db.query(
        `UPDATE role_assignment SET revoked_at = now(), revoked_by = $2 WHERE user_id = $1`,
        [other.userId, supervisor.userId],
      ),
    );
    expect((await send(payload, token)).status).toBe(403);
    expect(await uses(jti)).toBe(0);
  });
});
