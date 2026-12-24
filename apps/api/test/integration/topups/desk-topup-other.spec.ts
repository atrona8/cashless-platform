// Intégration : achat « Autre » au guichet (`createDeskTopup`, mission RS, WP08 ; FR-101 à FR-109, NFR-001 à
// NFR-003 ; ADR-351, ADR-352, ADR-417). Événement `PLATFORM` ; le stockage des photos est le faux local, espionné.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { PHOTO_ACCESS } from '../../../src/security/port-tokens';
import { PhotoStoreError, type PhotoAccess } from '../../../src/receipts/photo-store';
import { readBases } from '../../../src/closing/calculators/operator-fee';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import { ownerRows as rows, type SeededMedia } from '../../support/media-fixtures';
import { tinyPng } from '../receipts/receipt-png';

const SENTINEL = 'SENTINELLE-PHOTO-WP08';
const PNG = tinyPng(SENTINEL).toString('base64');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0xff, 0xd9]).toString('base64');
const photo = (content = PNG, type = 'image/png') => ({
  kind: 'PHOTO',
  media_type: type,
  content_base64: content,
});
const reference = (suffix = '7K2P') => ({ kind: 'REFERENCE_SUFFIX', reference_suffix: suffix });

let c: CashWorld;
let store: PhotoAccess;
let put: jest.SpyInstance;
const logged: string[] = [];

beforeAll(async () => {
  for (const level of ['log', 'warn', 'error', 'debug'] as const)
    jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
      logged.push(JSON.stringify(args));
    });
  c = await createCashWorld({ fundsModel: 'PLATFORM' });
  store = c.app.get<PhotoAccess>(PHOTO_ACCESS, { strict: false });
  put = jest.spyOn(store, 'put');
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
/** Refus : statut et code, rien d'écrit, rien envoyé au stockage. */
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
  expect(JSON.stringify(res.body)).not.toContain(PNG.slice(0, 40));
};
const buy = async (
  amount: number,
  extra: Record<string, unknown> = {},
  media?: SeededMedia,
): Promise<request.Response> => c.topup(c.otherBody(media ?? (await activated()), amount, extra));
const lines = (txId: string) =>
  rows<{ code: string; amount: string }>(
    `SELECT CASE WHEN a.code LIKE 'L-WAL-%' THEN 'WALLET' ELSE a.code END AS code, p.amount::text
       FROM posting p JOIN account a ON a.id = p.account_id WHERE p.transaction_id = $1
      ORDER BY 1, 2`,
    [txId],
  );
const purchase = async (id: string) =>
  (await rows<Record<string, unknown>>('SELECT * FROM other_payment WHERE id = $1', [id]))[0]!;

jest.setTimeout(60_000);

describe('achat « Autre » accepté', () => {
  it.each([
    ['WAVE', 'A-AUTRE-WAVE'],
    ['ORANGE_MONEY', 'A-AUTRE-OM'],
    ['CARD_TPE', 'A-AUTRE-TPE'],
    ['BANK_TRANSFER', 'A-AUTRE-VIREMENT'],
    ['OTHER', 'A-AUTRE-DIVERS'],
  ])('%s : lignes, achat, session, caissier authentifié', async (method, account) => {
    const res = await buy(5000, { other_method: method });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      type: 'TOPUP_OTHER',
      method: 'OTHER',
      other_method: method,
      cash_session_id: c.session.sessionId,
      balance_after: { spendable: 5000, paid: 5000, promo: 0 },
    });
    expect(await lines(res.body.transaction_id)).toEqual([
      { code: account, amount: '5000' },
      { code: 'C-CONVERSION', amount: '-5000' },
      { code: 'C-CONVERSION', amount: '5000' },
      { code: 'WALLET', amount: '-5000' },
    ]);
    expect(await purchase(res.body.other_payment_id)).toMatchObject({
      tx_id: res.body.transaction_id,
      cash_session_id: c.session.sessionId,
      other_method: method,
      amount: 5000n,
      proof_kind: null,
      approved_by: null,
      created_by: c.w.cashierA.userId,
    });
    expect(put).not.toHaveBeenCalled();
  });

  it('le caissier ne se désigne pas dans le corps', async () => {
    const forged = { created_by: c.w.supervisorA.userId };
    await refused(async () => buy(5000, forged), 400, 'VALIDATION_FAILED');
  });

  it('rejeu : même réponse ; autre moyen, montant ou preuve sous la même clé : refus', async () => {
    const media = await activated();
    const key = c.seqKey(c.device);
    const body = c.otherBody(media, 20000, { proof: photo() }) as Record<string, unknown>;
    const first = await c.topup(body, { key });
    expect(first.status).toBe(201);
    const before = await written();
    const again = await c.topup(body, { key });
    expect([again.status, again.body]).toEqual([201, first.body]);
    for (const change of [
      { other_method: 'CARD_TPE' },
      { amount: 20001 },
      { proof: reference() },
    ]) {
      const res = await c.topup({ ...body, ...change }, { key });
      expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    }
    expect(await written()).toEqual(before);
    expect(put).toHaveBeenCalledTimes(1);
  });
});

describe('refus avant toute écriture', () => {
  it('session absente : 409, aucun envoi', async () => {
    const media = await activated();
    await refused(
      () => c.topup(c.otherBody(media, 20000, { proof: photo() }), { device: c.noSession }),
      409,
      'CONFLICT_STATE',
    );
  });

  it('rôle refusé ou personne absente', async () => {
    const media = await activated();
    const body = c.otherBody(media, 20000, { proof: photo() });
    await refused(() => c.topup(body, { person: c.w.organizerAdminA }), 403, 'FORBIDDEN');
    await refused(() => c.topup(body, { person: null }), 401, 'UNAUTHENTICATED');
  });

  it('passerelle détenant l’autorité de débit : jamais « Autre »', async () => {
    const media = await activated();
    const set = (value: string) =>
      rows('UPDATE ledger SET debit_authority = $2 WHERE id = $1', [c.w.ids.ledgerA, value]);
    await set('EDGE');
    try {
      await refused(() => c.topup(c.otherBody(media, 500)), 409, 'OTHER_PAYMENT_NOT_ALLOWED');
    } finally {
      await set('CENTRAL');
    }
  });

  it('plafond du portefeuille : 422 entier, sans découpage ni envoi', async () => {
    const restore = await c.setCaps({ maxBalance: 15000, monthly: null });
    try {
      const media = await activated();
      await refused(
        () => c.topup(c.otherBody(media, 20000, { proof: photo() })),
        422,
        'WALLET_LIMIT_EXCEEDED',
      );
    } finally {
      await restore();
    }
    const monthly = await c.setCaps({ maxBalance: null, monthly: 15000 });
    try {
      const media = await activated();
      await refused(
        () => c.topup(c.otherBody(media, 20000, { proof: photo() })),
        422,
        'MONTHLY_TOPUP_LIMIT_EXCEEDED',
      );
    } finally {
      await monthly();
    }
  });

  it('formes refusées', async () => {
    const media = await activated();
    for (const extra of [
      { method: 'CASH' },
      { method: 'CASH', other_method: undefined, proof: reference() },
      { other_method: undefined },
      { other_method: 'MTN' },
      { cash_tendered: 50000 },
      { proof: reference('7K2') },
      { proof: { ...reference(), content_base64: PNG } },
      { source: 'OFFLINE_SYNC' },
    ])
      await refused(() => c.topup(c.otherBody(media, 500, extra)), 400, 'VALIDATION_FAILED');
  });
});

describe('preuve et photo', () => {
  it('10 000 sans preuve passe ; 10 001 l’exige', async () => {
    expect((await buy(10000)).status).toBe(201);
    await refused(async () => buy(10001), 422, 'OTHER_PAYMENT_PROOF_REQUIRED');
    await refused(
      async () => buy(10001, { proof: { kind: 'PHOTO', media_type: 'image/png' } }),
      422,
      'OTHER_PAYMENT_PROOF_REQUIRED',
    );
    const ok = await buy(10001, { proof: reference() });
    expect(await purchase(ok.body.other_payment_id)).toMatchObject({
      proof_kind: 'REFERENCE_SUFFIX',
      reference_suffix: '7K2P',
    });
  });

  it('PNG et JPEG : photo rattachée, relue par l’organisateur ; panne du stockage en lecture : 503', async () => {
    for (const [content, type] of [
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
    ] as const) {
      const res = await buy(20000, { proof: photo(content, type) });
      expect(res.status).toBe(201);
      const url = `/v1/other-payments/${res.body.other_payment_id}/receipt`;
      const auth = `Bearer ${await c.w.idp.accessToken(c.w.organizerAdminA.subject)}`;
      const read = () => request(c.app.getHttpServer()).get(url).set('Authorization', auth);
      const got = await read().buffer(true);
      expect([got.status, got.headers['content-type']]).toEqual([200, type]);
      expect(got.body).toEqual(Buffer.from(content, 'base64'));
      const get = jest
        .spyOn(store, 'get')
        .mockRejectedValueOnce(new PhotoStoreError('get', 'Timeout'));
      const down = await read();
      expect([down.status, down.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
      get.mockRestore();
    }
  });

  it('format, taille, type annoncé ou base64 faux : RECEIPT_INVALID, aucun envoi', async () => {
    const gif = Buffer.from('GIF89a......').toString('base64');
    const big = Buffer.alloc(2_097_153);
    Buffer.from([0xff, 0xd8, 0xff]).copy(big);
    for (const proof of [
      photo(gif, 'image/jpeg'),
      photo(big.toString('base64'), 'image/jpeg'),
      photo(PNG, 'image/jpeg'),
      photo(`${PNG.slice(0, -2)}!!`),
    ])
      await refused(async () => buy(20000, { proof }), 422, 'RECEIPT_INVALID');
  });

  it('stockage en panne à l’envoi : 503, rien d’écrit, la même clé rejoue', async () => {
    const media = await activated();
    const key = c.seqKey(c.device);
    const body = c.otherBody(media, 20000, { proof: photo() });
    const before = await written();
    put.mockRejectedValueOnce(new PhotoStoreError('put', 'Timeout'));
    const down = await c.topup(body, { key });
    expect([down.status, down.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
    expect(await written()).toEqual(before);
    expect((await c.topup(body, { key })).status).toBe(201);
  });

  it('ni journal ni audit ne portent la photo', async () => {
    const audit = await rows<{ after: unknown }>(
      "SELECT after FROM audit_log WHERE action = 'CASH_TOPUP'",
    );
    const everything = JSON.stringify(audit) + logged.join('\n');
    expect(everything).not.toContain(PNG.slice(0, 40));
    expect(everything).not.toContain(SENTINEL);
    expect(everything).toContain('other_payment_id');
  });
});

describe('jeton du superviseur', () => {
  it('50 000 sans jeton passe ; 50 001 l’exige, sans envoi ; avec jeton : valideur enregistré', async () => {
    expect((await buy(50000, { proof: reference() })).status).toBe(201);
    await refused(async () => buy(50001, { proof: photo() }), 403, 'APPROVAL_REQUIRED');
    const body = c.otherBody(await activated(), 50001, { proof: photo() });
    const res = await c.topup(body, { approval: await c.approve(body) });
    expect(res.status).toBe(201);
    expect(await purchase(res.body.other_payment_id)).toMatchObject({
      approved_by: c.w.supervisorA.userId,
      created_by: c.w.cashierA.userId,
    });
  });

  it('usage unique : rejeu du jeton refusé, deux requêtes simultanées n’en passent qu’une', async () => {
    const body = c.otherBody(await activated(), 60000, { proof: reference() });
    const approval = await c.approve(body);
    const [a, b] = await Promise.all([c.topup(body, { approval }), c.topup(body, { approval })]);
    expect([a.status, b.status].sort()).toEqual([201, 403]);
    await refused(() => c.topup(body, { approval }), 403, 'APPROVAL_INVALID');
  });

  it('jeton d’une autre requête, d’un autre terminal, d’une autre opération, expiré : refusé', async () => {
    const body = c.otherBody(await activated(), 60000, { proof: photo() }) as object;
    for (const options of [
      { boundBody: { ...body, amount: 70000 } },
      { device: c.other },
      { act: 'releaseMedia' },
      { ttlSeconds: -10 },
    ]) {
      const approval = await c.approve(body, options);
      await refused(() => c.topup(body, { approval }), 403, 'APPROVAL_INVALID');
    }
  });

  it('valideur = caissier, ou sans le rôle SUPERVISOR : refusé', async () => {
    const body = c.otherBody(await activated(), 60000, { proof: reference() });
    const self = await c.approve(body);
    await refused(
      () => c.topup(body, { approval: self, person: c.w.supervisorA }),
      403,
      'APPROVAL_INVALID',
    );
    const cashier = await withOwner((db) =>
      c.w.idp.createPerson(db, {
        operatorId: c.w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: c.w.ids.eventA }],
      }),
    );
    const approval = await c.approve(body, { approver: cashier });
    await refused(() => c.topup(body, { approval }), 403, 'APPROVAL_INVALID');
  });

  it('jeton présenté sous le seuil : vérifié, consommé, valideur enregistré', async () => {
    const body = c.otherBody(await activated(), 500);
    const before = await written();
    const res = await c.topup(body, { approval: await c.approve(body) });
    expect(res.status).toBe(201);
    expect((await written()).uses).toBe(before.uses + 1);
    expect(await purchase(res.body.other_payment_id)).toMatchObject({
      approved_by: c.w.supervisorA.userId,
    });
  });
});

describe('corps de la route', () => {
  const post = async (path: string, body: string, staff = true) => {
    let req = request(c.app.getHttpServer())
      .post(path)
      .set(c.device.headers)
      .set('Idempotency-Key', c.seqKey(c.device))
      .set('Content-Type', 'application/json');
    if (staff)
      req = req.set(
        'X-Staff-Authorization',
        `Bearer ${await c.w.idp.staffToken(c.w.cashierA, c.device.deviceId)}`,
      );
    return req.send(body);
  };
  const sized = (bytes: number) => `{"x":"${'a'.repeat(bytes - 8)}"}`;

  it('3 Mio au plus, 100 ko ailleurs ; rien n’est lu sans personne ni terminal', async () => {
    const limit = 3 * 1_048_576;
    expect((await post('/v1/topups/desk', sized(limit))).status).toBe(400);
    expect((await post('/v1/topups/desk', sized(limit + 1))).status).toBe(413);
    // L'analyseur global garde sa borne de 100 ko : refus avant la route (statut d'origine : 500).
    expect((await post('/v1/media/activations', sized(200_000))).status).toBeGreaterThanOrEqual(
      413,
    );
    // Corps illisible : 400 s'il était lu, 401 sinon (la garde répond sans lui).
    expect((await post('/v1/topups/desk', '{', false)).status).toBe(401);
    const unknown = await request(c.app.getHttpServer())
      .post('/v1/topups/desk')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(unknown.status).toBe(401);
    const broken = await post('/v1/topups/desk', `{"proof":"${SENTINEL}`);
    expect(broken.status).toBe(400);
    expect(JSON.stringify(broken.body) + logged.join('')).not.toContain(SENTINEL);
  });
});

describe('autres lecteurs de TOPUP_OTHER', () => {
  it('assiette des frais du prestataire et achats du jour de la console', async () => {
    const read = async () => {
      const bases = await withOwner((db) =>
        readBases({ client: db, ledgerId: c.w.ids.ledgerA } as never),
      );
      const res = await request(c.app.getHttpServer())
        .get(`/v1/operators/${c.w.ops.a}/dashboard`)
        .set('Authorization', `Bearer ${await c.w.idp.accessToken(c.w.operatorAdminA.subject)}`);
      expect(res.status).toBe(200);
      return { fee: bases.TOPUP_AMOUNT, today: res.body.topups_today[0]?.total ?? 0 };
    };
    const before = await read();
    // `occurred_at` écrit est l'heure de la base : l'achat est du jour.
    expect((await buy(700)).status).toBe(201);
    const after = await read();
    expect(after.fee - before.fee).toBe(700n);
    expect(after.today - before.today).toBe(700);
  });
});

describe('plafonds du prestataire sur les seuils', () => {
  it('seuil de l’organisateur au-dessus du plafond : refusé par la route de l’événement', async () => {
    for (const [key, over] of [
      ['other_payment_proof_threshold', 10001],
      ['other_payment_supervisor_threshold', 50001],
    ] as const) {
      const res = await request(c.app.getHttpServer())
        .patch(`/v1/operators/${c.w.ops.a}/events/${c.w.ids.eventA}`)
        .set('Authorization', `Bearer ${await c.w.idp.accessToken(c.w.organizerAdminA.subject)}`)
        .set('Idempotency-Key', randomUUID())
        .send({ [key]: over });
      expect(res.status).toBe(422);
      expect(JSON.stringify(res.body)).toContain(`operator.${key}_cap`);
    }
  });
});

describe('grand livre LEGACY', () => {
  it('« Autre » : 409, rien d’écrit ni envoyé ; espèces inchangées', async () => {
    const legacy = await createCashWorld();
    try {
      const spy = jest.spyOn(legacy.app.get<PhotoAccess>(PHOTO_ACCESS, { strict: false }), 'put');
      const media = await legacy.fresh(legacy.batches.plain);
      await legacy.activate(media);
      const before = await legacy.counts();
      const res = await legacy.topup(legacy.otherBody(media, 20000, { proof: photo() }));
      expect([res.status, res.body.code]).toEqual([409, 'OTHER_PAYMENT_NOT_ALLOWED']);
      expect(await legacy.counts()).toEqual(before);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      await legacy.close();
    }
  });
});
