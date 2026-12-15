// `POST /vendors/{vendor_id}/pin-change` (`changeVendorPin`, mission E, WP09 ; FR-012, NFR-002, NFR-003).
// Session de vendeur ouverte sur le terminal ; ancien PIN vérifié par le processus `vendor-pin` avec essai compté
// AVANT la vérification (un ancien PIN faux est un essai faux : 5 = blocage) ; autres sessions fermées.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ownerRows } from '../../support/media-fixtures';
import { createVendorWorld, type VendorWorld } from './vendor-fixtures';

jest.setTimeout(180_000);

const OLD = '735194';
const NEW = '286405';

describe('Changement de PIN par le vendeur (WP09)', () => {
  let v: VendorWorld;
  const row = async (id: string) =>
    (
      await ownerRows<{ failed_attempts: number; locked: boolean; pin_hash: string }>(
        `SELECT failed_attempts, locked_at IS NOT NULL AS locked, pin_hash FROM vendor WHERE id = $1`,
        [id],
      )
    )[0]!;
  const change = (t: Parameters<VendorWorld['post']>[0], id: string, body: unknown, key?: string) =>
    v.post(t, `/vendors/${id}/pin-change`, body, key ? { key } : {});
  /** Terminal avec session ouverte pour un vendeur neuf. */
  const logged = async () => {
    const t = await v.enrolled();
    const id = await v.vendor({ pin: OLD });
    const open = await v.post(t, '/vendor-sessions', { vendor_id: id, pin: OLD });
    expect(open.status).toBe(201);
    return { t, id };
  };

  beforeAll(async () => {
    v = await createVendorWorld();
  });
  afterAll(async () => {
    await v?.close();
  });

  it('bon ancien PIN : 204, nouveau PIN actif, ancien refusé, autres sessions fermées (PIN_CHANGED), audit sans PIN', async () => {
    const { t, id } = await logged();
    const other = await v.enrolled();
    const key = randomUUID();
    const before = (await row(id)).pin_hash;
    const res = await change(t, id, { old_pin: OLD, new_pin: NEW }, key);
    expect(res.status).toBe(204);
    expect((await row(id)).pin_hash).not.toBe(before);
    const sessions = await ownerRows<{ closed_reason: string | null }>(
      'SELECT closed_reason FROM vendor_session WHERE vendor_id = $1',
      [id],
    );
    expect(sessions.map((s) => s.closed_reason)).toEqual(['PIN_CHANGED']);
    expect((await v.post(other, '/vendor-sessions', { vendor_id: id, pin: OLD })).status).toBe(401);
    expect((await v.post(other, '/vendor-sessions', { vendor_id: id, pin: NEW })).status).toBe(201);
    const audit = await ownerRows<{ text: string }>(
      `SELECT row_to_json(a)::text AS text FROM audit_log a
        WHERE object_id = $1 AND action = 'VENDOR_PIN_CHANGED'`,
      [id],
    );
    expect(audit).toHaveLength(1);
    const idem = await ownerRows<{ text: string }>(
      `SELECT row_to_json(i)::text AS text FROM api_idempotency i WHERE idempotency_key = $1`,
      [key],
    );
    for (const { text } of [...audit, ...idem]) {
      expect(text).not.toContain(OLD);
      expect(text).not.toContain(NEW);
      expect(text).not.toContain('$argon2');
    }
    expect((await change(t, id, { old_pin: OLD, new_pin: NEW }, key)).status).toBe(409);
  });

  it('ancien PIN faux : 401 VENDOR_PIN_INVALID, essai compté ; 5 essais faux = blocage, même avec le bon PIN ensuite', async () => {
    const { t, id } = await logged();
    const first = await change(t, id, { old_pin: '000001', new_pin: NEW });
    expect([first.status, first.body.code]).toEqual([401, 'VENDOR_PIN_INVALID']);
    expect((await row(id)).failed_attempts).toBe(1);
    for (let i = 0; i < 3; i += 1) await change(t, id, { old_pin: '000001', new_pin: NEW });
    // 5e essai : le bon PIN lui-même est refusé (compté d'abord, blocage posé avant la vérification).
    const fifth = await change(t, id, { old_pin: OLD, new_pin: NEW });
    expect([fifth.status, fifth.body.code]).toEqual([401, 'VENDOR_PIN_INVALID']);
    expect(await row(id)).toMatchObject({ failed_attempts: 5, locked: true });
    const hash = (await row(id)).pin_hash;
    expect((await change(t, id, { old_pin: OLD, new_pin: NEW })).status).toBe(401);
    expect((await row(id)).pin_hash).toBe(hash);
  });

  it('nouveau PIN faible ou identique : 422 sans essai compté ; session d’un autre vendeur ou absente : 401', async () => {
    const { t, id } = await logged();
    const weak = await change(t, id, { old_pin: OLD, new_pin: '123456' });
    expect([weak.status, weak.body.code]).toEqual([422, 'PIN_TOO_WEAK']);
    const same = await change(t, id, { old_pin: OLD, new_pin: OLD });
    expect([same.status, same.body.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect((await row(id)).failed_attempts).toBe(0);
    const other = await v.vendor({ pin: OLD });
    const foreign = await change(t, other, { old_pin: OLD, new_pin: NEW });
    expect([foreign.status, foreign.body.code]).toEqual([401, 'VENDOR_PIN_INVALID']);
    expect((await row(other)).failed_attempts).toBe(0);
    const bare = await v.enrolled();
    const none = await change(bare, id, { old_pin: OLD, new_pin: NEW });
    expect([none.status, none.body.code]).toEqual([401, 'VENDOR_PIN_INVALID']);
    expect((await row(id)).failed_attempts).toBe(0);
  });

  it('corps invalide : 422 sans écho', async () => {
    const { t, id } = await logged();
    for (const body of [{ old_pin: OLD }, { old_pin: 'abcdef', new_pin: NEW }, { pin: NEW }]) {
      const res = await change(t, id, body);
      expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect(res.text).not.toContain(NEW);
    }
  });
});
