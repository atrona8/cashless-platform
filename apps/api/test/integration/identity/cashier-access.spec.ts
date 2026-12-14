// `POST /operators/{operator_id}/users/{user_id}/cashier-access` (`resendCashierAccess`, mission 14m WP09 ; ORG-12,
// FR-016, NFR-006, ADR-339) : code de 8 chiffres, empreinte HMAC seule, 72 h, annulation du code précédent, route
// `transient`, code retrouvé dans AUCUN journal, ligne d'audit, ligne d'idempotence ni réponse rejouée.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  CASHIER_CODE_DIGITS,
  cashierCodeHash,
  cashierCodeKey,
  generateCashierCode,
  TEST_CASHIER_CODE_HMAC_KEY,
} from '../../../src/identity/cashier-access/cashier-code';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

describe('clé et code du caissier (unitaire)', () => {
  const good = Buffer.alloc(32, 7).toString('hex');

  it('le code a 8 chiffres, zéros de tête compris, et l’empreinte est un HMAC à clé de 64 caractères', () => {
    for (let i = 0; i < 200; i += 1) expect(generateCashierCode()).toMatch(/^[0-9]{8}$/);
    const u1 = '11111111-1111-4111-8111-111111111111';
    const u2 = '22222222-2222-4222-8222-222222222222';
    const a = cashierCodeHash(u1, '00000042', TEST_CASHIER_CODE_HMAC_KEY);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(cashierCodeHash(u1, '00000042', TEST_CASHIER_CODE_HMAC_KEY));
    expect(a).not.toBe(cashierCodeHash(u2, '00000042', TEST_CASHIER_CODE_HMAC_KEY));
    expect(a).not.toBe(cashierCodeHash(u1, '00000043', TEST_CASHIER_CODE_HMAC_KEY));
    expect(a).not.toBe(cashierCodeHash(u1, '00000042', Buffer.alloc(32, 1)));
    expect(() => cashierCodeHash(u1, '1234567', TEST_CASHIER_CODE_HMAC_KEY)).toThrow();
    expect(() => cashierCodeHash(u1, '00000042', Buffer.alloc(16))).toThrow();
    expect(CASHIER_CODE_DIGITS).toBe(8);
  });

  it('en production, le démarrage est refusé sans clé, avec une clé courte, de test ou réutilisée', () => {
    expect(() => cashierCodeKey({}, true)).toThrow(/CASHIER_CODE_HMAC_KEY manquant/);
    expect(() => cashierCodeKey({ CASHIER_CODE_HMAC_KEY: 'ab'.repeat(8) }, true)).toThrow(
      /32 octets/,
    );
    expect(() =>
      cashierCodeKey({ CASHIER_CODE_HMAC_KEY: TEST_CASHIER_CODE_HMAC_KEY.toString('hex') }, true),
    ).toThrow(/test refusé/);
    expect(() =>
      cashierCodeKey({ CASHIER_CODE_HMAC_KEY: good, ENROLLMENT_CODE_HMAC_KEY: good }, true),
    ).toThrow(/doit différer/);
    // Mission E (WP07) : la clé des codes des vendeurs doit aussi différer de celle des caissiers.
    expect(() =>
      cashierCodeKey({ CASHIER_CODE_HMAC_KEY: good, VENDOR_CODE_HMAC_KEY: good }, true),
    ).toThrow(/doit différer de VENDOR_CODE_HMAC_KEY/);
    expect(cashierCodeKey({ CASHIER_CODE_HMAC_KEY: good }, true).length).toBe(32);
  });

  it('hors production, la clé de test sert par défaut', () => {
    expect(cashierCodeKey({}, false).equals(TEST_CASHIER_CODE_HMAC_KEY)).toBe(true);
    expect(() => cashierCodeKey({ CASHIER_CODE_HMAC_KEY: 'ab'.repeat(8) }, false)).toThrow();
  });
});

describe('POST /operators/{operator_id}/users/{user_id}/cashier-access', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let outsider: TestPerson;
  let otherOrganizerAdmin: TestPerson;
  let otherOrganizerCashier: TestPerson;
  const nowS = () => Math.floor(Date.now() / 1000);

  const issue = (
    token: string,
    userId: string,
    key: string = randomUUID(),
    operatorId: string = w.ops.a,
  ) =>
    request(app.getHttpServer())
      .post(`/v1/operators/${operatorId}/users/${userId}/cashier-access`)
      .set({ Authorization: `Bearer ${token}`, 'Idempotency-Key': key });
  const asOrganizer = (userId: string, key?: string) => issue(w.organizerAdminA.token, userId, key);
  const codes = (userId: string) =>
    ownerRows<{
      code_hmac: string;
      expires_at: Date;
      used_at: Date | null;
      cancelled_at: Date | null;
      attempts: number;
      created_by: string;
    }>(
      `SELECT code_hmac, expires_at, used_at, cancelled_at, attempts, created_by
         FROM cashier_activation_code WHERE user_id = $1 ORDER BY created_at`,
      [userId],
    );

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const organizer = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [organizer, w.ops.a],
      );
      otherOrganizerAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
      });
      otherOrganizerCashier = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'ORGANIZER', scopeId: organizer }],
      });
      outsider = await w.idp.createPerson(db, { operatorId: w.ops.a, roles: [] });
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('émet un code de 8 chiffres (201, schéma du contrat) ; la base ne garde que l’empreinte, 72 h', async () => {
    const res = await asOrganizer(w.cashierA.userId);
    expect(res.status).toBe(201);
    expect(contractViolations('CashierAccessCode', res.body)).toEqual([]);
    expect(res.body.user_id).toBe(w.cashierA.userId);
    expect(res.body.code).toMatch(/^[0-9]{8}$/);
    const rows = await codes(w.cashierA.userId);
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.code_hmac).toBe(
      cashierCodeHash(w.cashierA.userId, res.body.code, TEST_CASHIER_CODE_HMAC_KEY),
    );
    expect(row.code_hmac).not.toContain(res.body.code);
    expect(row.created_by).toBe(w.organizerAdminA.userId);
    expect(row.attempts).toBe(0);
    expect(row.used_at).toBeNull();
    expect(row.cancelled_at).toBeNull();
    const hours = (row.expires_at.getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(71.9);
    expect(hours).toBeLessThan(72.01);
    expect(new Date(res.body.expires_at as string).getTime()).toBe(row.expires_at.getTime());
  });

  it('un nouveau code annule le précédent : un seul code ouvert, les deux empreintes distinctes', async () => {
    const first = await asOrganizer(w.cashierA.userId);
    const second = await asOrganizer(w.cashierA.userId);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.code).not.toBe(first.body.code);
    const rows = await codes(w.cashierA.userId);
    const open = rows.filter((r) => r.used_at === null && r.cancelled_at === null);
    expect(open).toHaveLength(1);
    expect(open[0]!.code_hmac).toBe(
      cashierCodeHash(w.cashierA.userId, second.body.code, TEST_CASHIER_CODE_HMAC_KEY),
    );
    const cancelled = rows.find(
      (r) =>
        r.code_hmac ===
        cashierCodeHash(w.cashierA.userId, first.body.code, TEST_CASHIER_CODE_HMAC_KEY),
    );
    expect(cancelled?.cancelled_at).not.toBeNull();
  });

  it('NFR-006 : le code ne se retrouve dans aucun journal, aucune ligne d’audit ni d’idempotence ; rejeu : 409 sans code', async () => {
    const chunks: string[] = [];
    const restores: Array<() => void> = [];
    for (const name of ['stdout', 'stderr'] as const) {
      const original = process[name].write.bind(process[name]);
      process[name].write = ((chunk: unknown, ...rest: unknown[]) => {
        chunks.push(String(chunk));
        return (original as (...args: unknown[]) => boolean)(chunk, ...rest);
      }) as typeof process.stdout.write;
      restores.push(() => {
        process[name].write = original;
      });
    }
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      const original = console[level];
      console[level] = (...args: unknown[]) => {
        chunks.push(args.map(String).join(' '));
      };
      restores.push(() => {
        console[level] = original;
      });
    }
    const key = randomUUID();
    let first: request.Response;
    let replay: request.Response;
    try {
      first = await asOrganizer(w.cashierA.userId, key);
      replay = await asOrganizer(w.cashierA.userId, key);
    } finally {
      restores.forEach((restore) => restore());
    }
    expect(first.status).toBe(201);
    const code = first.body.code as string;
    const hmac = cashierCodeHash(w.cashierA.userId, code, TEST_CASHIER_CODE_HMAC_KEY);

    expect(replay.status).toBe(409);
    expect(replay.body.code).toBe('CONFLICT_STATE');
    expect(replay.text).not.toContain(code);
    expect(replay.headers['idempotency-replayed']).toBeDefined();

    expect(chunks.join('\n')).not.toContain(code);
    expect(chunks.join('\n')).not.toContain(hmac);

    // Registre d'idempotence : la ligne de la clé n'a ni le code ni l'empreinte (corps, en-têtes, empreinte de requête).
    const idem = await ownerRows<{ row: string }>(
      `SELECT (response_body::text || coalesce(response_headers::text, '')) AS row
         FROM api_idempotency WHERE idempotency_key = $1`,
      [key],
    );
    expect(idem).toHaveLength(1);
    expect(idem[0]!.row).not.toContain(code);
    expect(idem[0]!.row).not.toContain(hmac);
    expect(idem[0]!.row).not.toContain(`"user_id"`);

    // Audit : action journalisée, sans code ni empreinte (colonnes de contenu).
    const audit = await ownerRows<{ content: string; object_id: string; actor_id: string }>(
      `SELECT coalesce(before::text, '') || coalesce(after::text, '') || coalesce(object_id, '') || coalesce(origin, '')
              AS content, object_id, actor_id
         FROM audit_log WHERE action = 'CASHIER_ACCESS_CODE_ISSUED' AND operator_id = $1
          AND object_id = $2 ORDER BY id DESC LIMIT 1`,
      [w.ops.a, w.cashierA.userId],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]!.actor_id).toBe(w.organizerAdminA.userId);
    expect(audit[0]!.content).not.toContain(code);
    expect(audit[0]!.content).not.toContain(hmac);
    // Aucune ligne d'audit du prestataire ne porte ce code ni cette empreinte, nulle part.
    const anywhere = await ownerRows<{ n: string }>(
      `SELECT count(*)::text AS n FROM audit_log
        WHERE operator_id = $1 AND (coalesce(before::text, '') || coalesce(after::text, '')) LIKE ANY ($2)`,
      [w.ops.a, [`%${code}%`, `%${hmac}%`]],
    );
    expect(Number(anywhere[0]!.n)).toBe(0);
    // Le rejeu n'a émis aucun second code.
    const open = (await codes(w.cashierA.userId)).filter((r) => r.cancelled_at === null);
    expect(open).toHaveLength(1);
    expect(open[0]!.code_hmac).toBe(hmac);
  });

  it('refus de rôle : 403 pour OPERATOR_ADMIN, SUPERVISOR, CASHIER et PLATFORM_ADMIN ; 401 sans jeton', async () => {
    for (const person of [w.operatorAdminA, w.supervisorA, w.cashierA, w.platformAdmin]) {
      expect((await issue(person.token, w.cashierA.userId)).status).toBe(403);
    }
    const none = await request(app.getHttpServer())
      .post(`/v1/operators/${w.ops.a}/users/${w.cashierA.userId}/cashier-access`)
      .set('Idempotency-Key', randomUUID());
    expect(none.status).toBe(401);
  });

  it('sans réauthentification récente : 401 REAUTH_REQUIRED avant tout effet (aucune clé consommée, aucun code)', async () => {
    const before = (await codes(w.cashierA.userId)).length;
    const key = randomUUID();
    for (const authTime of [nowS() - 301, undefined]) {
      const token = await w.idp.accessToken(w.organizerAdminA.subject, { auth_time: authTime });
      const res = await issue(token, w.cashierA.userId, key);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
    }
    expect((await codes(w.cashierA.userId)).length).toBe(before);
    const reserved = await ownerRows('SELECT 1 FROM api_idempotency WHERE idempotency_key = $1', [
      key,
    ]);
    expect(reserved).toHaveLength(0);
  });

  it('404 neutre : non-caissier, caissier d’un autre organisateur, autre prestataire, inconnu ; rien n’est émis', async () => {
    const targets: Array<[string, string, string?]> = [
      ['superviseur', w.supervisorA.userId],
      ['personne sans rôle', outsider.userId],
      ['caissier d’un autre organisateur du même prestataire', otherOrganizerCashier.userId],
      ['caissier d’un autre prestataire', w.cashierB.userId],
      ['personne inconnue', randomUUID()],
    ];
    for (const [label, userId] of targets) {
      const res = await asOrganizer(userId);
      expect([label, res.status]).toEqual([label, 404]);
    }
    // Un administrateur d'un autre organisateur n'atteint pas le caissier de l'organisateur A.
    expect((await issue(otherOrganizerAdmin.token, w.cashierA.userId)).status).toBe(404);
    // Chemin d'un autre prestataire : 404 (ce n'est pas le sien).
    expect(
      (await issue(w.organizerAdminA.token, w.cashierB.userId, undefined, w.ops.b)).status,
    ).toBe(404);
    expect(await codes(w.supervisorA.userId)).toHaveLength(0);
    expect(await codes(outsider.userId)).toHaveLength(0);
    expect(await codes(otherOrganizerCashier.userId)).toHaveLength(0);
    expect(await codes(w.cashierB.userId)).toHaveLength(0);
  });

  it('l’administrateur de l’autre organisateur émet pour SON caissier (le périmètre vaut dans les deux sens)', async () => {
    const res = await issue(otherOrganizerAdmin.token, otherOrganizerCashier.userId);
    expect(res.status).toBe(201);
    expect(await codes(otherOrganizerCashier.userId)).toHaveLength(1);
  });

  it('compte désactivé : 409 CONFLICT_STATE, aucun code', async () => {
    const disabled = await withOwner(async (db) =>
      w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.eventA }],
        status: 'DISABLED',
      }),
    );
    const res = await asOrganizer(disabled.userId);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CONFLICT_STATE');
    expect(await codes(disabled.userId)).toHaveLength(0);
  });

  it('identifiant mal formé ou clé d’idempotence absente : 400', async () => {
    expect((await asOrganizer('pas-un-uuid')).status).toBe(400);
    const res = await request(app.getHttpServer())
      .post(`/v1/operators/${w.ops.a}/users/${w.cashierA.userId}/cashier-access`)
      .set('Authorization', `Bearer ${w.organizerAdminA.token}`);
    expect(res.status).toBe(400);
  });
});
