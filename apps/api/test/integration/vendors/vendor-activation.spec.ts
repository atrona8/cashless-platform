// `POST /vendors/{vendor_id}/activate` (`activateVendor`, mission E, WP09 ; FR-011, NFR-001, NFR-002). Terminal de
// caisse réel (trois preuves, HTTPS) ; processus `vendor-pin` réel. Code cherché par vendeur, essai compté en base
// avant la comparaison, 5 essais au plus, usage unique, même refus pour tout cas, PIN faible refusé avant l'essai.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { asOperator, createVendorWorld, type VendorWorld } from './vendor-fixtures';

jest.setTimeout(180_000);

const CODE = '40302010';
const PIN = '735194';

describe('Activation du vendeur (WP09)', () => {
  let v: VendorWorld;
  const attempts = async (vendorId: string) =>
    (
      await ownerRows<{ attempts: number; used_at: Date | null }>(
        `SELECT attempts, used_at FROM vendor_activation_code WHERE vendor_id = $1
          ORDER BY created_at DESC LIMIT 1`,
        [vendorId],
      )
    )[0]!;
  const pinHash = async (vendorId: string) =>
    (
      await ownerRows<{ pin_hash: string | null }>('SELECT pin_hash FROM vendor WHERE id = $1', [
        vendorId,
      ])
    )[0]!.pin_hash;
  const toActivate = async (merchantId?: string) => {
    const id = await v.vendor({ pin: null, ...(merchantId ? { merchantId } : {}) });
    await v.issueCode(id, CODE);
    return id;
  };
  const stable = (body: Record<string, unknown>) => {
    const { instance: _i, request_id: _r, ...rest } = body;
    return JSON.stringify(rest);
  };

  beforeAll(async () => {
    v = await createVendorWorld();
  });
  afterAll(async () => {
    await v?.close();
  });

  it('code bon : 204, PIN choisi haché, code consommé, session ouvrable avec ce PIN, audit sans secret', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    expect(await pinHash(id)).toBeNull();
    const key = randomUUID();
    const res = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: PIN }, { key });
    expect(res.status).toBe(204);
    expect(await pinHash(id)).toMatch(/^\$argon2id\$/);
    expect((await attempts(id)).used_at).not.toBeNull();
    const open = await v.post(t, '/vendor-sessions', { vendor_id: id, pin: PIN });
    expect(open.status).toBe(201);
    const audit = await ownerRows<{ text: string; action: string }>(
      `SELECT action, row_to_json(a)::text AS text FROM audit_log a WHERE object_id = $1`,
      [id],
    );
    expect(audit.map((a) => a.action)).toContain('VENDOR_ACTIVATED');
    const idem = await ownerRows<{ text: string }>(
      `SELECT row_to_json(i)::text AS text FROM api_idempotency i WHERE idempotency_key = $1`,
      [key],
    );
    for (const { text } of [...audit, ...idem]) {
      expect(text).not.toContain(CODE);
      expect(text).not.toContain(PIN);
      expect(text).not.toContain('$argon2');
    }
    // Réponse transitoire : le rejeu de la clé reçoit 409.
    const replay = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: PIN }, { key });
    expect(replay.status).toBe(409);
    // Code non réutilisable : le vendeur a déjà un PIN.
    const again = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: '846205' });
    expect([again.status, again.body.code]).toEqual([401, 'ACTIVATION_CODE_INVALID']);
  });

  it('vendeur non habilité sur le point de vente du terminal : refus, aucun essai compté', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    const elsewhere = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO point_of_sale (id, operator_id, participation_id, name)
         VALUES ($1, $2, $3, 'Activation ailleurs')`,
        [elsewhere, v.w.ops.a, v.posA.participationId],
      );
      await asOperator(db, v.w.ops.a, async () => {
        await db.query(
          `INSERT INTO vendor_pos_authorization (operator_id, vendor_id, pos_id, granted_by)
           VALUES ($1, $2, $3, $4)`,
          [v.w.ops.a, id, elsewhere, v.merchantAdminA.userId],
        );
        await db.query("UPDATE vendor SET pos_access = 'SELECTED' WHERE id = $1", [id]);
      });
    });
    const refused = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: PIN });
    expect([refused.status, refused.body.code]).toEqual([401, 'ACTIVATION_CODE_INVALID']);
    expect((await attempts(id)).attempts).toBe(0);
    expect(await pinHash(id)).toBeNull();
    const there = await v.enrolled({ posId: elsewhere });
    const res = await v.post(there, `/vendors/${id}/activate`, { code: CODE, pin: PIN });
    expect(res.status).toBe(204);
    const open = await v.post(there, '/vendor-sessions', { vendor_id: id, pin: PIN });
    expect(open.status).toBe(201);
  });

  it('PIN trivial (123456) : 422 PIN_TOO_WEAK AVANT tout essai (aucun essai compté)', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    for (const pin of ['123456', '000000', '654321']) {
      const res = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin });
      expect([res.status, res.body.code]).toEqual([422, 'PIN_TOO_WEAK']);
    }
    expect((await attempts(id)).attempts).toBe(0);
    expect(await pinHash(id)).toBeNull();
  });

  it('même refus pour code faux, vendeur inconnu, autre point de vente, déjà activé ; seul le bon vendeur compte', async () => {
    const t = await v.enrolled();
    const good = await toActivate();
    const foreign = await toActivate(v.posB.merchantId);
    const activated = await v.vendor({ pin: PIN });
    const cases: Array<[string, string, string]> = [
      ['code faux', good, '11111111'],
      ['inconnu', randomUUID(), CODE],
      ['autre point de vente', foreign, CODE],
      ['déjà activé', activated, CODE],
      ['identifiant mal formé', 'pas-un-uuid', CODE],
    ];
    const bodies = new Set<string>();
    for (const [name, id, code] of cases) {
      const res = await v.post(t, `/vendors/${id}/activate`, { code, pin: PIN });
      expect([name, res.status, res.body.code]).toEqual([name, 401, 'ACTIVATION_CODE_INVALID']);
      bodies.add(stable(res.body));
    }
    expect(bodies.size).toBe(1);
    expect((await attempts(good)).attempts).toBe(1);
    // Le code d'un vendeur d'un autre point de vente ne se brûle pas à distance.
    expect((await attempts(foreign)).attempts).toBe(0);
    expect(await pinHash(foreign)).toBeNull();
  });

  it('5 essais au plus : le 6e est refusé même avec le bon code ; compteur borné à 5', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    for (let i = 0; i < 5; i += 1) {
      const res = await v.post(t, `/vendors/${id}/activate`, { code: '99999999', pin: PIN });
      expect(res.status).toBe(401);
    }
    const sixth = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: PIN });
    expect([sixth.status, sixth.body.code]).toEqual([401, 'ACTIVATION_CODE_INVALID']);
    expect((await attempts(id)).attempts).toBe(5);
    expect(await pinHash(id)).toBeNull();
  });

  it('20 essais parallèles : jamais plus de 5 comptés, et le bon code, venu trop tard, est refusé', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        v.post(t, `/vendors/${id}/activate`, { code: '88888888', pin: PIN }),
      ),
    );
    expect(results.every((r) => r.status === 401)).toBe(true);
    expect((await attempts(id)).attempts).toBe(5);
    const late = await v.post(t, `/vendors/${id}/activate`, { code: CODE, pin: PIN });
    expect(late.status).toBe(401);
    expect(await pinHash(id)).toBeNull();
  });

  it('corps invalide : 422 sans écho ; mode guichet : 422 DEVICE_MODE_NOT_ALLOWED', async () => {
    const t = await v.enrolled();
    const id = await toActivate();
    for (const body of [{ code: '123', pin: PIN }, { code: CODE, pin: '12ab56' }, { code: CODE }]) {
      const res = await v.post(t, `/vendors/${id}/activate`, body);
      expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect(res.text).not.toContain(PIN);
    }
    const desk = await v.enrolled({ mode: 'TOPUP_DESK' });
    const res = await v.post(desk, `/vendors/${id}/activate`, { code: CODE, pin: PIN });
    expect([res.status, res.body.code]).toEqual([422, 'DEVICE_MODE_NOT_ALLOWED']);
    expect((await attempts(id)).attempts).toBe(0);
  });
});
