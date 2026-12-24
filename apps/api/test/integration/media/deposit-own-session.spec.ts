// Intégration : une caution en espèces ne passe que par la session de caisse de la personne qui l'a
// ouverte (mission RS, WP19 ; SPEC §3.3, §5.3) : activation, rendu et restitution. La prise de
// `takeDeposit` passe par le même chemin de service que l'activation.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows, tapBody, type SeededMedia } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const CASH = { method: 'CASH' };
let c: CashWorld;

beforeAll(async () => {
  c = await createCashWorld();
});
afterAll(async () => {
  await c?.close();
});

const post = async (who: TestPerson, path: string, body: object) =>
  request(c.app.getHttpServer())
    .post(`/v1${path}`)
    .set(c.device.headers)
    .set('Idempotency-Key', randomUUID())
    .set('X-Staff-Authorization', `Bearer ${await c.w.idp.staffToken(who, c.device.deviceId)}`)
    .send(body);
const activate = (who: TestPerson, media: SeededMedia) =>
  post(who, '/media/activations', {
    tap: tapBody(media, c.next()),
    channel: 'DESK',
    occurred_at: new Date().toISOString(),
    deposit_payment: CASH,
  });
const held = async () => {
  const media = await c.fresh(c.batches.separate);
  expect((await activate(c.w.cashierA, media)).status).toBe(201);
  return media;
};
/** Lignes du prestataire du test seulement : la base est partagée avec les suites voisines. */
const footprint = () =>
  rows<{ tx: number; movements: number; held: number; active: number }>(
    `SELECT (SELECT count(*) FROM journal_transaction WHERE operator_id = $1)::int AS tx,
            (SELECT count(*) FROM cash_session_tx WHERE operator_id = $1)::int AS movements,
            (SELECT count(*) FROM media WHERE operator_id = $1 AND deposit_status = 'HELD')::int AS held,
            (SELECT count(*) FROM media WHERE operator_id = $1 AND status = 'ACTIVE')::int AS active`,
    [c.w.ops.a],
  ).then((r) => r[0]!);
const refused = async (send: () => Promise<{ status: number; body: { code?: string } }>) => {
  const before = await footprint();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
  expect(await footprint()).toEqual(before);
};

describe('session de caisse ouverte par une autre personne', () => {
  it('activation avec caution en espèces : 409, rien d’écrit', async () => {
    const media = await c.fresh(c.batches.separate);
    await refused(() => activate(c.w.supervisorA, media));
    expect((await activate(c.w.cashierA, media)).status).toBe(201);
  });

  it('rendu de la caution : 409, rien d’écrit ; l’ouvreur la rend', async () => {
    const media = await held();
    const refund = (who: TestPerson) =>
      post(who, `/media/${media.id}/deposit/refund`, {
        payment: CASH,
        tap: tapBody(media, c.next()),
      });
    await refused(() => refund(c.w.supervisorA));
    expect((await refund(c.w.cashierA)).status).toBe(200);
  });

  it('restitution avec caution à rendre : 409, rien d’écrit ; l’ouvreur restitue', async () => {
    const media = await held();
    const release = (who: TestPerson) =>
      post(who, `/media/${media.id}/release`, { refund_deposit_by: CASH });
    await refused(() => release(c.w.supervisorA));
    expect((await release(c.w.cashierA)).status).toBe(200);
  });

  it('sans caisse en jeu, une autre personne du guichet restitue toujours', async () => {
    const media = await c.fresh(c.batches.plain);
    expect((await activate(c.w.cashierA, media)).status).toBe(201);
    expect((await post(c.w.supervisorA, `/media/${media.id}/release`, {})).status).toBe(200);
  });
});
