// Parcours de connexion du personnel, de bout en bout (WP14, T067 ; SC-003, FR-009 à FR-014, NFR-005 ; quickstart 4 et 5) :
// création du caissier par l'API (createUser, grantRole, resendCashierAccess), activateCashier (code + PIN en un appel),
// createStaffSession, même jeton depuis un autre terminal (401), 5 PIN faux (blocage de 15 min), unlockCashier,
// createApprovalToken puis unlockVendor par le terminal, vendeur à activer (401 et non 500), 20 essais parallèles.
// Terminaux réels (trois preuves, HTTPS) ; royaume des terminaux : le faux qui signe (jamais un Keycloak).
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { StaffSessionService } from '../../../src/identity/staff-session/staff-session.service';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import type { SigningTerminalIdentity } from '../../support/terminal-realm-tokens';
import type { TestTerminal } from '../../support/test-terminal';
import { createVendorWorld, type VendorWorld } from '../vendors/vendor-fixtures';

jest.setTimeout(300_000);

const PIN = '314159';
const WRONG = '915284';
const SUP_PIN = '482915';

describe('parcours de connexion du personnel (SC-003)', () => {
  let v: VendorWorld;
  let identity: SigningTerminalIdentity;
  let desk: TestTerminal;
  let otherDesk: TestTerminal;

  beforeAll(async () => {
    v = await createVendorWorld((w) => {
      identity = w.idp.terminal.identity();
      return [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    });
    // Le commerçant du monde est un commerçant de l'organisateur de l'événement A (party.parent_id).
    await withOwner((db) =>
      db.query('UPDATE party SET parent_id = $2 WHERE id = $1', [
        v.posA.merchantId,
        v.w.ids.organizerA,
      ]),
    );
    desk = await v.enrolled({ posId: null, mode: 'TOPUP_DESK' });
    otherDesk = await v.enrolled({ posId: null, mode: 'TOPUP_DESK' });
  });
  afterAll(async () => {
    await v?.close();
  });

  const admin = () => v.w.organizerAdminA.token;
  const api = (path: string, body: unknown = {}) =>
    request(v.app.getHttpServer())
      .post(`/v1${path}`)
      .set('Authorization', `Bearer ${admin()}`)
      .set('Idempotency-Key', randomUUID())
      .send(body as object);
  const lock = async (userId: string) =>
    (
      await ownerRows<{ failed_attempts: number; gap_ms: number | null }>(
        `SELECT failed_attempts, extract(epoch FROM (locked_until - last_attempt_at)) * 1000 AS gap_ms
           FROM staff_pin_lock WHERE user_id = $1`,
        [userId],
      )
    )[0] ?? { failed_attempts: 0, gap_ms: null };
  const session = (t: TestTerminal, cashierId: string, pin: string) =>
    v.post(t, '/staff-sessions', { cashier_id: cashierId, pin });

  /** Caissier créé par l'API (E2) : createUser, grantRole CASHIER sur l'événement, code d'accès rendu une fois. */
  async function newCashier(): Promise<{ userId: string; code: string }> {
    const subject = `caissier-${randomUUID()}`;
    const created = await api(`/operators/${v.w.ops.a}/users`, {
      issuer: v.w.idp.config.issuer,
      subject,
      display_name: 'Caissier du parcours',
      email: `${subject}@e2e.test`,
    });
    expect(created.status).toBe(201);
    const userId = created.body.user_id as string;
    const granted = await api(`/operators/${v.w.ops.a}/users/${userId}/role-assignments`, {
      role: 'CASHIER',
      scope_type: 'EVENT',
      scope_id: v.w.ids.eventA,
    });
    expect(granted.status).toBe(201);
    const access = await api(`/operators/${v.w.ops.a}/users/${userId}/cashier-access`);
    expect(access.status).toBe(201);
    return { userId, code: access.body.code as string };
  }

  it('caissier : code, activation, session liée au terminal, blocage de 15 min, déblocage', async () => {
    const { userId, code } = await newCashier();
    // Avant l'activation : pas de PIN, refus uniforme.
    expect((await session(desk, userId, PIN)).status).toBe(401);
    expect((await v.post(desk, `/cashiers/${userId}/activate`, { code, pin: PIN })).status).toBe(
      204,
    );
    // Le code est consommé : un second usage est refusé.
    expect((await v.post(desk, `/cashiers/${userId}/activate`, { code, pin: PIN })).status).toBe(
      401,
    );

    const opened = await session(desk, userId, PIN);
    expect(opened.status).toBe(201);
    const token = opened.body.access_token as string;
    const staff = { 'X-Staff-Authorization': `Bearer ${token}` };
    // Même terminal : le jeton passe l'authentification (la forme du corps est jugée ensuite) ; autre terminal : 401.
    const counter = (t: TestTerminal) =>
      t.request(
        v.api.baseUrl,
        v.api.tls.serverCaPem,
        { method: 'POST', path: '/media/activations', body: {}, idempotencyKey: t.seqKey() },
        { headers: staff },
      );
    expect((await counter(desk)).status).not.toBe(401);
    expect((await counter(otherDesk)).status).toBe(401);

    // 5 PIN faux : blocage de 15 min exactement, même avec le bon PIN.
    for (let i = 0; i < 5; i += 1) expect((await session(desk, userId, WRONG)).status).toBe(401);
    const state = await lock(userId);
    expect(state.failed_attempts).toBe(5);
    expect(Math.abs(Number(state.gap_ms) - 15 * 60 * 1000)).toBeLessThan(1000);
    expect((await session(desk, userId, PIN)).status).toBe(401);
    // La personne bloquée ne se débloque pas ; l'ORGANIZER_ADMIN le fait, sans toucher au PIN.
    const unlocked = await api(`/cashiers/${userId}/unlock`);
    expect(unlocked.status).toBeLessThan(300);
    expect((await lock(userId)).failed_attempts).toBe(0);
    expect((await session(desk, userId, PIN)).status).toBe(201);
  });

  it('jeton d’approbation du superviseur puis unlockVendor par le terminal ; rejeu refusé', async () => {
    const sup = await withOwner((db) =>
      v.w.idp.createPerson(db, {
        operatorId: v.w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: v.w.ids.eventA }],
      }),
    );
    const { subject } = await identity.createMirror(sup.userId);
    await identity.setPin(subject, SUP_PIN);
    await withOwner((db) =>
      v.w.idp.terminal.mirror(db, { userId: sup.userId, subject }, v.w.ops.a),
    );
    const vendor = await v.vendor({ pin: PIN });
    await withOwner((db) =>
      db.query('UPDATE vendor SET failed_attempts = 5, locked_at = now() WHERE id = $1', [vendor]),
    );
    const pos = await v.enrolled();
    const issued = await v.post(pos, '/approval-tokens', {
      approver_id: sup.userId,
      pin: SUP_PIN,
      operation_id: 'unlockVendor',
      act_hash: actHash('POST', `/v1/vendors/${vendor}/unlock`, null),
    });
    expect(issued.status).toBe(201);
    const approval = issued.body.approval_token as string;
    const unlock = () =>
      pos.request(
        v.api.baseUrl,
        v.api.tls.serverCaPem,
        { method: 'POST', path: `/vendors/${vendor}/unlock`, idempotencyKey: pos.seqKey() },
        { headers: { 'X-Approval-Token': approval } },
      );
    expect((await unlock()).status).toBe(200);
    const [row] = await ownerRows<{ locked: boolean; failed_attempts: number }>(
      'SELECT locked_at IS NOT NULL AS locked, failed_attempts FROM vendor WHERE id = $1',
      [vendor],
    );
    expect(row).toEqual({ locked: false, failed_attempts: 0 });
    const replay = await unlock();
    expect([replay.status, replay.body.code]).toEqual([403, 'APPROVAL_INVALID']);
  });

  it('vendeur à activer : ouvrir une session rend 401 (jamais 500), même corps qu’un PIN faux', async () => {
    const toActivate = await v.vendor({ pin: null });
    const t = await v.enrolled();
    const pending = await v.post(t, '/vendor-sessions', { vendor_id: toActivate, pin: PIN });
    expect([pending.status, pending.body.code]).toEqual([401, 'VENDOR_PIN_INVALID']);
    const known = await v.vendor({ pin: SUP_PIN });
    const wrong = await v.post(t, '/vendor-sessions', { vendor_id: known, pin: WRONG });
    expect(wrong.status).toBe(401);
    expect({ ...pending.body, instance: 0, request_id: 0 }).toEqual({
      ...wrong.body,
      instance: 0,
      request_id: 0,
    });
  });

  it('NFR-005 : 20 essais de PIN en parallèle, au plus 5 appels au royaume, blocage posé', async () => {
    const { userId, code } = await newCashier();
    expect((await v.post(desk, `/cashiers/${userId}/activate`, { code, pin: PIN })).status).toBe(
      204,
    );
    const before = identity.grantCalls;
    const results = await Promise.all(
      Array.from({ length: 20 }, () => session(desk, userId, WRONG)),
    );
    // Un essai déjà en cours sur le même terminal rend 429 (verrou) ; le reste est refusé, jamais accepté.
    for (const r of results) expect([401, 429]).toContain(r.status);
    expect(identity.grantCalls - before).toBeLessThanOrEqual(5);
    expect((await lock(userId)).failed_attempts).toBeLessThanOrEqual(5);
  });

  it('la base rend REFUSED : aucune session, aucun essai compté (garde de begin_staff_pin_check, WP08)', async () => {
    // Terminal suspendu : le pré-contrôle de l'API (rôle, compte miroir) passe, `begin_staff_pin_check` refuse seul ;
    // ni CL088 ni `cashierSubject` ne couvrent ce cas. Sans le contrôle de l'issue, le bon PIN ouvrirait une session.
    const { userId, code } = await newCashier();
    expect((await v.post(desk, `/cashiers/${userId}/activate`, { code, pin: PIN })).status).toBe(
      204,
    );
    const suspended = await v.enrolled({ posId: null, mode: 'TOPUP_DESK' });
    await withOwner((db) =>
      db.query(`UPDATE device SET status = 'SUSPENDED' WHERE id = $1`, [suspended.deviceId]),
    );
    const service = v.app.get(StaffSessionService, { strict: false });
    const tx = { run: jest.fn() };
    const context = {
      deviceId: suspended.deviceId,
      operatorId: v.w.ops.a,
      eventId: v.w.ids.eventA,
      posId: null,
      agreementPublicKey: null,
    };
    await expect(
      service.open(context, { cashierId: userId, pin: PIN }, tx as never, {} as never),
    ).rejects.toMatchObject({ code: 'STAFF_PIN_INVALID' });
    expect(tx.run).not.toHaveBeenCalled();
    expect((await lock(userId)).failed_attempts).toBe(0);
  });
});
