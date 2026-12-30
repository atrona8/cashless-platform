// Liste de notifications du festivalier, jetons d'alerte et `corrects_id` de l'historique (mission
// RE, WP06 ; ADR-476 ; SPEC §13.5). La correction passe par l'API ; chaque compte ne voit que ses
// lignes, y compris au sein d'un même prestataire.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AuditService } from '../../../src/audit/audit.service';
import { withOwner } from '../../support/db';
import {
  createCorrectionWorld,
  type CorrectionWorld,
  type Recharge,
} from '../../support/desk-correction-fixtures';
import { createTestCustomer, type TestCustomer } from '../../support/fake-customer';
import { ownerRows } from '../../support/media-fixtures';

jest.setTimeout(180_000);

describe('notifications du festivalier après une correction', () => {
  let x: CorrectionWorld;
  let eventName: string;

  beforeAll(async () => {
    x = await createCorrectionWorld();
    eventName = (
      await ownerRows<{ name: string }>('SELECT name FROM event WHERE id = $1', [x.c.w.ids.eventA])
    )[0]!.name;
  });
  afterAll(() => x.c.app.close());

  const http = () => request(x.c.app.getHttpServer());
  const customer = (operatorId = x.c.w.ops.a) =>
    withOwner((db) => createTestCustomer(db, operatorId));
  const link = (walletId: string, c: TestCustomer) =>
    withOwner((db) =>
      db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [walletId, c.customerId]),
    );
  const list = (c: TestCustomer, query = '', language = 'fr') =>
    http().get(`/v1/me/notifications${query}`).set(c.headers).set('Accept-Language', language);
  const unread = async (c: TestCustomer): Promise<number> =>
    (await http().get('/v1/me/notifications/unread-count').set(c.headers)).body.count as number;
  const read = (c: TestCustomer, id: string) =>
    http()
      .post(`/v1/me/notifications/${id}/read`)
      .set(c.headers)
      .set('Idempotency-Key', randomUUID());
  const putToken = (c: TestCustomer, installation: string, body: object, key = randomUUID()) =>
    http()
      .put(`/v1/me/push-tokens/${installation}`)
      .set(c.headers)
      .set('Idempotency-Key', key)
      .send(body);
  const tokens = (c: TestCustomer) =>
    ownerRows<{ installation_id: string; token: string }>(
      `SELECT installation_id, token FROM customer_push_token WHERE customer_id = $1
        ORDER BY installation_id`,
      [c.customerId],
    );

  /** Recharge d'un compte sans numéro vérifié, puis sa correction. */
  async function corrected(c: TestCustomer, amount: number | null) {
    const r: Recharge = await x.recharge(100_000);
    await link(r.walletId, c);
    const res = await x.correct(r.txId, x.body(r.media, amount));
    expect(res.status).toBe(201);
    return { r, body: res.body as { corrected_transaction_id?: string | null } };
  }

  it('compte sans numéro vérifié : une ligne, texte composé à la lecture, ni solde ni nom', async () => {
    const c = await customer();
    await corrected(c, 10_000);
    const res = await list(c);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.has_more).toBe(false);
    expect(res.body.data).toEqual([
      {
        id: expect.any(String),
        kind: 'CASH_TOPUP_CORRECTED',
        event_id: x.c.w.ids.eventA,
        event_name: eventName,
        old_amount: 100_000,
        new_amount: 10_000,
        currency: 'XOF',
        title: expect.any(String),
        body: expect.stringContaining('10 000 FCFA'),
        created_at: expect.any(String),
        read_at: null,
      },
    ]);
    expect(res.body.data[0].body).not.toMatch(/http|Festivalier|solde/i);
    const english = await list(c, '', 'en-GB,fr;q=0.5');
    expect(english.body.data[0].body).not.toBe(res.body.data[0].body);
  });

  it('annulation : montant corrigé nul ; lu une fois, compteur à zéro', async () => {
    const c = await customer();
    await corrected(c, null);
    expect(await unread(c)).toBe(1);
    const [note] = (await list(c)).body.data;
    expect([note.kind, note.new_amount]).toEqual(['CASH_TOPUP_CANCELLED', null]);
    const first = await read(c, note.id);
    expect(first.status).toBe(200);
    expect(first.body.read_at).toEqual(expect.any(String));
    const again = await read(c, note.id);
    expect(again.body.read_at).toBe(first.body.read_at);
    expect(await unread(c)).toBe(0);
  });

  it('pages : de la plus récente à la plus ancienne, sans doublon', async () => {
    const c = await customer();
    await corrected(c, 10_000);
    await corrected(c, null);
    const one = await list(c, '?limit=1');
    expect([one.body.data.length, one.body.has_more]).toEqual([1, true]);
    const two = await list(c, `?limit=1&cursor=${one.body.next_cursor}`);
    expect(two.body.has_more).toBe(false);
    expect([one.body.data[0].kind, two.body.data[0].kind]).toEqual([
      'CASH_TOPUP_CANCELLED',
      'CASH_TOPUP_CORRECTED',
    ]);
    expect((await list(c, '?limit=0')).status).toBe(400);
    expect((await list(c, '?cursor=xx')).status).toBe(422);
  });

  it('un autre compte, du même prestataire ou d’un autre, ne voit, ne lit ni ne marque rien', async () => {
    const c = await customer();
    await corrected(c, 10_000);
    const [note] = (await list(c)).body.data;
    const unknown = await read(c, randomUUID());
    expect(unknown.status).toBe(404);
    for (const other of [await customer(), await customer(x.c.w.ops.b)]) {
      expect((await list(other)).body.data).toEqual([]);
      expect(await unread(other)).toBe(0);
      const res = await read(other, note.id);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe(unknown.body.code);
    }
    expect((await read(c, 'x')).status).toBe(404);
    expect(await unread(c)).toBe(1);
  });

  it('transaction annulée : ni ligne ni alerte ; rejeu : une seule de chaque', async () => {
    const c = await customer();
    expect((await putToken(c, 'tel-1', { platform: 'ANDROID', token: 'tok-rejeu' })).status).toBe(
      204,
    );
    const r = await x.recharge(100_000);
    await link(r.walletId, c);
    const counts = () =>
      ownerRows<{ notes: number; pushes: number }>(
        `SELECT (SELECT count(*)::int FROM customer_notification WHERE customer_id = $1) AS notes,
                (SELECT count(*)::int FROM customer_push_delivery WHERE customer_id = $1) AS pushes`,
        [c.customerId],
      );
    const audit = x.c.app.get(AuditService, { strict: false });
    const record = audit.record.bind(audit);
    const spy = jest.spyOn(audit, 'record').mockImplementation((client, entry) => {
      if (entry.action === 'CASH_TOPUP_CORRECTED') return Promise.reject(new Error('panne'));
      return record(client, entry);
    });
    try {
      expect((await x.correct(r.txId, x.body(r.media, 10_000))).status).toBe(500);
    } finally {
      spy.mockRestore();
    }
    expect(await counts()).toEqual([{ notes: 0, pushes: 0 }]);
    const sent = x.body(r.media, 10_000);
    const key = x.c.seqKey(x.c.device);
    expect((await x.correct(r.txId, sent, { key })).status).toBe(201);
    expect((await x.correct(r.txId, sent, { key })).status).toBe(201);
    expect(await counts()).toEqual([{ notes: 1, pushes: 1 }]);
  });

  it('historique : corrects_id sur la bonne recharge seulement', async () => {
    const c = await customer();
    const { r } = await corrected(c, 10_000);
    const res = await http().get(`/v1/me/wallets/${r.walletId}/transactions`).set(c.headers);
    expect(res.status).toBe(200);
    const movements = res.body.data as Array<{
      transaction_id: string;
      corrects_id: string | null;
    }>;
    const fixed = movements.filter((m) => m.corrects_id !== null);
    expect(fixed.map((m) => m.corrects_id)).toEqual([r.txId]);
    expect(fixed[0]!.transaction_id).not.toBe(r.txId);
    expect(movements.length).toBeGreaterThanOrEqual(3);
  });

  it('historique : une correction corrigée puis annulée garde un lien par bonne recharge', async () => {
    const c = await customer();
    const { r, body } = await corrected(c, 10_000);
    const first = body.corrected_transaction_id!;
    const again = await x.correct(first, x.body(r.media, 6_000));
    expect(again.status).toBe(201);
    const second = again.body.corrected_transaction_id as string;
    expect((await x.correct(second, x.body(r.media, null))).status).toBe(201);
    const res = await http().get(`/v1/me/wallets/${r.walletId}/transactions`).set(c.headers);
    const links = (res.body.data as Array<{ transaction_id: string; corrects_id: string | null }>)
      .filter((m) => m.corrects_id !== null)
      .map((m) => [m.transaction_id, m.corrects_id]);
    expect(links).toHaveLength(2);
    expect(links).toEqual(
      expect.arrayContaining([
        [first, r.txId],
        [second, first],
      ]),
    );
  });

  it('jeton : enregistré, jamais rendu, à un seul compte, retiré à la demande', async () => {
    const first = await customer();
    const second = await customer();
    const elsewhere = await customer(x.c.w.ops.b);
    const fresh = await putToken(first, 'tel-1', { platform: 'IOS', token: 'tok-partage' });
    expect([fresh.status, fresh.text]).toEqual([204, '']);
    const taken = await putToken(second, 'tel-9', { platform: 'IOS', token: 'tok-partage' });
    // Rien ne dit que le jeton servait à un autre compte.
    expect([taken.status, taken.text]).toEqual([fresh.status, fresh.text]);
    expect(await tokens(first)).toEqual([]);
    await putToken(elsewhere, 'tel-1', { platform: 'IOS', token: 'tok-partage' });
    expect(await tokens(second)).toEqual([]);

    await putToken(first, 'tel-1', { platform: 'ANDROID', token: 'tok-a' });
    // Le retrait d'un autre compte ne fait rien.
    const foreign = await http()
      .delete('/v1/me/push-tokens/tel-1')
      .set(second.headers)
      .set('Idempotency-Key', randomUUID());
    expect(foreign.status).toBe(204);
    expect(await tokens(first)).toEqual([{ installation_id: 'tel-1', token: 'tok-a' }]);
    await http()
      .delete('/v1/me/push-tokens/tel-1')
      .set(first.headers)
      .set('Idempotency-Key', randomUUID());
    expect(await tokens(first)).toEqual([]);
    expect(
      await ownerRows<{ n: number }>(
        `SELECT count(*)::int AS n FROM api_idempotency WHERE response_body::text LIKE '%tok-%'`,
        [],
      ),
    ).toEqual([{ n: 0 }]);
  });

  it('jeton ou installation invalides : 422 sans recopier la valeur', async () => {
    const c = await customer();
    for (const [installation, body] of [
      ['tel-1', { platform: 'WEB', token: 'secret-jeton' }],
      ['tel-1', { platform: 'IOS', token: 'secret jeton' }],
      ['tel-1', { platform: 'IOS', token: 'secret-jeton', extra: 1 }],
      ['tel-1', { platform: 'IOS' }],
      ['tel%201', { platform: 'IOS', token: 'secret-jeton' }],
    ] as const) {
      const res = await putToken(c, installation, body);
      expect(res.status).toBe(422);
      expect(res.text).not.toContain('secret');
    }
    expect(await tokens(c)).toEqual([]);
  });

  it('sans jeton festivalier : 401 sur les cinq routes', async () => {
    const id = randomUUID();
    for (const res of await Promise.all([
      http().get('/v1/me/notifications'),
      http().get('/v1/me/notifications/unread-count'),
      http().post(`/v1/me/notifications/${id}/read`).set('Idempotency-Key', id),
      http().put('/v1/me/push-tokens/tel-1').set('Idempotency-Key', id).send({}),
      http().delete('/v1/me/push-tokens/tel-1').set('Idempotency-Key', id),
    ]))
      expect(res.status).toBe(401);
  });
});
