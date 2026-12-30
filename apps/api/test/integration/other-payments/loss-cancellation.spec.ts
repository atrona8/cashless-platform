// Intégration : annulation à deux d'une perte « Autre » (mission PE, WP04 ; FR-007, FR-008, FR-009
// ; ADR-427, ADR-477 ; SPEC §11.3, §12.1).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows } from '../../support/media-fixtures';
import { createPeWorld, type Desk, type PeWorld } from './pe-fixtures';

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
afterEach(async () => {
  await p.setEventStatus('LIVE');
});
afterAll(async () => {
  await p?.close();
});

const author = () => p.x.c.w.operatorAdminA;

/** Caisse à manque de 100 passée en perte groupée ; rend l'écriture de la perte. */
const lost = async (): Promise<{ s: Desk; tx: string }> => {
  const s = await p.closedDesk(2, 100);
  await p.execute(p.requestGroup(s));
  return { s, tx: (await p.lossTx(s.purchases[0]!))! };
};
const asked = async (tx: string): Promise<string> => {
  const res = await p.requestCancel(tx);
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

describe('exemple chiffré : perte groupée, puis un achat arrive', () => {
  it.each(['LIVE', 'RECONCILING'])(
    'annulation en %s, rapprochement : reste nul, payeur chargé de 100',
    async (status) => {
      const before = await p.payer();
      const { s, tx } = await lost();
      expect(await p.payer()).toBe(before + 200);
      expect((await p.match(s.purchases[0]!)).status).toBe(409);
      await p.setEventStatus(status);
      const transit = await p.x.balance('A-TRANSIT');
      const res = await p.requestCancel(tx);
      expect(res.status).toBe(202);
      expect(contractViolations('ApprovalRequest', res.body)).toEqual([]);
      expect(res.body.payload).toEqual({
        loss_transaction_id: tx,
        amount: 100,
        reason: 'L’argent est arrivé.',
        scope_type: 'EVENT',
        scope_id: p.x.c.w.ids.eventA,
      });
      const id = res.body.approval_request_id;
      await refused(() => p.requestCancel(tx), 409, 'CONFLICT_STATE', /déjà en attente/);
      const self = await p.x.approve(id, author());
      expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
      expect((await p.x.status(id)).status).toBe('PENDING');

      const approved = await p.x.approve(id);
      expect([approved.status, approved.body.status]).toEqual([200, 'EXECUTED']);
      expect(await p.payer()).toBe(before + 100);
      expect(await p.x.balance('A-TRANSIT')).toBe(transit + 100);
      expect([await p.lossTx(s.purchases[0]!), await p.lossTx(s.purchases[1]!)]).toEqual([
        null,
        null,
      ]);
      const [reversal] = await rows(
        `SELECT type, source, event_id, created_by, approved_by FROM journal_transaction
          WHERE reverses_id = $1`,
        [tx],
      );
      expect(reversal).toEqual({
        type: 'REVERSAL',
        source: 'BACKOFFICE',
        event_id: p.x.c.w.ids.eventA,
        created_by: author().userId,
        approved_by: p.x.c.w.organizerAdminA.userId,
      });
      await refused(() => p.requestCancel(tx), 409, 'CONFLICT_STATE', /déjà annulée/);
      await p.setEventStatus('LIVE');
      expect((await p.match(s.purchases[0]!)).status).toBe(200);
      expect(await p.payer()).toBe(before + 100);
      await refused(() => p.requestSimple(s.purchases[1]!), 409, 'CONFLICT_STATE', /déjà imputé/);
    },
  );

  it('après l’annulation, une nouvelle perte groupée reste possible', async () => {
    const before = await p.payer();
    const { s, tx } = await lost();
    await p.execute(p.requestCancel(tx));
    expect(await p.payer()).toBe(before + 100);
    await p.execute(p.requestGroup(s));
    expect(await p.payer()).toBe(before + 200);
  });

  it('perte simple annulée de même', async () => {
    const s = await p.closedDesk(1, 100);
    await p.x.fundTransit(100);
    const before = await p.payer();
    await p.execute(p.requestSimple(s.purchases[0]!));
    const tx = (await p.lossTx(s.purchases[0]!))!;
    await p.execute(p.requestCancel(tx));
    expect(await p.payer()).toBe(before);
    expect(await p.lossTx(s.purchases[0]!)).toBeNull();
  });
});

describe('refus', () => {
  it.each(['CLOSING', 'SETTLING', 'CLOSED'])(
    'en %s : la demande est refusée, et une demande déjà faite échoue sans rien écrire',
    async (status) => {
      const { tx } = await lost();
      const id = await asked(tx);
      await p.setEventStatus(status);
      await refused(() => p.requestCancel(tx), 409, 'CONFLICT_STATE', /ni en cours/);
      const before = await p.written();
      const res = await p.x.approve(id);
      expect([res.status, res.body.status]).toEqual([200, 'FAILED']);
      expect((await p.x.status(id)).reason).toMatch(/ni en cours/);
      expect(await p.written()).toEqual(before);
    },
  );

  it('deux demandes, deux validations simultanées : une seule annulation', async () => {
    const { tx } = await lost();
    const first = await asked(tx);
    const second = randomUUID();
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       SELECT $2, operator_id, action, target_id, payload, requested_by
         FROM approval_request WHERE id = $1`,
      [first, second],
    );
    const results = await Promise.all([p.x.approve(first), p.x.approve(second)]);
    expect(results.map((r) => r.body.status).sort()).toEqual(['EXECUTED', 'FAILED']);
    expect(await rows('SELECT id FROM journal_transaction WHERE reverses_id = $1', [tx])).toEqual([
      expect.anything(),
    ]);
  });

  it('même perte demandée en minuscules et en majuscules, en même temps : une seule demande', async () => {
    const { tx } = await lost();
    const sent = await Promise.all([p.requestCancel(tx), p.requestCancel(tx.toUpperCase())]);
    expect(sent.map((r) => r.status).sort()).toEqual([202, 409]);
  });

  it('perte d’un autre grand livre du même partenaire : 404', async () => {
    const { tx } = await lost();
    const other = await p.otherLedger();
    await refused(
      () =>
        p.x.post(
          `/ledgers/${other}/other-payment-losses/${tx}/cancellation/approval-requests`,
          author(),
          { reason: 'L’argent est arrivé.' },
        ),
      404,
      'NOT_FOUND',
    );
  });

  it('corps : rien d’autre que le motif', async () => {
    const { tx } = await lost();
    for (const body of [{}, { reason: 'ab' }, { reason: 'Arrivé.', amount: 100 }])
      await refused(() => p.requestCancel(tx, author(), body), 422, 'VALIDATION_FAILED');
  });

  it('inconnu, autre partenaire, autre organisateur, écriture qui n’est pas une perte : 404', async () => {
    const { s, tx } = await lost();
    const { w } = p.x.c;
    for (const who of [w.cashierA, w.supervisorA])
      await refused(() => p.requestCancel(tx, who), 403, 'FORBIDDEN');
    const bodies = [];
    for (const send of [
      () => p.requestCancel(tx, otherOperatorAdmin),
      () => p.requestCancel(tx, strangerOrganizer),
      () => p.requestCancel(p.unknown()),
      () => p.requestCancel(s.purchases[0]!.txId),
    ]) {
      const res = await refused(send, 404, 'NOT_FOUND');
      bodies.push({ ...res.body, request_id: undefined, instance: undefined });
    }
    for (const body of bodies) expect(body).toEqual(bodies[0]);
  });
});
