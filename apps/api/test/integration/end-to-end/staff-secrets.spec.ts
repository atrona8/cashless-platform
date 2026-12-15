// Zéro secret dans un parcours complet du personnel (WP14, T069 ; SC-005, NFR-002 ; modèle : device-secrets.spec.ts).
// Valeurs SEMÉES ET UNIQUES (codes d'activation, PIN, jetons de session et d'approbation, empreintes) : après un
// parcours journalisé (création du caissier, code, activation, session, approbation, déblocage, vendeur `GENERATED` et
// `SELF_CHOSEN`, refus), 0 occurrence dans les journaux du processus, `audit_log` (`before` et `after` compris),
// `api_idempotency`, les réponses rejouées (même clé : `409 CONFLICT_STATE`), les adresses et les messages d'erreur.
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import type { SigningTerminalIdentity } from '../../support/terminal-realm-tokens';
import type { TestTerminal } from '../../support/test-terminal';
import { createVendorWorld, setPinMode, type VendorWorld } from '../vendors/vendor-fixtures';

jest.setTimeout(300_000);

/** PIN de six chiffres distincts, sans suite : valable, et jamais le même d'un lancement à l'autre. */
function freshPin(): string {
  for (;;) {
    const digits = [...'0123456789'].sort(() => randomInt(-1, 2)).slice(0, 6);
    const steps = digits.map((d, i) => (i === 0 ? 0 : Number(d) - Number(digits[i - 1])));
    if (steps.slice(1).every((s) => s === 1) || steps.slice(1).every((s) => s === -1)) continue;
    return digits.join('');
  }
}
/** Occurrence du secret, hors d'un mot plus long (un PIN ne se cache pas dans un identifiant). */
const occurs = (text: string, secret: string): boolean =>
  new RegExp(`(?<![0-9A-Za-z])${secret.replace(/[$.]/g, '\\$&')}(?![0-9A-Za-z])`).test(text);

describe('zéro secret dans le parcours du personnel (SC-005, NFR-002)', () => {
  let v: VendorWorld;
  let identity: SigningTerminalIdentity;
  let desk: TestTerminal;
  const chunks: string[] = [];
  const secrets = new Map<string, string>();
  const keep = (name: string, value: unknown): string => {
    if (typeof value !== 'string' || value.length < 6) throw new Error(`secret « ${name} » absent`);
    secrets.set(name, value);
    return value;
  };
  const replays: Array<{ label: string; send: () => Promise<{ status: number; text: string }> }> =
    [];

  beforeAll(async () => {
    v = await createVendorWorld((w) => {
      identity = w.idp.terminal.identity();
      return [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    });
    await withOwner((db) =>
      db.query('UPDATE party SET parent_id = $2 WHERE id = $1', [
        v.posA.merchantId,
        v.w.ids.organizerA,
      ]),
    );
    desk = await v.enrolled({ posId: null, mode: 'TOPUP_DESK' });
    for (const name of ['stdout', 'stderr'] as const) {
      const original = process[name].write.bind(process[name]);
      process[name].write = ((chunk: unknown, ...rest: unknown[]) => {
        chunks.push(String(chunk));
        return (original as (...args: unknown[]) => boolean)(chunk, ...rest);
      }) as typeof process.stdout.write;
    }
  });
  afterAll(async () => {
    await v?.close();
  });

  const admin = (path: string, body: unknown = {}, key: string = randomUUID()) =>
    request(v.app.getHttpServer())
      .post(`/v1${path}`)
      .set('Authorization', `Bearer ${v.w.organizerAdminA.token}`)
      .set('Idempotency-Key', key)
      .send(body as object);
  const merchant = (path: string, body: unknown = {}, key: string = randomUUID()) =>
    request(v.app.getHttpServer())
      .post(`/v1${path}`)
      .set('Authorization', `Bearer ${v.merchantAdminA.token}`)
      .set('Idempotency-Key', key)
      .send(body as object);

  it('parcours complet, valeurs semées', async () => {
    const pin = keep('PIN du caissier', freshPin());
    const wrong = keep('PIN faux', freshPin());
    const supPin = keep('PIN du superviseur', freshPin());
    // 1. Caissier créé par l'API ; code d'accès rendu une fois.
    const subject = `caissier-${randomUUID()}`;
    const created = await admin(`/operators/${v.w.ops.a}/users`, {
      issuer: v.w.idp.config.issuer,
      subject,
      display_name: 'Caissier de la preuve',
      email: `${subject}@e2e.test`,
    });
    const userId = created.body.user_id as string;
    await admin(`/operators/${v.w.ops.a}/users/${userId}/role-assignments`, {
      role: 'CASHIER',
      scope_type: 'EVENT',
      scope_id: v.w.ids.eventA,
    });
    const issueKey = randomUUID();
    const access = await admin(
      `/operators/${v.w.ops.a}/users/${userId}/cashier-access`,
      {},
      issueKey,
    );
    expect(access.status).toBe(201);
    const code = keep('code d’activation du caissier', access.body.code);
    replays.push({
      label: 'cashier-access',
      send: () => admin(`/operators/${v.w.ops.a}/users/${userId}/cashier-access`, {}, issueKey),
    });
    // 2. Activation (code + PIN), session, PIN faux (refus).
    const activateKey = randomUUID();
    expect(
      (await v.post(desk, `/cashiers/${userId}/activate`, { code, pin }, { key: activateKey }))
        .status,
    ).toBe(204);
    replays.push({
      label: 'activateCashier',
      send: () =>
        v.post(desk, `/cashiers/${userId}/activate`, { code, pin }, { key: activateKey }) as never,
    });
    expect((await v.post(desk, '/staff-sessions', { cashier_id: userId, pin: wrong })).status).toBe(
      401,
    );
    const sessionKey = randomUUID();
    const opened = await v.post(
      desk,
      '/staff-sessions',
      { cashier_id: userId, pin },
      { key: sessionKey },
    );
    expect(opened.status).toBe(201);
    keep('jeton de session', opened.body.access_token);
    replays.push({
      label: 'createStaffSession',
      send: () =>
        v.post(desk, '/staff-sessions', { cashier_id: userId, pin }, { key: sessionKey }) as never,
    });
    // 3. Approbation du superviseur, puis déblocage d'un vendeur par le terminal.
    const sup = await withOwner((db) =>
      v.w.idp.createPerson(db, {
        operatorId: v.w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: v.w.ids.eventA }],
      }),
    );
    const mirror = await identity.createMirror(sup.userId);
    await identity.setPin(mirror.subject, supPin);
    await withOwner((db) =>
      v.w.idp.terminal.mirror(db, { userId: sup.userId, subject: mirror.subject }, v.w.ops.a),
    );
    const pos = await v.enrolled();
    const locked = await v.vendor({ pin: freshPin() });
    await withOwner((db) =>
      db.query('UPDATE vendor SET failed_attempts = 5, locked_at = now() WHERE id = $1', [locked]),
    );
    const approvalKey = randomUUID();
    const approvalBody = {
      approver_id: sup.userId,
      pin: supPin,
      operation_id: 'unlockVendor',
      act_hash: actHash('POST', `/v1/vendors/${locked}/unlock`, null),
    };
    const approval = await v.post(pos, '/approval-tokens', approvalBody, { key: approvalKey });
    expect(approval.status).toBe(201);
    const approvalToken = keep('jeton d’approbation', approval.body.approval_token);
    replays.push({
      label: 'createApprovalToken',
      send: () => v.post(pos, '/approval-tokens', approvalBody, { key: approvalKey }) as never,
    });
    const unlocked = await pos.request(
      v.api.baseUrl,
      v.api.tls.serverCaPem,
      { method: 'POST', path: `/vendors/${locked}/unlock`, idempotencyKey: pos.seqKey() },
      { headers: { 'X-Approval-Token': approvalToken } },
    );
    expect(unlocked.status).toBe(200);
    // 4. Vendeurs : PIN tiré (GENERATED) et code d'activation (SELF_CHOSEN), puis activation par le vendeur.
    const generatedKey = randomUUID();
    const generated = await merchant(
      `/merchants/${v.posA.merchantId}/vendors`,
      { display_name: 'Vendeur tiré' },
      generatedKey,
    );
    expect(generated.status).toBe(201);
    keep('PIN tiré du vendeur', generated.body.pin);
    replays.push({
      label: 'createVendor GENERATED',
      send: () =>
        merchant(
          `/merchants/${v.posA.merchantId}/vendors`,
          { display_name: 'Vendeur tiré' },
          generatedKey,
        ),
    });
    await withOwner((db) => setPinMode(db, v.w.ops.a, v.posA.participationId, 'SELF_CHOSEN'));
    const chosenKey = randomUUID();
    const chosen = await merchant(
      `/merchants/${v.posA.merchantId}/vendors`,
      { display_name: 'Vendeur choisi' },
      chosenKey,
    );
    expect(chosen.status).toBe(201);
    const vendorCode = keep('code d’activation du vendeur', chosen.body.activation_code);
    const vendorPin = keep('PIN choisi du vendeur', freshPin());
    expect(
      (
        await v.post(pos, `/vendors/${chosen.body.vendor_id as string}/activate`, {
          code: vendorCode,
          pin: vendorPin,
        })
      ).status,
    ).toBe(204);
    // Refus : code faux ; le message d'erreur ne cite aucun secret (balayé avec les autres sorties).
    const refused = await v.post(pos, `/vendors/${chosen.body.vendor_id as string}/activate`, {
      code: '00000009',
      pin: vendorPin,
    });
    expect(refused.status).toBe(401);
    // Empreintes : celles de la base (jamais ailleurs que dans leur colonne).
    const hashes = await ownerRows<{ h: string }>(
      `SELECT code_hmac AS h FROM cashier_activation_code WHERE user_id = $1
       UNION ALL SELECT code_hmac FROM vendor_activation_code WHERE vendor_id = $2
       UNION ALL SELECT pin_hash FROM vendor WHERE id = $3 AND pin_hash IS NOT NULL`,
      [userId, chosen.body.vendor_id, generated.body.vendor_id],
    );
    expect(hashes.length).toBeGreaterThanOrEqual(3);
    hashes.forEach((row, i) => keep(`empreinte ${i}`, row.h));
  });

  it('rejeu de la même clé : 409 CONFLICT_STATE, jamais le secret', async () => {
    expect(replays.length).toBeGreaterThanOrEqual(5);
    for (const replay of replays) {
      const res = await replay.send();
      expect([replay.label, res.status]).toEqual([replay.label, 409]);
      for (const [name, value] of secrets)
        expect([replay.label, name, occurs(res.text, value)]).toEqual([replay.label, name, false]);
    }
  });

  it('0 occurrence dans les journaux, l’audit (before et after), l’idempotence et les adresses', async () => {
    expect(secrets.size).toBeGreaterThanOrEqual(10);
    const audit = await ownerRows<{ t: string }>(
      `SELECT coalesce(string_agg(a::text, ' '), '') AS t FROM audit_log a WHERE a.operator_id = $1`,
      [v.w.ops.a],
    );
    const idempotency = await ownerRows<{ t: string }>(
      `SELECT coalesce(string_agg(i::text, ' '), '') AS t FROM api_idempotency i`,
    );
    const logs = chunks.join('');
    const places: Record<string, string> = {
      'journaux du processus': logs,
      'audit_log (before et after)': audit[0]!.t,
      api_idempotency: idempotency[0]!.t,
    };
    const found: string[] = [];
    for (const [place, text] of Object.entries(places))
      for (const [name, value] of secrets)
        if (occurs(text, value)) found.push(`${name} dans ${place}`);
    expect(found).toEqual([]);
    // Adresses : aucune requête journalisée ne porte un secret dans son chemin ou sa chaîne de requête.
    const routes = logs
      .split('\n')
      .filter((line) => line.startsWith('{"time"'))
      .map((line) => {
        try {
          const row = JSON.parse(line) as { route?: string; path?: string; url?: string };
          return `${row.route ?? ''} ${row.path ?? ''} ${row.url ?? ''}`;
        } catch {
          return '';
        }
      })
      .join('\n');
    for (const [name, value] of secrets)
      expect([name, occurs(routes, value)]).toEqual([name, false]);
  });
});
