// Compte SMS du prestataire, si la plateforme l'autorise (mission AL, WP13 ; ADR-434, modifie ADR-336 ; contrat A7 à A9).
// TEST DE LIMITE de l'ADR-434 (avec tests_al_sms_policy.sql) : fermé par défaut, aucun autre rôle n'écrit, réglage fermé
// = aucune écriture, secret jamais rendu. Les concurrences passent par deux requêtes réelles de l'API : une troisième
// connexion tient la ligne du compte, pour que la première requête soit « au milieu » quand la seconde arrive.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { Client } from 'pg';
import request from 'supertest';
import { FakeSmsSender } from '../../../../src/operator-settings/sms/fake-sms-sender';
import { SMS_SENDER } from '../../../../src/operator-settings/sms/sms-sender.port';
import { createTestApp } from '../../../support/app';
import { contractViolations } from '../../../support/contract-schema';
import { connect, OWNER_URL, withOwner } from '../../../support/db';
import type { TestPerson } from '../../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../../support/media-fixtures';

jest.setTimeout(300_000);

const SECRET = 'Cle-SMS-Du-Prestataire-9191';
const PLATFORM_SECRET = 'Cle-SMS-De-La-Plateforme-2727';
const PHONE = '+221771234577';
const BODY = { provider: 'FAKE_A', sender_id: 'TERANGA' };
const nowS = () => Math.floor(Date.now() / 1000);

type Choice = 'PLATFORM_ONLY' | 'OPERATOR_CHOICE';

describe('compte SMS du prestataire sous l’autorisation de la plateforme (ADR-434)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fake: FakeSmsSender;
  const platform = () => w.platformAdmin;
  const admin = () => w.operatorAdminA;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const http = () => request(app.getHttpServer());
  const url = (operator: string, tail = '') => `/v1/operators/${operator}/sms-account${tail}`;
  const writing = (p: TestPerson, key: string = randomUUID()) => ({
    ...bearer(p),
    'Idempotency-Key': key,
  });
  const get = (p: TestPerson = admin(), operator = w.ops.a) =>
    http().get(url(operator)).set(bearer(p));
  const put = (body: unknown, p: TestPerson = admin(), operator = w.ops.a, key?: string) =>
    http()
      .put(url(operator))
      .set(writing(p, key))
      .send(body as object);
  const state = (active: boolean, p: TestPerson = admin(), operator = w.ops.a) =>
    http().put(url(operator, '/state')).set(writing(p)).send({ active });
  const sendTest = (p: TestPerson = admin(), operator = w.ops.a) =>
    http().post(url(operator, '/test')).set(writing(p));
  const readPolicy = (p: TestPerson = platform()) =>
    http().get('/v1/platform/sms-policy').set(bearer(p));
  const setPolicy = (choice: Choice, p: TestPerson = platform()) =>
    http().put('/v1/platform/sms-policy').set(writing(p)).send({ sms_operator_choice: choice });
  const account = async (operator = w.ops.a) =>
    (
      await ownerRows<{
        sender_id: string;
        secret_sealed: string | null;
        active: boolean;
        config_version: number;
      }>(
        `SELECT sender_id, secret_sealed, active, config_version FROM operator_sms_account
          WHERE operator_id = $1`,
        [operator],
      )
    )[0];

  beforeAll(async () => {
    w = await createMediaWorld();
    fake = new FakeSmsSender();
    await withOwner(async (db) => {
      await db.query(`UPDATE app_user SET phone = $2 WHERE id = ANY($1)`, [
        [platform().userId, admin().userId],
        PHONE,
      ]);
    });
    app = await createTestApp({
      identity: w.idp,
      overrides: [{ provide: SMS_SENDER, useValue: fake }],
    });
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(async () => {
    fake.failWith = null;
    await withOwner(async (db) => {
      await db.query(`UPDATE platform_sms_policy SET sms_operator_choice = 'PLATFORM_ONLY'`);
      await db.query('DELETE FROM operator_sms_account');
    });
  });

  const open = async () => expect((await setPolicy('OPERATOR_CHOICE')).status).toBe(200);
  /** Compte du prestataire réglé, essayé et activé par son administrateur. */
  const activeOwnAccount = async () => {
    await open();
    expect((await put({ ...BODY, secret: SECRET })).status).toBe(200);
    expect((await sendTest()).body.ok).toBe(true);
    expect((await state(true)).body).toMatchObject({ active: true, sms_mode: 'OWN' });
  };

  describe('réglage de la plateforme (A7)', () => {
    it('PLATFORM_ONLY par défaut, y compris quand la ligne manque ; PUT la recrée', async () => {
      const res = await readPolicy();
      expect([res.status, res.body]).toEqual([200, { sms_operator_choice: 'PLATFORM_ONLY' }]);
      await withOwner((db) => db.query('DELETE FROM platform_sms_policy'));
      expect((await readPolicy()).body).toEqual({ sms_operator_choice: 'PLATFORM_ONLY' });
      expect((await get()).status).toBe(403);
      expect((await put({ ...BODY, secret: SECRET })).status).toBe(403);
      await open();
      expect((await readPolicy()).body).toEqual({ sms_operator_choice: 'OPERATOR_CHOICE' });
      expect((await get()).status).toBe(200);
    });

    it('PLATFORM_ADMIN reconnecté seulement, en lecture comme en écriture', async () => {
      for (const p of [admin(), w.organizerAdminA]) {
        expect((await readPolicy(p)).status).toBe(403);
        expect((await setPolicy('OPERATOR_CHOICE', p)).status).toBe(403);
      }
      const token = await w.idp.accessToken(platform().subject, { auth_time: nowS() - 3600 });
      const stale = { ...platform(), token };
      for (const res of [await readPolicy(stale), await setPolicy('OPERATOR_CHOICE', stale)]) {
        expect([res.status, res.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
      }
      expect((await readPolicy()).body).toEqual({ sms_operator_choice: 'PLATFORM_ONLY' });
    });

    it('corps hors contrat : 422, rien ne change ; changement journalisé', async () => {
      for (const body of [{}, { sms_operator_choice: 'AUTRE' }, { sms_operator_choice: 1, x: 1 }]) {
        const res = await http().put('/v1/platform/sms-policy').set(writing(platform())).send(body);
        expect(res.status).toBe(422);
      }
      await open();
      const audit = await ownerRows<{ after: { sms_operator_choice: string } }>(
        `SELECT after FROM audit_log WHERE action = 'PLATFORM_SMS_POLICY_CHANGED'
          ORDER BY id DESC LIMIT 1`,
      );
      expect(audit[0]?.after.sms_operator_choice).toBe('OPERATOR_CHOICE');
    });

    it('per_operator_sms_account suit le réglage', async () => {
      const read = () => http().get('/v1/platform/identity-settings').set(bearer(platform()));
      expect((await read()).body.per_operator_sms_account).toBe(false);
      await open();
      expect((await read()).body.per_operator_sms_account).toBe(true);
    });
  });

  describe('réglage fermé', () => {
    it('OPERATOR_ADMIN : 403 sur les quatre opérations, rien d’écrit, aucun SMS', async () => {
      await put({ ...BODY, secret: PLATFORM_SECRET }, platform());
      const before = await account();
      const sent = fake.sent.length;
      for (const res of [
        await get(),
        await put({ ...BODY, secret: SECRET }),
        await state(true),
        await sendTest(),
      ]) {
        expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
        expect(res.text).not.toContain('TERANGA');
      }
      expect(await account()).toEqual(before);
      expect(fake.sent).toHaveLength(sent);
    });
  });

  describe('réglage ouvert', () => {
    it('autre prestataire dans le chemin : 404, comme un prestataire inconnu', async () => {
      await open();
      await put({ ...BODY, secret: PLATFORM_SECRET }, platform(), w.ops.b);
      const before = await account(w.ops.b);
      for (const operator of [w.ops.b, randomUUID()])
        for (const res of [
          await get(admin(), operator),
          await put({ ...BODY, secret: SECRET }, admin(), operator),
          await state(true, admin(), operator),
          await sendTest(admin(), operator),
        ]) {
          expect(res.status).toBe(404);
          expect(res.text).not.toContain('TERANGA');
        }
      expect(await account(w.ops.b)).toEqual(before);
    });

    it('les autres rôles du prestataire restent refusés', async () => {
      await open();
      expect((await get(w.organizerAdminA)).status).toBe(403);
      expect((await put(BODY, w.organizerAdminA)).status).toBe(403);
    });

    it('écritures : reconnexion exigée, sans aucun effet sinon', async () => {
      await open();
      const token = await w.idp.accessToken(admin().subject, { auth_time: nowS() - 3600 });
      const stale = { ...admin(), token };
      for (const res of [
        await put({ ...BODY, secret: SECRET }, stale),
        await state(true, stale),
        await sendTest(stale),
      ])
        expect([res.status, res.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
      expect(await account()).toBeUndefined();
      expect((await get(stale)).status).toBe(200);
    });

    it('secret absent des réponses, journaux, audit, idempotence ; scellé en base', async () => {
      await open();
      const captured: string[] = [];
      const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
        jest
          .spyOn(console, m)
          .mockImplementation((...a: unknown[]) => void captured.push(String(a))),
      );
      const streams = [process.stdout, process.stderr].map((stream) =>
        jest
          .spyOn(stream, 'write')
          .mockImplementation((c: unknown) => (captured.push(String(c)), true)),
      );
      const responses: request.Response[] = [];
      const key = randomUUID();
      try {
        responses.push(await put({ ...BODY, secret: SECRET }, admin(), w.ops.a, key));
        responses.push(await put({ ...BODY, secret: SECRET }, admin(), w.ops.a, key));
        responses.push(await put({ ...BODY, sender_id: 'x y', secret: SECRET }));
        responses.push(await put({ ...BODY, secret: SECRET, url: 'x' }));
        responses.push(await sendTest());
        fake.failWith = 'AUTH_FAILED';
        responses.push(await sendTest());
        responses.push(await get());
      } finally {
        for (const spy of [...spies, ...streams]) spy.mockRestore();
      }
      expect(responses.map((r) => r.status)).toEqual([200, 200, 422, 422, 200, 200, 200]);
      for (const res of responses)
        expect(res.text + JSON.stringify(res.headers)).not.toContain(SECRET);
      expect(captured.join('\n')).not.toContain(SECRET);
      expect((await account())?.secret_sealed).toMatch(/^enc:v1:/);
      expect((await account())?.secret_sealed).not.toContain(SECRET);
      const audits = await ownerRows<{ t: string; operator_id: string }>(
        `SELECT a::text AS t, a.operator_id FROM audit_log a
          WHERE object_type = 'operator_sms_account' AND actor_id = $1`,
        [admin().userId],
      );
      expect(audits.length).toBeGreaterThanOrEqual(3);
      for (const a of audits) {
        expect(a.operator_id).toBe(w.ops.a);
        expect(a.t).not.toContain(SECRET);
      }
      const keys = await ownerRows<{ t: string }>(`SELECT i::text AS t FROM api_idempotency i`);
      expect(keys.some((k) => k.t.includes(SECRET))).toBe(false);
    });

    it('activation après un essai réussi seulement ; tout changement annule l’essai ; sms_mode suit', async () => {
      await open();
      const created = await put({ ...BODY, secret: SECRET });
      expect(created.body).toMatchObject({ sms_mode: 'PLATFORM', active: false });
      expect(contractViolations('OperatorSmsAccount', created.body)).toEqual([]);
      expect((await state(true)).body.code).toBe('SMS_ACCOUNT_NOT_TESTED');
      fake.failWith = 'TIMEOUT';
      expect((await sendTest()).body.ok).toBe(false);
      fake.failWith = null;
      expect((await state(true)).body.code).toBe('SMS_ACCOUNT_NOT_TESTED');
      await sendTest();
      expect((await state(true)).body.sms_mode).toBe('OWN');
      for (const change of [{ sender_id: 'AUTRE' }, { provider: 'FAKE_B' }, { secret: 'neuf-1' }]) {
        const res = await put({ ...BODY, ...change });
        expect(res.body).toMatchObject({ active: false, sms_mode: 'PLATFORM' });
        expect((await state(true)).body.code).toBe('SMS_ACCOUNT_NOT_TESTED');
        await sendTest();
        expect((await state(true)).status).toBe(200);
      }
      expect((await state(false)).body.sms_mode).toBe('PLATFORM');
    });

    it('un secret saisi par la plateforme n’est pas réemployé sous un autre fournisseur ou expéditeur', async () => {
      await put({ ...BODY, secret: PLATFORM_SECRET }, platform());
      await open();
      const before = await account();
      for (const change of [{ sender_id: 'AUTRE' }, { provider: 'FAKE_B' }]) {
        const res = await put({ ...BODY, ...change });
        expect(res.status).toBe(422);
        expect(res.body.violations[0]).toMatchObject({ field: 'secret' });
      }
      expect(await account()).toEqual(before);
      expect((await put(BODY)).status).toBe(200);
      expect((await put({ ...BODY, sender_id: 'AUTRE', secret: SECRET })).status).toBe(200);
      expect((await put({ ...BODY, sender_id: 'ENCORE' })).status).toBe(200);
    });
  });

  describe('retrait par la plateforme', () => {
    it('comptes désactivés, contenu gardé, 403 ; rouvert : le compte revient inactif', async () => {
      await activeOwnAccount();
      await put({ ...BODY, secret: PLATFORM_SECRET }, platform(), w.ops.b);
      await sendTest(platform(), w.ops.b);
      await state(true, platform(), w.ops.b);
      const [a, b] = [await account(), await account(w.ops.b)];
      expect((await setPolicy('PLATFORM_ONLY')).status).toBe(200);
      expect(await account()).toEqual({ ...a, active: false });
      expect(await account(w.ops.b)).toEqual({ ...b, active: false });
      expect((await get()).status).toBe(403);
      const audit = await ownerRows<{ after: { deactivated_operator_ids: string[] } }>(
        `SELECT after FROM audit_log WHERE action = 'PLATFORM_SMS_POLICY_CHANGED'
          ORDER BY id DESC LIMIT 1`,
      );
      expect(audit[0]?.after.deactivated_operator_ids).toEqual([w.ops.a, w.ops.b].sort());
      const onClosed = await state(true, platform());
      expect([onClosed.status, onClosed.body.code]).toEqual([409, 'CONFLICT_STATE']);
      const sent = fake.sent.length;
      expect((await sendTest(platform())).status).toBe(409);
      expect(fake.sent).toHaveLength(sent);
      await open();
      expect((await get()).body).toMatchObject({ active: false, secret_set: true });
    });

    it('journal du prestataire : seul un secret saisi par lui y marque « compte à lui »', async () => {
      // Le bandeau « compte retiré » du back-office repose sur cette lecture (décision du porteur du 28/12/2026).
      const ownSecrets = async (p: TestPerson, operator: string): Promise<number> => {
        const res = await http()
          .get('/v1/audit-events')
          .query({
            action: 'OPERATOR_SMS_ACCOUNT_UPDATED',
            object_type: 'operator_sms_account',
            object_id: operator,
            limit: 100,
          })
          .set(bearer(p));
        expect(res.status).toBe(200);
        return (res.body.data as { after: { changed: { secret?: string } } }[]).filter(
          (e) => e.after.changed.secret === 'changed',
        ).length;
      };
      await open();
      // La suite partage son journal : on compte ce que ce test ajoute.
      const before = await ownSecrets(admin(), w.ops.a);
      expect((await put({ ...BODY, secret: PLATFORM_SECRET }, platform())).status).toBe(200);
      expect(await ownSecrets(admin(), w.ops.a)).toBe(before);
      expect((await put({ ...BODY, secret: SECRET })).status).toBe(200);
      expect((await setPolicy('PLATFORM_ONLY')).status).toBe(200);
      expect((await get()).body.code).toBe('FORBIDDEN');
      expect(await ownSecrets(admin(), w.ops.a)).toBe(before + 1);
    });
  });

  describe('réglage fermé pendant une écriture (deux requêtes réelles)', () => {
    /** Vrai quand `n` sessions de la base attendent un verrou (bornée : 4 s). */
    async function waiting(db: Client, n: number): Promise<boolean> {
      for (let i = 0; i < 80; i += 1) {
        const { rows } = await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        if (rows[0]!.n >= n) return true;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return false;
    }

    /** Une troisième connexion tient la ligne du compte de A ; `first` puis `second` s'y empilent. */
    async function interleave(
      first: () => PromiseLike<request.Response>,
      second: () => PromiseLike<request.Response>,
    ): Promise<[request.Response, request.Response]> {
      const holder = await connect(OWNER_URL);
      // Hors transaction : dans celle du détenteur, pg_stat_activity resterait figée à sa première lecture.
      const monitor = await connect(OWNER_URL);
      try {
        await holder.query('BEGIN');
        await holder.query('SELECT 1 FROM operator_sms_account WHERE operator_id = $1 FOR UPDATE', [
          w.ops.a,
        ]);
        const one = first().then((r) => r);
        expect(await waiting(monitor, 1)).toBe(true);
        const two = second().then((r) => r);
        expect(await waiting(monitor, 2)).toBe(true);
        await holder.query('ROLLBACK');
        return [await one, await two];
      } finally {
        await holder.end();
        await monitor.end();
      }
    }

    const tested = async () => {
      await open();
      await put({ ...BODY, secret: SECRET });
      await sendTest();
    };

    const operations: Array<[string, () => PromiseLike<request.Response>]> = [
      ['enregistrement', () => put({ ...BODY, sender_id: 'PENDANT', secret: 'neuf-2' })],
      ['essai', () => sendTest()],
      ['activation', () => state(true)],
    ];

    it.each(operations)(
      '%s commencé avant le retrait : il aboutit, puis tout est désactivé',
      async (_n, op) => {
        await tested();
        const [done, withdrawn] = await interleave(op, () => setPolicy('PLATFORM_ONLY'));
        expect([done.status, withdrawn.status]).toEqual([200, 200]);
        expect((await account())?.active).toBe(false);
      },
    );

    it.each(operations)('%s arrivé après le retrait : 403, rien d’écrit', async (_n, op) => {
      await tested();
      const before = await account();
      const sent = fake.sent.length;
      const [withdrawn, refused] = await interleave(() => setPolicy('PLATFORM_ONLY'), op);
      expect([withdrawn.status, refused.status]).toEqual([200, 403]);
      expect(await account()).toEqual(before);
      expect(fake.sent).toHaveLength(sent);
    });

    it('activation par la plateforme commencée avant le retrait : désactivée aussi', async () => {
      await tested();
      const [done, withdrawn] = await interleave(
        () => state(true, platform()),
        () => setPolicy('PLATFORM_ONLY'),
      );
      expect([done.status, withdrawn.status]).toEqual([200, 200]);
      expect((await account())?.active).toBe(false);
    });
  });
});
