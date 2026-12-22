// Dette du guichet avec des comptes « Autre » (mission RS, WP09 ; FR-112, SC-002 ; ADR-351) :
// lecture, passage en SETTLING refusé, dépôt à deux jamais au-delà de la dette arrêtée.
import 'reflect-metadata';
import { TenantTx } from '../../../src/db/tenant-tx';
import { ownerRows } from '../../support/media-fixtures';
import { secondPerson, settled } from '../../support/two-persons';
import type { TestPerson } from '../../support/fake-idp';
import { createMethodWorld, other, type MethodWorld } from './method-fixtures';

jest.setTimeout(300_000);

let m: MethodWorld;
let admin2: TestPerson;
let organizer2: TestPerson;
beforeAll(async () => {
  m = await createMethodWorld();
  const { w } = m.c;
  admin2 = await secondPerson(w.idp, w.ops.a, 'OPERATOR_ADMIN', w.ops.a);
  organizer2 = await secondPerson(w.idp, w.ops.a, 'ORGANIZER_ADMIN', w.ids.organizerA);
});
afterAll(async () => {
  await m?.c.close();
});

const debt = async () => {
  const res = await m.get(`/ledgers/${m.c.w.ids.ledgerA}/desk-debt`, m.c.w.operatorAdminA);
  expect(res.status).toBe(200);
  return res.body;
};
const deposit = async (amount: number) => {
  const res = await m.post(
    `/ledgers/${m.c.w.ids.ledgerA}/cash-deposits/approval-requests`,
    m.c.w.operatorAdminA,
    { amount, bank_reference: `BORD-${amount}` },
  );
  expect(res.status).toBe(202);
  return String(res.body.approval_request_id);
};
const approve = (id: string) => m.post(`/approval-requests/${id}/approve`, admin2);
const settling = async () => {
  const { w } = m.c;
  const res = await m.post(
    `/operators/${w.ops.a}/events/${w.ids.eventA}/status-transitions`,
    w.organizerAdminA,
    { to: 'SETTLING' },
  );
  return settled(res, (id) => m.post(`/approval-requests/${id}/approve`, organizer2));
};
const toStatus = (to: string) =>
  m.c.app
    .get(TenantTx, { strict: false })
    .run(m.c.w.ops.a, (client) =>
      client.query('SELECT set_event_status($1, $2, $3)', [
        m.c.w.ids.eventA,
        to,
        m.c.w.operatorAdminA.userId,
      ]),
    );

describe('dette du guichet avec moyens « Autre »', () => {
  it('dette = compté + déclaré ; SETTLING refusé ; dépôts bornés par la dette arrêtée', async () => {
    const { w } = m.c;
    // Les deux sessions du monde de départ, vides, sont fermées pour atteindre RECONCILING.
    for (const s of [m.c.session, m.c.otherSession]) {
      const rows = await ownerRows<{ serial: string }>(
        `SELECT d.serial FROM cash_session cs JOIN device d ON d.id = cs.device_id
          WHERE cs.cash_session_id = $1`,
        [s.sessionId],
      );
      const device = rows[0]!.serial === m.c.device.serial ? m.c.device : m.c.other;
      await m.count({ device, id: s.sessionId, code: s.code, opener: w.cashierA }, 0);
      expect((await m.close(s.sessionId)).status).toBe(200);
    }
    const desk = await m.desk();
    await m.sell(desk, 3000, null);
    await m.sell(desk, 4000, 'WAVE');
    // Avant la fermeture, la dette lue compte déjà le compte « Autre ».
    expect(await debt()).toMatchObject({ outstanding: 7000, in_transit: 0 });
    await m.count(desk, 3000, [other('WAVE', 3900)]);
    expect((await m.close(desk)).status).toBe(200);
    const read = await debt();
    expect(read).toMatchObject({ outstanding: 6900, in_transit: 6900 });
    expect(read).not.toHaveProperty('in_other_accounts');

    await toStatus('CLOSING');
    await toStatus('RECONCILING');
    const refused = await settling();
    expect(refused.status).toBe(409);
    expect(refused.body.detail).toContain('DESK_DEBT_OPEN');

    const over = await approve(await deposit(6901));
    expect(over.body.status).toBe('FAILED');
    expect(JSON.stringify(over.body)).toContain('Dépôt supérieur à la dette arrêtée du guichet.');
    expect(await debt()).toMatchObject({ outstanding: 6900 });

    const ids = [await deposit(4000), await deposit(4001)];
    const results = await Promise.all(ids.map(approve));
    expect(results.map((r) => r.body.status).sort()).toEqual(['EXECUTED', 'FAILED']);
    const rest = (await debt()).outstanding;
    expect([2899, 2900]).toContain(rest);
    expect((await approve(await deposit(rest))).body.status).toBe('EXECUTED');
    expect(await debt()).toMatchObject({ outstanding: 0 });
    await m.invariants();
    const after = await settling();
    expect(JSON.stringify(after.body)).not.toContain('DESK_DEBT_OPEN');
  });
});
