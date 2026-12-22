// Intégration : à qui est la session de caisse, et quels seuils s'appliquent (`createDeskTopup`, mission RS, WP08,
// reprise après relecture ; SPEC §3.3, §5.3, §8.5, FR-102, FR-108 ; ADR-351).
import 'reflect-metadata';
import request from 'supertest';
import { PHOTO_ACCESS } from '../../../src/security/port-tokens';
import type { PhotoAccess } from '../../../src/receipts/photo-store';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { openCashSession, ownerRows as rows } from '../../support/media-fixtures';
import { tinyPng } from '../receipts/receipt-png';

const proof = () => ({
  kind: 'PHOTO',
  media_type: 'image/png',
  content_base64: tinyPng('session').toString('base64'),
});
const reference = () => ({ kind: 'REFERENCE_SUFFIX', reference_suffix: '7K2P' });

let c: CashWorld;
let put: jest.SpyInstance;
let cashierTwo: TestPerson;

beforeAll(async () => {
  c = await createCashWorld({ fundsModel: 'PLATFORM' });
  put = jest.spyOn(c.app.get<PhotoAccess>(PHOTO_ACCESS, { strict: false }), 'put');
  await withOwner(async (db) => {
    cashierTwo = await c.w.idp.createPerson(db, {
      operatorId: c.w.ops.a,
      roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: c.w.ids.eventA }],
    });
    // Le terminal sans session du monde commun reçoit celle du superviseur.
    await openCashSession(db, {
      operatorId: c.w.ops.a,
      deviceId: c.noSession.deviceId,
      userId: c.w.supervisorA.userId,
    });
  });
}, 240_000);
afterAll(async () => {
  await c.close();
  jest.restoreAllMocks();
});
beforeEach(() => put.mockClear());

const activated = async () => {
  const media = await c.fresh(c.batches.plain);
  expect((await c.activate(media)).status).toBe(201);
  return media;
};
const written = async () => {
  const [r] = await rows<{ purchases: number; uses: number }>(
    `SELECT (SELECT count(*)::int FROM other_payment WHERE operator_id = $1) AS purchases,
            (SELECT count(*)::int FROM approval_token_use WHERE operator_id = $1) AS uses`,
    [c.w.ops.a],
  );
  return { ...(await c.counts()), ...r! };
};
const refused = async (
  send: () => Promise<request.Response>,
  status: number,
  code: string,
): Promise<void> => {
  const before = await written();
  put.mockClear();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([status, code]);
  expect(await written()).toEqual(before);
  expect(put).not.toHaveBeenCalled();
};

describe('la session de caisse est celle de la personne authentifiée', () => {
  it('autre caissier : 409 en « Autre » et en espèces, rien d’écrit ni envoyé', async () => {
    const media = await activated();
    for (const body of [
      c.otherBody(media, 500),
      c.otherBody(media, 20000, { proof: proof() }),
      c.topupBody(media, 500),
    ])
      await refused(() => c.topup(body, { person: cashierTwo }), 409, 'CONFLICT_STATE');
  });

  it('autre caissier avec jeton : 409, jeton non consommé', async () => {
    const body = c.otherBody(await activated(), 60000, { proof: reference() });
    const approval = await c.approve(body);
    await refused(() => c.topup(body, { approval, person: cashierTwo }), 409, 'CONFLICT_STATE');
    expect((await c.topup(body, { approval })).status).toBe(201);
  });

  it('session du superviseur : ni vente d’un caissier qu’il approuve, ni auto-approbation', async () => {
    const body = c.otherBody(await activated(), 60000, { proof: reference() });
    const approval = await c.approve(body, { device: c.noSession });
    await refused(() => c.topup(body, { approval, device: c.noSession }), 409, 'CONFLICT_STATE');
    await refused(
      () => c.topup(body, { approval, device: c.noSession, person: c.w.supervisorA }),
      403,
      'APPROVAL_INVALID',
    );
  });
});

describe('jeton présenté en espèces', () => {
  it('vérifié : illisible, 403 ; valide, consommé une fois', async () => {
    const body = c.topupBody(await activated(), 500);
    await refused(() => c.topup(body, { approval: 'abc' }), 403, 'APPROVAL_INVALID');
    const approval = await c.approve(body);
    const before = await written();
    expect((await c.topup(body, { approval })).status).toBe(201);
    expect((await written()).uses).toBe(before.uses + 1);
    await refused(() => c.topup(body, { approval }), 403, 'APPROVAL_INVALID');
  });
});

describe('corps de 3 Mio : session de personne ouverte sur ce terminal', () => {
  // Corps illisible : 400 s'il est lu, 401 sinon (la garde répond sans lui).
  const broken = async (token: string) =>
    (
      await request(c.app.getHttpServer())
        .post('/v1/topups/desk')
        .set(c.device.headers)
        .set('Idempotency-Key', c.seqKey(c.device))
        .set('Content-Type', 'application/json')
        .set('X-Staff-Authorization', `Bearer ${token}`)
        .send('{')
    ).status;

  it('jeton d’un autre terminal ou session révoquée : corps non lu, 401', async () => {
    expect(await broken(await c.w.idp.staffToken(cashierTwo, c.other.deviceId))).toBe(401);
    const token = await c.w.idp.staffToken(cashierTwo, c.device.deviceId);
    expect(await broken(token)).toBe(400);
    await rows(
      'UPDATE staff_session SET revoked_at = clock_timestamp(), revoked_reason = $$REPLACED$$ WHERE user_id = $1',
      [cashierTwo.userId],
    );
    expect(await broken(token)).toBe(401);
  });
});

describe('seuil appliqué : le plus petit de l’événement et du plafond du prestataire', () => {
  const buy = async (amount: number, extra: Record<string, unknown> = {}) =>
    c.topup(c.otherBody(await activated(), amount, extra));
  const thresholds = (proofAt: number, supervisorAt: number) =>
    rows(
      `UPDATE event SET other_payment_proof_threshold = $2, other_payment_supervisor_threshold = $3
        WHERE id = $1`,
      [c.w.ids.eventA, proofAt, supervisorAt],
    );

  it('plafond absent : le défaut (10 000 et 50 000) borne un réglage plus haut', async () => {
    await thresholds(90000, 90000);
    expect((await buy(10000)).status).toBe(201);
    await refused(() => buy(10001), 422, 'OTHER_PAYMENT_PROOF_REQUIRED');
    expect((await buy(50000, { proof: reference() })).status).toBe(201);
    await refused(() => buy(50001, { proof: proof() }), 403, 'APPROVAL_REQUIRED');
    await thresholds(10000, 50000);
  });

  it('plafond abaissé après le réglage : preuve et superviseur au plafond', async () => {
    await rows(
      `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
       SELECT $1, 'OPERATOR', $1, coalesce(max(version), -1) + 1, clock_timestamp(),
              '{"other_payment_proof_threshold_cap":2000,"other_payment_supervisor_threshold_cap":8000}'
         FROM config_version WHERE scope_type = 'OPERATOR' AND scope_id = $1`,
      [c.w.ops.a],
    );
    expect((await buy(2000)).status).toBe(201);
    await refused(() => buy(2001), 422, 'OTHER_PAYMENT_PROOF_REQUIRED');
    expect((await buy(8000, { proof: reference() })).status).toBe(201);
    await refused(() => buy(8001, { proof: proof() }), 403, 'APPROVAL_REQUIRED');
    const body = c.otherBody(await activated(), 8001, { proof: proof() });
    expect((await c.topup(body, { approval: await c.approve(body) })).status).toBe(201);
    // L'événement reste le plus petit quand il est sous le plafond.
    await thresholds(1000, 50000);
    await refused(() => buy(1001), 422, 'OTHER_PAYMENT_PROOF_REQUIRED');
  });
});
