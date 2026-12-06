/** @jest-environment node */
// Aides du parcours des écritures : garde du recul d'auth_time (jamais en production, base locale seulement),
// clé de ligne identique à celle du magasin, 95e centile, et recul réel sur la base de test locale (sautée sans
// BO_SESSION_TEST_DATABASE_URL).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import type { Page } from '@playwright/test';
import {
  backdateSession,
  localOwnerUrl,
  percentile95,
  sessionHash,
} from '../../../e2e/demo/ecritures-support';
import { hashId } from '@/server/session/crypto';

const LOCAL = 'postgres://postgres@127.0.0.1:5433/cashless_bo_test_l';

describe('garde du recul d’auth_time', () => {
  it('refuse en production', () => {
    expect(() =>
      localOwnerUrl({ BO_ENV: 'production', BO_SESSION_DATABASE_OWNER_URL: LOCAL }),
    ).toThrow(/production/);
  });
  it('refuse une base non locale', () => {
    expect(() =>
      localOwnerUrl({
        BO_ENV: 'development',
        BO_SESSION_DATABASE_OWNER_URL: 'postgres://u@db.example.org:5432/cashless_bo',
      }),
    ).toThrow(/pas locale/);
  });
  it('refuse une base inattendue (grand livre)', () => {
    expect(() =>
      localOwnerUrl({
        BO_ENV: 'development',
        BO_SESSION_DATABASE_OWNER_URL: 'postgres://postgres@127.0.0.1:5433/cashless_dev',
      }),
    ).toThrow(/base attendue/);
  });
  it('accepte la base de la CI (cashless_bo_test) et refuse un nom voisin', () => {
    const ci = 'postgres://postgres:postgres@localhost:5432/cashless_bo_test';
    expect(localOwnerUrl({ BO_ENV: 'test', BO_SESSION_DATABASE_OWNER_URL: ci })).toBe(ci);
    expect(() =>
      localOwnerUrl({
        BO_ENV: 'test',
        BO_SESSION_DATABASE_OWNER_URL: 'postgres://postgres@localhost:5432/cashless_bo_test_x_dev',
      }),
    ).toThrow(/base attendue/);
    expect(() =>
      localOwnerUrl({
        BO_ENV: 'test',
        BO_SESSION_DATABASE_OWNER_URL: 'postgres://postgres@localhost:5432/autre_cashless_bo',
      }),
    ).toThrow(/base attendue/);
  });
  it('refuse sans URL propriétaire', () => {
    expect(() => localOwnerUrl({ BO_ENV: 'development' })).toThrow(/absente/);
  });
  it('accepte une base locale de test', () => {
    expect(localOwnerUrl({ BO_ENV: 'test', BO_SESSION_DATABASE_OWNER_URL: LOCAL })).toBe(LOCAL);
  });
});

describe('utilitaires', () => {
  it('même clé de ligne que le magasin', () => {
    expect(sessionHash('abc-DEF_123').equals(hashId('abc-DEF_123'))).toBe(true);
  });
  it('95e centile', () => {
    expect(percentile95([])).toBeUndefined();
    expect(percentile95(Array.from({ length: 20 }, (_, i) => (i + 1) * 100))).toBe(1900);
    expect(percentile95([5000])).toBe(5000);
  });
});

const OWNER = process.env.BO_SESSION_TEST_DATABASE_URL;
(OWNER ? describe : describe.skip)('recul sur la base locale de test', () => {
  const dir = join(__dirname, '../../../db/migrations');
  let owner: Pool;
  const saved = { ...process.env };
  beforeAll(async () => {
    owner = new Pool({ connectionString: OWNER, max: 2 });
    await owner.query(readFileSync(join(dir, '001_sessions.sql'), 'utf8'));
    process.env.BO_ENV = 'test';
    process.env.BO_SESSION_DATABASE_OWNER_URL = OWNER;
  });
  afterAll(async () => {
    process.env = saved;
    await owner.query('DELETE FROM staff_session');
    await owner.end();
  });
  const page = (value: string) =>
    ({
      context: () => ({ cookies: async () => [{ name: '__Host-bo_sid', value }] }),
    }) as unknown as Page;
  const read = async (id: string, col: string) =>
    Number(
      (
        await owner.query(
          `SELECT extract(epoch from ${col})::float8 AS v FROM staff_session WHERE id_hash = $1`,
          [hashId(id)],
        )
      ).rows[0].v,
    );

  it('recule auth_time de la seule session du cookie, de 6 minutes', async () => {
    await owner.query('DELETE FROM staff_session');
    for (const id of ['sid-un', 'sid-deux']) {
      await owner.query(
        `INSERT INTO staff_session (id_hash, subject, created_at, last_seen_at, auth_time, tokens, key_id)
         VALUES ($1, 's', now(), now(), now(), '\\x00', 'k1')`,
        [hashId(id)],
      );
    }
    const before = [await read('sid-un', 'auth_time'), await read('sid-deux', 'auth_time')];
    await backdateSession(page('sid-un'), 'auth_time', 6);
    expect(before[0]! - (await read('sid-un', 'auth_time'))).toBeCloseTo(360, 0);
    expect(await read('sid-deux', 'auth_time')).toBeCloseTo(before[1]!, 3);
    await backdateSession(page('sid-un'), 'created_at', 721);
    expect(
      (await read('sid-un', 'last_seen_at')) - (await read('sid-un', 'created_at')),
    ).toBeGreaterThan(12 * 3600);
  });

  it('échoue si la session est inconnue', async () => {
    await expect(backdateSession(page('inconnue'), 'auth_time', 6)).rejects.toThrow();
  });
});
