// Magasin PostgreSQL : sauté sans BO_SESSION_TEST_DATABASE_URL (URL du propriétaire d'une base jetable).
// Le test crée le rôle cashless_bo_app (mot de passe de test), applique db/migrations et db/grants.sql,
// puis travaille avec le rôle de l'application, jamais avec le propriétaire.
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { hashId } from '@/server/session/crypto';
import { createPgSessionStore } from '@/server/session/pg-store';

const OWNER_URL = process.env.BO_SESSION_TEST_DATABASE_URL;
const APP_PASSWORD = 'cashless_bo_app_test';
const HOUR = 3_600_000;
const DB_DIR = join(__dirname, '../../../db');

const suite = OWNER_URL ? describe : describe.skip;
if (!OWNER_URL) {
  console.warn('pg-store.test.ts sauté : BO_SESSION_TEST_DATABASE_URL absente');
}

const data = {
  subject: 'sub-pg',
  accessToken: 'AT-SECRET-PG',
  accessTokenExpiresAt: 123,
  refreshToken: 'RT-SECRET-PG',
  idToken: 'IDT-SECRET-PG',
  authTime: 1_700_000_000_000,
};
const k1 = { id: 'k1', key: randomBytes(32) };
const k2 = { id: 'k2', key: randomBytes(32) };

suite('magasin de sessions PostgreSQL', () => {
  let owner: Pool;
  let app: Pool;
  let t: number;
  const mk = (keys = [k1], idleMinutes = 30, pool?: Pool) =>
    createPgSessionStore({ pool: pool ?? app, keys, idleMinutes, now: () => t });

  beforeAll(async () => {
    owner = new Pool({ connectionString: OWNER_URL, max: 2 });
    await owner.query(
      `DO $$ BEGIN
         IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cashless_bo_app') THEN
           CREATE ROLE cashless_bo_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
         END IF;
       END $$`,
    );
    await owner.query(`ALTER ROLE cashless_bo_app PASSWORD '${APP_PASSWORD}'`);
    for (const f of readdirSync(join(DB_DIR, 'migrations')).sort()) {
      await owner.query(readFileSync(join(DB_DIR, 'migrations', f), 'utf8'));
    }
    await owner.query('CREATE TABLE IF NOT EXISTS other_table (x int)');
    await owner.query(readFileSync(join(DB_DIR, 'grants.sql'), 'utf8'));
    const url = new URL(OWNER_URL as string);
    url.username = 'cashless_bo_app';
    url.password = APP_PASSWORD;
    app = new Pool({ connectionString: url.href, max: 4 });
  });

  afterAll(async () => {
    await owner?.query('DROP TABLE IF EXISTS other_table');
    await app?.end();
    await owner?.end();
  });

  beforeEach(async () => {
    t = Date.now();
    await owner.query('DELETE FROM staff_session');
  });

  it('crée, relit par un second magasin sur le même pool (redémarrage simulé, NFR-006)', async () => {
    const created = await mk().create(data);
    const reread = await mk().get(created.id);
    expect(reread).toEqual({ ...data, id: created.id, createdAt: t, lastSeenAt: t });
  });

  it('jetons et identifiant absents en clair en base', async () => {
    const s = await mk().create(data);
    const { rows } = await owner.query('SELECT * FROM staff_session');
    expect(rows).toHaveLength(1);
    const raw = JSON.stringify(rows[0]) + (rows[0].tokens as Buffer).toString('latin1');
    for (const secret of ['AT-SECRET-PG', 'RT-SECRET-PG', 'IDT-SECRET-PG', s.id]) {
      expect(raw).not.toContain(secret);
    }
    expect((rows[0].id_hash as Buffer).equals(hashId(s.id))).toBe(true);
    expect(rows[0].key_id).toBe('k1');
  });

  it('durée absolue : fermée 12 h + 1 s après la connexion malgré une activité continue', async () => {
    const store = mk();
    const s = await store.create(data);
    for (let i = 0; i < 24; i++) {
      t += 29 * 60_000;
      expect(await store.get(s.id)).toBeDefined();
    }
    t += 12 * HOUR - 24 * 29 * 60_000 + 1_000;
    expect(await store.get(s.id)).toBeUndefined();
    const { rowCount } = await owner.query('SELECT 1 FROM staff_session');
    expect(rowCount).toBe(0);
  });

  it('inactivité : fermée et supprimée dans le même appel', async () => {
    const store = mk();
    const s = await store.create(data);
    t += 30 * 60_000 - 1;
    expect(await store.get(s.id)).toBeDefined();
    t += 30 * 60_000;
    expect(await store.get(s.id)).toBeUndefined();
    expect((await owner.query('SELECT 1 FROM staff_session')).rowCount).toBe(0);
  });

  it('un blob recollé sur une autre ligne est refusé et la ligne supprimée', async () => {
    const store = mk();
    const a = await store.create(data);
    const b = await store.create({ ...data, subject: 'sub-b' });
    await app.query(
      `UPDATE staff_session SET tokens = (SELECT tokens FROM staff_session WHERE id_hash = $1)
       WHERE id_hash = $2`,
      [hashId(a.id), hashId(b.id)],
    );
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await store.get(b.id)).toBeUndefined();
    warn.mockRestore();
    const left = await owner.query('SELECT 1 FROM staff_session WHERE id_hash = $1', [
      hashId(b.id),
    ]);
    expect(left.rowCount).toBe(0);
    expect(await store.get(a.id)).toBeDefined();
  });

  it('rotation : k1 chiffre, k2 ajoutée en tête, ancienne session relisible, nouvelle sous k2', async () => {
    const old = await mk([k1]).create(data);
    const rotated = mk([k2, k1]);
    expect((await rotated.get(old.id))?.accessToken).toBe('AT-SECRET-PG');
    const fresh = await rotated.create({ ...data, subject: 'neuf' });
    const keys = await owner.query('SELECT key_id FROM staff_session ORDER BY created_at, subject');
    expect(keys.rows.map((r) => r.key_id).sort()).toEqual(['k1', 'k2']);
    expect(await mk([k1]).get(fresh.id)).toBeUndefined(); // k2 inconnue de k1 seul : refus propre
  });

  it("update : remplace jetons et authTime, jamais createdAt ni l'identifiant ni le sujet", async () => {
    const store = mk();
    const s = await store.create(data);
    t += 1_000;
    await store.update(s.id, {
      accessToken: 'AT-2',
      authTime: 777,
      createdAt: 5,
      subject: 'autre',
    } as never);
    const got = await store.get(s.id);
    expect(got).toMatchObject({
      accessToken: 'AT-2',
      refreshToken: 'RT-SECRET-PG',
      authTime: 777,
      createdAt: s.createdAt,
      subject: 'sub-pg',
    });
    await store.update('inconnue', { accessToken: 'x' });
  });

  it('delete et purge bornée des lignes mortes à la création', async () => {
    const store = mk();
    const s = await store.create(data);
    await store.delete(s.id);
    expect(await store.get(s.id)).toBeUndefined();
    await store.create(data);
    t += 13 * HOUR;
    await store.create(data);
    expect((await owner.query('SELECT 1 FROM staff_session')).rowCount).toBe(1);
  });

  it("le rôle de l'application ne peut ni créer, ni supprimer, ni lire hors de ses tables", async () => {
    await expect(app.query('CREATE TABLE intrus (x int)')).rejects.toThrow(/permission denied/);
    await expect(app.query('DROP TABLE staff_session')).rejects.toThrow(/must be owner/);
    await expect(app.query('SELECT * FROM other_table')).rejects.toThrow(/permission denied/);
    await expect(app.query('SELECT * FROM bo_schema_migrations')).rejects.toThrow(
      /permission denied|does not exist/,
    );
    await expect(app.query('CREATE DATABASE intrus_db')).rejects.toThrow(/permission denied/);
  });
});

describe('migrations des sessions', () => {
  it('aucune migration ne nomme de rôle ni de droit', () => {
    for (const f of readdirSync(join(DB_DIR, 'migrations'))) {
      const sql = readFileSync(join(DB_DIR, 'migrations', f), 'utf8');
      expect(sql).not.toMatch(/\b(CREATE|ALTER)\s+ROLE\b|\bGRANT\b|\bREVOKE\b|cashless_bo_app/i);
    }
  });
});
