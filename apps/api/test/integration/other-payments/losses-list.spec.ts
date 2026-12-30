// Intégration : `listOtherPaymentLosses` (mission PE, WP04 ; FR-014 ; ADR-477).
import 'reflect-metadata';
import { contractViolations } from '../../support/contract-schema';
import { createPeWorld, REASON, type PeWorld } from './pe-fixtures';

jest.setTimeout(300_000);

let p: PeWorld;

beforeAll(async () => {
  p = await createPeWorld();
});
afterAll(async () => {
  await p?.close();
});

it('pertes en vigueur seulement, simples et groupées, par pages, sans donnée du payeur', async () => {
  const { w } = p.x.c;
  const empty = await p.losses();
  expect([empty.status, empty.body]).toEqual([
    200,
    { data: [], next_cursor: null, has_more: false },
  ]);

  const alone = await p.closedDesk(1, 100);
  await p.x.fundTransit(100);
  await p.execute(p.requestSimple(alone.purchases[0]!, 40));
  const group = await p.closedDesk(2, 100);
  await p.execute(p.requestGroup(group));
  const cancelled = await p.closedDesk(2, 100);
  await p.execute(p.requestGroup(cancelled));
  await p.execute(p.requestCancel((await p.lossTx(cancelled.purchases[0]!))!));

  const all = await p.losses(w.organizerAdminA);
  expect(all.status).toBe(200);
  for (const loss of all.body.data)
    expect(contractViolations('OtherPaymentLoss', loss)).toEqual([]);
  expect(all.body.data).toEqual([
    {
      loss_transaction_id: await p.lossTx(group.purchases[0]!),
      kind: 'GROUP',
      amount: 100,
      other_method: 'WAVE',
      cash_session_id: group.id,
      reason: REASON,
      created_at: expect.any(String),
      purchases: group.purchases.map((l) => ({
        other_payment_id: l.id,
        amount: 100,
        created_at: expect.any(String),
      })),
    },
    {
      loss_transaction_id: await p.lossTx(alone.purchases[0]!),
      kind: 'SINGLE',
      amount: 40,
      other_method: 'WAVE',
      cash_session_id: alone.id,
      reason: REASON,
      created_at: expect.any(String),
      purchases: [
        { other_payment_id: alone.purchases[0]!.id, amount: 100, created_at: expect.any(String) },
      ],
    },
  ]);

  const first = await p.losses(w.operatorAdminA, '?limit=1');
  expect([first.body.data.length, first.body.has_more]).toEqual([1, true]);
  const next = await p.losses(w.operatorAdminA, `?limit=1&cursor=${first.body.next_cursor}`);
  expect([next.body.has_more, next.body.next_cursor]).toEqual([false, null]);
  expect([...first.body.data, ...next.body.data]).toEqual(all.body.data);

  expect((await p.losses(w.cashierA)).status).toBe(403);
  expect((await p.losses(null)).status).toBe(401);
  expect((await p.losses(w.operatorAdminA, '?limit=0')).status).toBe(400);
  const unknown = await p.x.get(`/ledgers/${p.unknown()}/other-payment-losses`, w.operatorAdminA);
  expect([unknown.status, unknown.body.code]).toEqual([404, 'NOT_FOUND']);
});
