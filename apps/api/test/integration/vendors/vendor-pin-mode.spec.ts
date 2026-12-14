// Mode du PIN des vendeurs (mission E, WP09 ; FR-011, ADR-307, E13) : `vendor_pin_mode` par participation.
// `GENERATED` (défaut) : le serveur tire le PIN, rendu une fois ; `SELF_CHOSEN` : aucun PIN, un code d'activation
// rendu une fois. Aucun PIN ni code dans l'audit, le registre d'idempotence ou la base en clair.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { seedEventWithDevice } from '../../support/approval-event';
import { withOwner } from '../../support/db';
import { contractViolations } from '../../support/contract-schema';
import { ownerRows } from '../../support/media-fixtures';
import { createVendorWorld, setPinMode, type VendorWorld } from './vendor-fixtures';

jest.setTimeout(120_000);

describe('Mode du PIN des vendeurs (WP09)', () => {
  let v: VendorWorld;
  const create = (token: string, merchant: string, key = randomUUID()) =>
    request(v.app.getHttpServer())
      .post(`/v1/merchants/${merchant}/vendors`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key)
      .send({ display_name: 'Awa' });

  beforeAll(async () => {
    v = await createVendorWorld();
  });
  afterAll(async () => {
    await v?.close();
  });

  it('GENERATED par défaut : PIN tiré (6 chiffres, jamais faible), pas de code, empreinte en base', async () => {
    const res = await create(v.merchantAdminA.token, v.posA.merchantId);
    expect(res.status).toBe(201);
    expect(contractViolations('VendorCreated', res.body)).toEqual([]);
    expect(res.body.pin).toMatch(/^[0-9]{6}$/);
    expect(res.body).not.toHaveProperty('activation_code');
    const [row] = await ownerRows<{ pin_hash: string | null }>(
      'SELECT pin_hash FROM vendor WHERE id = $1',
      [res.body.vendor_id],
    );
    expect(row!.pin_hash).toMatch(/^\$argon2id\$/);
    const codes = await ownerRows('SELECT 1 FROM vendor_activation_code WHERE vendor_id = $1', [
      res.body.vendor_id,
    ]);
    expect(codes).toEqual([]);
  });

  it('SELF_CHOSEN : aucun PIN en base, code d’activation rendu une fois, seule l’empreinte HMAC est gardée', async () => {
    await withOwner((db) => setPinMode(db, v.w.ops.a, v.posA.participationId, 'SELF_CHOSEN'));
    const key = randomUUID();
    const res = await create(v.merchantAdminA.token, v.posA.merchantId, key);
    expect(res.status).toBe(201);
    expect(contractViolations('VendorCreated', res.body)).toEqual([]);
    expect(res.body).not.toHaveProperty('pin');
    const code = res.body.activation_code as string;
    expect(code).toMatch(/^[0-9]{8}$/);
    expect(new Date(res.body.activation_expires_at as string).getTime()).toBeGreaterThan(
      Date.now() + 71 * 3_600_000,
    );
    const [row] = await ownerRows<{ pin_hash: string | null }>(
      'SELECT pin_hash FROM vendor WHERE id = $1',
      [res.body.vendor_id],
    );
    expect(row!.pin_hash).toBeNull();
    const stored = await ownerRows<{ code_hmac: string; attempts: number }>(
      'SELECT code_hmac, attempts FROM vendor_activation_code WHERE vendor_id = $1',
      [res.body.vendor_id],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]!.code_hmac).toMatch(/^[0-9a-f]{64}$/);
    // Le code n'est ni dans l'audit, ni dans le registre d'idempotence ; le rejeu de la clé reçoit 409.
    const audit = await ownerRows<{ text: string }>(
      `SELECT row_to_json(a)::text AS text FROM audit_log a WHERE object_id = $1`,
      [res.body.vendor_id],
    );
    const idem = await ownerRows<{ text: string }>(
      `SELECT row_to_json(i)::text AS text FROM api_idempotency i WHERE idempotency_key = $1`,
      [key],
    );
    for (const { text } of [...audit, ...idem]) expect(text).not.toContain(code);
    const replay = await create(v.merchantAdminA.token, v.posA.merchantId, key);
    expect([replay.status, replay.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(replay.text).not.toContain(code);
  });

  it('commerçant à deux participations dont une seule en SELF_CHOSEN : GENERATED (le plus sûr)', async () => {
    // Le commerçant de posB : une participation en SELF_CHOSEN, une seconde sans réglage (défaut GENERATED).
    const second = await withOwner(async (db) => {
      const id = randomUUID();
      const other = await seedEventWithDevice(db, v.w.ops.a, v.w.ids.organizerA);
      await db.query(
        `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
         VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
        [id, v.w.ops.a, other.eventId, v.posB.merchantId],
      );
      await setPinMode(db, v.w.ops.a, v.posB.participationId, 'SELF_CHOSEN');
      return id;
    });
    expect(second).toBeTruthy();
    const admin = await withOwner((db) =>
      v.w.idp.createPerson(db, {
        operatorId: v.w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: v.posB.merchantId }],
      }),
    );
    const res = await create(admin.token, v.posB.merchantId);
    expect(res.status).toBe(201);
    expect(res.body.pin).toMatch(/^[0-9]{6}$/);
  });

  it('SELF_CHOSEN : réinitialisation — code émis, blocage levé, sessions fermées, ancien PIN refusé, activation possible', async () => {
    // posA est en SELF_CHOSEN (réglage posé plus haut). Vendeur créé puis activé avec un PIN choisi.
    const created = await create(v.merchantAdminA.token, v.posA.merchantId);
    expect(created.status).toBe(201);
    const id = created.body.vendor_id as string;
    const t = await v.enrolled();
    const first = '735194';
    expect(
      (
        await v.post(t, `/vendors/${id}/activate`, {
          code: created.body.activation_code,
          pin: first,
        })
      ).status,
    ).toBe(204);
    expect((await v.post(t, '/vendor-sessions', { vendor_id: id, pin: first })).status).toBe(201);
    await withOwner((db) =>
      db.query('UPDATE vendor SET failed_attempts = 5, locked_at = now() WHERE id = $1', [id]),
    );
    const reset = await request(v.app.getHttpServer())
      .post(`/v1/vendors/${id}/pin`)
      .set('Authorization', `Bearer ${v.merchantAdminA.token}`)
      .set('Idempotency-Key', randomUUID())
      .send({});
    expect(reset.status).toBe(200);
    expect(reset.body).not.toHaveProperty('pin');
    expect(reset.body.locked).toBe(false);
    const code = reset.body.activation_code as string;
    expect(code).toMatch(/^[0-9]{8}$/);
    const [row] = await ownerRows<{ pin_hash: string | null; failed_attempts: number }>(
      'SELECT pin_hash, failed_attempts FROM vendor WHERE id = $1',
      [id],
    );
    expect(row).toEqual({ pin_hash: null, failed_attempts: 0 });
    const sessions = await ownerRows<{ closed_reason: string | null }>(
      'SELECT closed_reason FROM vendor_session WHERE vendor_id = $1',
      [id],
    );
    expect(sessions.map((s) => s.closed_reason)).toEqual(['PIN_CHANGED']);
    // Ancien PIN refusé (plus d'empreinte), puis activation avec le nouveau code et un nouveau PIN.
    expect((await v.post(t, '/vendor-sessions', { vendor_id: id, pin: first })).status).toBe(401);
    const next = '286405';
    expect((await v.post(t, `/vendors/${id}/activate`, { code, pin: next })).status).toBe(204);
    expect((await v.post(t, '/vendor-sessions', { vendor_id: id, pin: first })).status).toBe(401);
    expect((await v.post(t, '/vendor-sessions', { vendor_id: id, pin: next })).status).toBe(201);
  });
});
