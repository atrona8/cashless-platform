// Compte d'envoi des e-mails (mission 14f, WP04 ; FR-015, NFR-002, NFR-004) : lecture, écriture, mot de passe en
// écriture seule (jamais rendu, audité, journalisé, rejoué ni en clair en base), bornes, rôles, cloisonnement.
// La réauthentification récente (`401 REAUTH_REQUIRED`) est exigée par le relais du back-office ET par
// l'API (WP05 ; recent-auth.spec.ts).
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const PASSWORD = 'Sm7p-Secret-Très-Unique-4242';
const PASSWORD_2 = 'Autre-Secret-Très-Unique-9191';
const BODY = {
  from_address: 'envoi@festival.example',
  display_name: 'Festival Alpha',
  smtp_host: 'smtp.festival.example',
  smtp_port: 587,
  smtp_username: 'alpha-user',
};

describe('compte d’envoi des e-mails (getOperatorEmailSettings, setOperatorEmailSettings)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let adminB: TestPerson;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const url = (operator: string) => `/v1/operators/${operator}/email-settings`;
  const get = (operator: string, p: TestPerson) =>
    request(app.getHttpServer()).get(url(operator)).set(bearer(p));
  const put = (operator: string, p: TestPerson, body: unknown, key: string = randomUUID()) =>
    request(app.getHttpServer())
      .put(url(operator))
      .set({ ...bearer(p), 'Idempotency-Key': key })
      .send(body as object);

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      adminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('GET avant tout réglage : 404 EMAIL_SETTINGS_NOT_SET', async () => {
    const res = await get(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).toContain('EMAIL_SETTINGS_NOT_SET');
  });

  it('PUT sans mot de passe d’abord : réglages créés, aucun mot de passe', async () => {
    const res = await put(w.ops.b, adminB, BODY);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ...BODY, password_set: false, password_set_at: null });
    const [row] = await ownerRows<{ password_sealed: string | null }>(
      'SELECT password_sealed FROM operator_email_settings WHERE operator_id = $1',
      [w.ops.b],
    );
    expect(row!.password_sealed).toBeNull();
  });

  it('PUT avec mot de passe puis GET : valeurs, password_set, jamais le mot de passe nulle part', async () => {
    const captured: string[] = [];
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation((...a: unknown[]) => void captured.push(String(a))),
    );
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((c: unknown) => (captured.push(String(c)), true));
    const err = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation((c: unknown) => (captured.push(String(c)), true));
    let res: request.Response;
    try {
      res = await put(w.ops.a, w.operatorAdminA, { ...BODY, password: PASSWORD }, 'key-pwd-1');
    } finally {
      for (const s of [...spies, out, err]) s.mockRestore();
    }
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ...BODY, password_set: true });
    expect(new Date(res.body.password_set_at).getTime()).not.toBeNaN();
    expect(res.text).not.toContain(PASSWORD);
    expect(res.body).not.toHaveProperty('password');
    // Le journal des requêtes existe (route, statut) : la capture voit bien la requête, sans le corps.
    expect(captured.join('\n')).toContain('/email-settings');
    expect(captured.join('\n')).not.toContain(PASSWORD);

    const read = await get(w.ops.a, w.operatorAdminA);
    expect(read.status).toBe(200);
    expect(read.body).toMatchObject({ ...BODY, password_set: true, last_test: null });
    expect(read.text).not.toContain(PASSWORD);
    expect(Object.keys(read.body).some((k) => k.includes('password_sealed'))).toBe(false);

    // Rejeu de la même clé : même réponse, aucun mot de passe.
    const replay = await put(
      w.ops.a,
      w.operatorAdminA,
      { ...BODY, password: PASSWORD },
      'key-pwd-1',
    );
    expect(replay.status).toBe(200);
    expect(replay.text).not.toContain(PASSWORD);

    // Base : colonne scellée ; audit, registre d'idempotence : aucune occurrence du clair.
    const [row] = await ownerRows<{ password_sealed: string }>(
      'SELECT password_sealed FROM operator_email_settings WHERE operator_id = $1',
      [w.ops.a],
    );
    expect(row!.password_sealed.startsWith('enc:v1:')).toBe(true);
    expect(row!.password_sealed).not.toContain(PASSWORD);
    const audits = await ownerRows<{ t: string }>(
      `SELECT a::text AS t FROM audit_log a WHERE operator_id = $1`,
      [w.ops.a],
    );
    const own = audits.filter((r) => r.t.includes('OPERATOR_EMAIL_SETTINGS_UPDATED'));
    expect(own).toHaveLength(1); // le rejeu n'écrit pas deux fois
    expect(own[0]!.t).toContain('changed');
    expect(audits.some((r) => r.t.includes(PASSWORD))).toBe(false);
    const registry = await ownerRows<{ t: string }>(
      `SELECT r::text AS t FROM api_idempotency r WHERE r::text LIKE '%key-pwd-1%'`,
    );
    expect(registry.length).toBeGreaterThan(0);
    expect(registry.some((r) => r.t.includes(PASSWORD))).toBe(false);
  });

  it('PUT sans password : mot de passe et date inchangés ; avec password : nouvelle date', async () => {
    const readRow = async () =>
      (
        await ownerRows<{ password_sealed: string; password_set_at: Date }>(
          'SELECT password_sealed, password_set_at FROM operator_email_settings WHERE operator_id = $1',
          [w.ops.a],
        )
      )[0]!;
    const before = await readRow();
    const res = await put(w.ops.a, w.operatorAdminA, { ...BODY, display_name: 'Festival Alpha 2' });
    expect(res.status).toBe(200);
    expect(res.body.display_name).toBe('Festival Alpha 2');
    expect(res.body.password_set).toBe(true);
    const after = await readRow();
    expect(after.password_sealed).toBe(before.password_sealed);
    expect(after.password_set_at.getTime()).toBe(before.password_set_at.getTime());

    const changed = await put(w.ops.a, w.operatorAdminA, { ...BODY, password: PASSWORD_2 });
    expect(changed.status).toBe(200);
    expect(changed.text).not.toContain(PASSWORD_2);
    const third = await readRow();
    expect(third.password_sealed).not.toBe(before.password_sealed);
    expect(third.password_set_at.getTime()).toBeGreaterThan(before.password_set_at.getTime());
    const audits = await ownerRows<{ t: string }>(`SELECT a::text AS t FROM audit_log a`);
    expect(audits.some((r) => r.t.includes(PASSWORD) || r.t.includes(PASSWORD_2))).toBe(false);
  });

  it('bornes : port 26, nom avec \\n, hôte invalide, champ inconnu, mot de passe vide → 422 avec violations', async () => {
    const cases: Array<[unknown, string]> = [
      [{ ...BODY, smtp_port: 26 }, 'smtp_port'],
      [{ ...BODY, display_name: 'Ligne1\nBcc: x@y.z' }, 'display_name'],
      [{ ...BODY, smtp_host: 'hôte invalide!' }, 'smtp_host'],
      [{ ...BODY, from_address: 'pas-un-email' }, 'from_address'],
      [{ ...BODY, extra: 1 }, 'extra'],
      [{ ...BODY, password: '' }, 'password'],
      [{ ...BODY, password: 'x'.repeat(257) }, 'password'],
    ];
    for (const [body, field] of cases) {
      const res = await put(w.ops.a, w.operatorAdminA, body);
      expect(res.status).toBe(422);
      expect(JSON.stringify(res.body)).toContain('VALIDATION_FAILED');
      expect(res.body.violations.map((v: { field: string }) => v.field)).toContain(field);
    }
  });

  it('rôles : ORGANIZER_ADMIN 403 (lecture et écriture) ; Idempotency-Key requise ; autre prestataire 404', async () => {
    expect((await get(w.ops.a, w.organizerAdminA)).status).toBe(403);
    expect((await put(w.ops.a, w.organizerAdminA, BODY)).status).toBe(403);
    const noKey = await request(app.getHttpServer())
      .put(url(w.ops.a))
      .set(bearer(w.operatorAdminA))
      .send(BODY);
    expect(noKey.status).toBe(400);
    expect((await get(w.ops.a, adminB)).status).toBe(404);
    expect((await put(w.ops.a, adminB, { ...BODY, password: PASSWORD })).status).toBe(404);
    const stillA = await get(w.ops.a, w.operatorAdminA);
    expect(stillA.body.smtp_host).toBe(BODY.smtp_host);
  });

  it('base : CHECK du scellé, du port, du nom, de la cohérence ; RLS isole les prestataires', async () => {
    const insert = (cols: string, vals: string) =>
      withOwner((db) =>
        db.query(
          `INSERT INTO operator_email_settings (operator_id, from_address, display_name, smtp_host, smtp_port,
             smtp_username ${cols}) SELECT id, 'a@b.c', 'N', 'h.example', 587, 'u' ${vals} FROM party
           WHERE kind = 'OPERATOR' AND id NOT IN (SELECT operator_id FROM operator_email_settings) LIMIT 1`,
        ),
      );
    await expect(insert(', password_sealed, password_set_at', `, 'clair', now()`)).rejects.toThrow(
      /check/i,
    );
    await expect(insert(', password_sealed', `, 'enc:v1:k1:AAAA'`)).rejects.toThrow(/check/i);
    await expect(insert(', password_set_at', `, now()`)).rejects.toThrow(/check/i);
    await expect(
      withOwner((db) =>
        db.query(
          `INSERT INTO operator_email_settings (operator_id, from_address, display_name, smtp_host, smtp_port,
             smtp_username) VALUES ($1, 'a@b.c', 'N', 'h', 26, 'u')`,
          [randomUUID()],
        ),
      ),
    ).rejects.toThrow();
    const rls = await ownerRows<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = 'operator_email_settings'`,
    );
    expect(rls[0]).toEqual({ relrowsecurity: true, relforcerowsecurity: true });
    const grants = await ownerRows<{ privilege_type: string }>(
      `SELECT privilege_type FROM information_schema.role_table_grants
        WHERE table_name = 'operator_email_settings' AND grantee = 'cashless_app'`,
    );
    expect(grants.map((g) => g.privilege_type).sort()).toEqual(['INSERT', 'SELECT', 'UPDATE']);
  });
});
