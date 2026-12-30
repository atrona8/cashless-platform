// Intégration : perte groupée des achats « Autre » et nouveau refus de la perte simple (mission PE,
// WP04 ; FR-001 à FR-006, FR-009, FR-013 ; ADR-427, ADR-477 ; SPEC §11.3).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { OTHER_PAYMENT_LOSS_ROLES } from '../../../src/other-payments/other-payment-loss-action';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows } from '../../support/media-fixtures';
import { createPeWorld, REASON, type Desk, type PeWorld } from './pe-fixtures';

jest.setTimeout(300_000);

let p: PeWorld;
let strangerOrganizer: TestPerson;
let otherOperatorAdmin: TestPerson;

beforeAll(async () => {
  p = await createPeWorld();
  const { w } = p.x.c;
  await withOwner(async (db) => {
    const organizer = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur voisin', 'SN')`,
      [organizer, w.ops.a],
    );
    strangerOrganizer = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
    });
    otherOperatorAdmin = await w.idp.createPerson(db, {
      operatorId: w.ops.b,
      roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
    });
  });
});
afterAll(async () => {
  await p?.close();
});

const author = () => p.x.c.w.operatorAdminA;

const gapsOf = async (s: Desk) => {
  const res = await p.x.gaps(author(), '?limit=200');
  expect(res.status).toBe(200);
  expect(contractViolations('OtherPaymentGap', res.body.data[0])).toEqual([]);
  const ids = s.purchases.map((l) => l.id);
  return (res.body.data as Array<Record<string, unknown>>)
    .filter((g) => ids.includes(g.other_payment_id as string))
    .map((g) => [g.loss_mode, g.loss_max_amount, g.remaining_count]);
};
const asked = async (s: Desk): Promise<string> => {
  const res = await p.requestGroup(s);
  expect(res.status).toBe(202);
  return res.body.approval_request_id;
};
const refused = async (
  send: () => Promise<{ status: number; body: { code?: string; detail?: string } }>,
  status: number,
  code: string,
  detail?: RegExp,
) => {
  const before = await p.written();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([status, code]);
  if (detail) expect(res.body.detail).toMatch(detail);
  expect(await p.written()).toEqual(before);
  return res;
};
const failed = async (requestId: string, reason: RegExp) => {
  const before = await p.written();
  const res = await p.x.approve(requestId);
  expect([res.status, res.body.status]).toEqual([200, 'FAILED']);
  expect(await p.x.status(requestId)).toMatchObject({
    failure_code: 'CONFLICT_STATE',
    reason: expect.stringMatching(reason),
  });
  expect(await p.written()).toEqual(before);
};

it('rôles des trois actions : bornés', () => {
  expect([...OTHER_PAYMENT_LOSS_ROLES].sort()).toEqual(['OPERATOR_ADMIN', 'ORGANIZER_ADMIN']);
});

describe('exemple chiffré du plan : achats de 100 et 100, déclaré 100', () => {
  it('perte simple refusée tant que l’autre reste ; après son rapprochement, rien à perdre', async () => {
    const before = await p.payer();
    const s = await p.closedDesk(2, 100);
    expect(await p.payer()).toBe(before + 100);
    const [first, second] = s.purchases;
    expect(await gapsOf(s)).toEqual([
      ['GROUP', 100, 2],
      ['GROUP', 100, 2],
    ]);
    const res = await refused(() => p.requestSimple(first!), 409, 'CONFLICT_STATE');
    expect(res.body.detail).toBe(
      'La caisse a un manque et 1 autre achat du même moyen reste à justifier : ' +
        'rapprochez-le, ou demandez une perte groupée.',
    );
    expect((await p.match(second!)).status).toBe(200);
    expect(await gapsOf(s)).toEqual([['NONE', 0, 1]]);
    await refused(() => p.requestSimple(first!), 409, 'CONFLICT_STATE', /déjà imputé/);
    expect(await p.payer()).toBe(before + 100);
  });

  it('aucun n’arrive : une perte groupée de 100, payeur chargé de 200 en tout', async () => {
    const before = await p.payer();
    const s = await p.closedDesk(2, 100);
    const transit = await p.x.balance('A-TRANSIT');
    const key = randomUUID();
    const res = await p.requestGroup(s, author(), {}, key);
    expect(res.status).toBe(202);
    expect(contractViolations('ApprovalRequest', res.body)).toEqual([]);
    expect(res.body).toMatchObject({
      action: 'OTHER_PAYMENT_GROUP_LOSS',
      status: 'PENDING',
      target_id: s.id,
    });
    expect(res.body.payload).toEqual({
      cash_session_id: s.id,
      other_method: 'WAVE',
      amount: 100,
      other_payment_ids: s.purchases.map((l) => l.id).sort(),
      reason: REASON,
      scope_type: 'EVENT',
      scope_id: p.x.c.w.ids.eventA,
    });
    expect(await p.payer()).toBe(before + 100);
    // Rejeu de la clé : même réponse, aucune seconde demande.
    const again = await p.requestGroup(s, author(), {}, key);
    expect([again.status, again.body]).toEqual([202, res.body]);
    await refused(() => p.requestGroup(s), 409, 'CONFLICT_STATE', /déjà en attente/);

    const id = res.body.approval_request_id;
    const self = await p.x.approve(id, author());
    expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
    expect((await p.x.status(id)).status).toBe('PENDING');

    const approved = await p.x.approve(id);
    expect([approved.status, approved.body.status]).toEqual([200, 'EXECUTED']);
    expect(await p.payer()).toBe(before + 200);
    expect(await p.x.balance('A-TRANSIT')).toBe(transit - 100);
    const tx = await p.lossTx(s.purchases[0]!);
    expect(await p.lossTx(s.purchases[1]!)).toBe(tx);
    const [written] = await rows(
      `SELECT type, source, event_id, idempotency_key, created_by, approved_by
         FROM journal_transaction WHERE id = $1`,
      [tx],
    );
    expect(written).toEqual({
      type: 'ADJUSTMENT',
      source: 'BACKOFFICE',
      event_id: p.x.c.w.ids.eventA,
      idempotency_key: `other-payment-group-loss:${id}`,
      created_by: author().userId,
      approved_by: p.x.c.w.organizerAdminA.userId,
    });
    await refused(() => p.requestGroup(s), 409, 'CONFLICT_STATE', /au moins deux/);
  });
});

describe('perte groupée : refus à la demande', () => {
  it('sans manque, un seul restant, reste nul, caisse ouverte', async () => {
    const full = await p.closedDesk(2, 200);
    expect(await gapsOf(full)).toEqual([
      ['SINGLE', 100, 2],
      ['SINGLE', 100, 2],
    ]);
    await refused(() => p.requestGroup(full), 409, 'CONFLICT_STATE', /pas de manque/);
    const alone = await p.closedDesk(1, 0);
    await refused(() => p.requestGroup(alone), 409, 'CONFLICT_STATE', /au moins deux/);
    const nothing = await p.closedDesk(2, 0);
    await refused(() => p.requestGroup(nothing), 409, 'CONFLICT_STATE', /déjà imputé/);
    const open = await p.desk(2);
    await refused(() => p.requestGroup(open), 409, 'CONFLICT_STATE', /pas fermée/);
    expect(await gapsOf({ id: open.id, purchases: open.purchases })).toEqual([
      ['NONE', 0, 2],
      ['NONE', 0, 2],
    ]);
  });

  it('ni montant ni liste dans le corps ; moyen et motif contrôlés', async () => {
    const s = await p.closedDesk(2, 100);
    for (const body of [
      { amount: 100 },
      { other_payment_ids: s.purchases.map((l) => l.id) },
      { scope_id: randomUUID() },
      { other_method: 'CASH' },
      { cash_session_id: 'x' },
      { reason: 'ab' },
    ])
      await refused(() => p.requestGroup(s, author(), body), 422, 'VALIDATION_FAILED');
  });

  it('rôle, portée, identifiant inconnu : réponses neutres et identiques, refus tracés', async () => {
    const s = await p.closedDesk(2, 100);
    const { w } = p.x.c;
    for (const who of [w.cashierA, w.supervisorA])
      await refused(() => p.requestGroup(s, who), 403, 'FORBIDDEN');
    await refused(() => p.requestGroup(s, null), 401, 'UNAUTHENTICATED');
    const stranger = await refused(() => p.requestGroup(s, strangerOrganizer), 404, 'NOT_FOUND');
    const foreign = await refused(() => p.requestGroup(s, otherOperatorAdmin), 404, 'NOT_FOUND');
    const unknown = await refused(() => p.requestGroup({ id: p.unknown() }), 404, 'NOT_FOUND');
    const shape = (body: Record<string, unknown>) => ({
      ...body,
      request_id: undefined,
      instance: undefined,
    });
    expect(shape(foreign.body)).toEqual(shape(unknown.body));
    expect(shape(stranger.body)).toEqual(shape(unknown.body));
    const trail = await rows(
      `SELECT operator_id, object_type, object_id, after FROM audit_log
        WHERE action = 'OTHER_PAYMENT_LOSS_REFUSED' AND actor_id = $1`,
      [otherOperatorAdmin.userId],
    );
    expect(trail).toEqual([
      {
        operator_id: w.ops.b,
        object_type: 'cash_session',
        object_id: s.id,
        after: { code: 'NOT_FOUND', ledger_id: w.ids.ledgerA },
      },
    ]);
  });
});

it('caisse d’un autre grand livre du même partenaire : 404', async () => {
  const s = await p.closedDesk(2, 100);
  const body = { cash_session_id: s.id, other_method: 'WAVE', reason: REASON };
  const other = await p.otherLedger();
  await refused(
    () => p.x.post(`/ledgers/${other}/other-payment-losses/approval-requests`, author(), body),
    404,
    'NOT_FOUND',
  );
});

it('argent en transit insuffisant : voie retirée de la liste, demande refusée', async () => {
  const s = await p.closedDesk(2, 100);
  const alone = await p.closedDesk(1, 100);
  await p.x.drainTransit();
  await p.x.fundTransit(60);
  expect(await gapsOf(s)).toEqual([
    ['NONE', 0, 2],
    ['NONE', 0, 2],
  ]);
  expect(await gapsOf(alone)).toEqual([['SINGLE', 60, 1]]);
  await refused(() => p.requestGroup(s), 409, 'CONFLICT_STATE', /argent en transit/);
  await p.x.drainTransit();
  expect(await gapsOf(alone)).toEqual([['NONE', 0, 1]]);
  await p.x.fundTransit(10_000);
});

it('perte simple refusée : trois achats, accord au pluriel', async () => {
  const s = await p.closedDesk(3, 200);
  await refused(
    () => p.requestSimple(s.purchases[0]!),
    409,
    'CONFLICT_STATE',
    /2 autres achats du même moyen restent à justifier : rapprochez-les/,
  );
});

describe('perte groupée : figée puis revérifiée', () => {
  it('achat rapproché entre la demande et la validation : FAILED, rien d’écrit', async () => {
    const s = await p.closedDesk(3, 200);
    const id = await asked(s);
    expect((await p.match(s.purchases[0]!)).status).toBe(200);
    await failed(id, /a changé depuis la demande/);
  });

  it('autre organisateur à la validation : 403 ; autre partenaire : 404', async () => {
    const s = await p.closedDesk(2, 100);
    const id = await asked(s);
    expect((await p.x.approve(id, strangerOrganizer)).status).toBe(403);
    expect((await p.x.approve(id, otherOperatorAdmin)).status).toBe(404);
    expect((await p.x.status(id)).status).toBe('PENDING');
  });

  it('deux validations simultanées de deux demandes : une seule écriture', async () => {
    const s = await p.closedDesk(2, 100);
    const first = await asked(s);
    const second = randomUUID();
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       SELECT $2, operator_id, action, target_id, payload, requested_by
         FROM approval_request WHERE id = $1`,
      [first, second],
    );
    const results = await Promise.all([p.x.approve(first), p.x.approve(second)]);
    expect(results.map((r) => r.body.status).sort()).toEqual(['EXECUTED', 'FAILED']);
  });

  it('perte simple demandée avant le manque, validée après : relue, FAILED', async () => {
    const s = await p.closedDesk(2, 100);
    // L'API refuse la demande : elle est posée en base.
    const id = randomUUID();
    await p.x.fundTransit(100);
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       VALUES ($1, $2, 'OTHER_PAYMENT_LOSS', $3, $4, $5)`,
      [
        id,
        p.x.c.w.ops.a,
        s.purchases[0]!.id,
        {
          other_payment_id: s.purchases[0]!.id,
          amount: 100,
          reason: REASON,
          scope_type: 'EVENT',
          scope_id: p.x.c.w.ids.eventA,
        },
        author().userId,
      ],
    );
    await failed(id, /1 autre achat du même moyen/);
  });
});
