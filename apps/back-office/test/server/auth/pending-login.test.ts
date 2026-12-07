// Plafond de 20 connexions en cours par adresse (R-05, lève OP-N232/ADR-312 point 2) : refus sans éviction.
// Un cas contre la base si BO_SESSION_TEST_DATABASE_URL est posée (sauté sinon), comme WP01.
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import {
  PENDING_GLOBAL_MAX,
  PENDING_PER_IP,
  PENDING_TTL_MS,
  createMemoryPendingLoginStore,
  createPgPendingLoginStore,
  type PendingLogin,
  type PendingLoginStore,
} from '@/server/auth/pending-login';

const mk = (n: number, over: Partial<PendingLogin> = {}): PendingLogin => ({
  state: `s${n}`,
  nonce: 'n',
  codeVerifier: 'v',
  returnTo: '/fr',
  locale: 'fr',
  purpose: 'login',
  createdAt: 0,
  ...over,
});

describe('connexions en cours : plafond (mémoire)', () => {
  let t: number;
  let store: PendingLoginStore;
  let rows: NonNullable<typeof globalThis.__boPendingLogins>;
  beforeEach(() => {
    t = 5_000_000;
    rows = new Map();
    store = createMemoryPendingLoginStore(rows, () => t);
  });

  it('constantes : 20 par adresse, 10 min, 10 000 au total', () => {
    expect(PENDING_PER_IP).toBe(20);
    expect(PENDING_TTL_MS).toBe(600_000);
    expect(PENDING_GLOBAL_MAX).toBe(10_000);
  });

  it('la 21e est refusée, les 20 premières restent intactes, une autre adresse passe', async () => {
    for (let i = 0; i < 20; i++) expect(await store.put(mk(i), '1.1.1.1')).toBe('ok');
    expect(await store.put(mk(20), '1.1.1.1')).toBe('limit');
    expect(await store.put(mk(21), '2.2.2.2')).toBe('ok');
    for (let i = 0; i < 20; i++) expect((await store.take(`s${i}`))?.state).toBe(`s${i}`);
    expect(await store.take('s20')).toBeUndefined();
  });

  it('plafond global de sécurité : au-delà, refus', async () => {
    for (let i = 0; i < PENDING_GLOBAL_MAX; i++) {
      await store.put(mk(i), `10.${(i >> 8) & 255}.${i & 255}.${(i >> 16) & 255}`);
    }
    expect(await store.put(mk(99_999), '9.9.9.9')).toBe('limit');
  });

  it('usage unique : la seconde lecture ne rend rien', async () => {
    await store.put(mk(1, { purpose: 'reauth', sessionId: 'sid' }), '1.1.1.1');
    expect(await store.take('s1')).toMatchObject({ purpose: 'reauth', sessionId: 'sid' });
    expect(await store.take('s1')).toBeUndefined();
  });

  it('10 min : lecture refusée au-delà, et les lignes mortes ne comptent plus', async () => {
    for (let i = 0; i < 20; i++) await store.put(mk(i), '1.1.1.1');
    t += PENDING_TTL_MS + 1;
    expect(await store.take('s0')).toBeUndefined();
    expect(await store.put(mk(50), '1.1.1.1')).toBe('ok');
  });

  it('exactement 10 min : encore valable', async () => {
    await store.put(mk(1), '1.1.1.1');
    t += PENDING_TTL_MS;
    expect(await store.take('s1')).toBeDefined();
  });
});

const OWNER_URL = process.env.BO_SESSION_TEST_DATABASE_URL;
const APP_PASSWORD = 'cashless_bo_app_test';
const DB_DIR = join(__dirname, '../../../db');
const suite = OWNER_URL ? describe : describe.skip;
if (!OWNER_URL) console.warn('pending-login (base) sauté : BO_SESSION_TEST_DATABASE_URL absente');

suite('connexions en cours : plafond (PostgreSQL)', () => {
  let owner: Pool;
  let app: Pool;
  const k1 = { id: 'k1', key: randomBytes(32) };
  const k2 = { id: 'k2', key: randomBytes(32) };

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
    await owner.query(readFileSync(join(DB_DIR, 'grants.sql'), 'utf8'));
    const url = new URL(OWNER_URL as string);
    url.username = 'cashless_bo_app';
    url.password = APP_PASSWORD;
    app = new Pool({ connectionString: url.href, max: 10 });
  });
  afterAll(async () => {
    await app?.end();
    await owner?.end();
  });
  beforeEach(async () => {
    await owner.query('DELETE FROM pending_login');
  });

  it("21 put simultanés d'une adresse : exactement 20 acceptés, sans éviction", async () => {
    const store = createPgPendingLoginStore({ pool: app, keys: [k1] });
    const results = await Promise.all(
      Array.from({ length: 21 }, (_, i) => store.put(mk(i), '1.1.1.1')),
    );
    expect(results.filter((r) => r === 'ok')).toHaveLength(20);
    expect(results.filter((r) => r === 'limit')).toHaveLength(1);
    expect(await store.put(mk(100), '2.2.2.2')).toBe('ok');
    const n = await owner.query(
      "SELECT count(*)::int AS n FROM pending_login WHERE client_ip = '1.1.1.1'",
    );
    expect(n.rows[0].n).toBe(20);
  });

  it('charge chiffrée en base, usage unique, ligne de plus de 10 min refusée, rotation de clé', async () => {
    const s1 = createPgPendingLoginStore({ pool: app, keys: [k1] });
    await s1.put(
      mk(1, { codeVerifier: 'VERIF-SECRET', purpose: 'reauth', sessionId: 'sid-9' }),
      'unknown',
    );
    const raw = await owner.query('SELECT payload, purpose, session_hash FROM pending_login');
    expect((raw.rows[0].payload as Buffer).toString('utf8')).not.toContain('VERIF-SECRET');
    expect(raw.rows[0].purpose).toBe('reauth');
    expect(raw.rows[0].session_hash).not.toBeNull();
    // La clé 1 n'est plus la première : elle déchiffre encore.
    const s2 = createPgPendingLoginStore({ pool: app, keys: [k2, k1] });
    expect(await s2.take('s1')).toMatchObject({
      codeVerifier: 'VERIF-SECRET',
      sessionId: 'sid-9',
      purpose: 'reauth',
    });
    expect(await s2.take('s1')).toBeUndefined();
    await s1.put(mk(2), '1.1.1.1');
    await owner.query("UPDATE pending_login SET created_at = now() - interval '601 seconds'");
    expect(await s1.take('s2')).toBeUndefined();
    // Sans la bonne clé : illisible, jamais d'exception.
    await s1.put(mk(3), '1.1.1.1');
    expect(await createPgPendingLoginStore({ pool: app, keys: [k2] }).take('s3')).toBeUndefined();
  });
});
