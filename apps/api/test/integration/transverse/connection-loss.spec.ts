// Intégration (charte NODE-1 à NODE-3) : l'API survit à la perte de ses connexions PostgreSQL, échoue vite quand le pool
// est plein, et sert ses propres délais HTTP. La coupure est réelle : le propriétaire termine la connexion, ce que
// font aussi un redémarrage, une bascule ou le délai `idle_in_transaction_session_timeout` du rôle.
//
// Sans les écouteurs de `create-pool.ts`, `error` devient une exception non capturée : elle arrêterait le processus, et
// fait échouer la suite.
import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { APP_CONFIG, type AppConfig } from '../../../src/config/config';
import { TenantTx, type TxClient } from '../../../src/db/tenant-tx';
import { applyHttpTimeouts } from '../../../src/processes/bootstrap';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';

const CONNECT_TIMEOUT_MS = 400;

const pidOf = async (client: TxClient): Promise<number> =>
  (await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0]!.pid;

/** Termine la connexion et attend que la base l'ait fermée. */
async function terminate(pid: number): Promise<void> {
  await withOwner(async (owner) => {
    const { rows } = await owner.query<{ ok: boolean }>(
      'SELECT pg_terminate_backend($1, 5000) AS ok',
      [pid],
    );
    expect(rows[0]!.ok).toBe(true);
  });
}

describe('perte des connexions à PostgreSQL', () => {
  let app: INestApplication;
  let tx: TenantTx;
  let log: jest.SpyInstance;

  const losses = () =>
    log.mock.calls
      .map(([line]) => String(line))
      .filter((line) => line.includes('DB_CONNECTION_LOST'));
  const lossLogged = async () => {
    const deadline = Date.now() + 5_000;
    while (losses().length === 0 && Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 10));
    return losses();
  };

  beforeAll(async () => {
    // Une seule connexion : celle qui est coupée est forcément celle de la requête suivante.
    process.env.DB_POOL_SIZE = '1';
    process.env.DB_CONNECT_TIMEOUT_MS = String(CONNECT_TIMEOUT_MS);
    try {
      app = await createTestApp();
    } finally {
      delete process.env.DB_POOL_SIZE;
      delete process.env.DB_CONNECT_TIMEOUT_MS;
    }
    tx = app.get(TenantTx);
  });

  beforeEach(() => {
    log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => log.mockRestore());
  afterAll(() => app.close());

  it('connexion au repos coupée : une ligne de journal sans secret, puis la requête suivante passe', async () => {
    const before = await tx.withoutTenant(pidOf);
    await terminate(before);
    expect((await lossLogged()).map((line) => JSON.parse(line))).toEqual([
      { level: 'error', event: 'DB_CONNECTION_LOST', pool: 'app', code: '57P01' },
    ]);

    const health = await request(app.getHttpServer()).get('/v1/health');
    expect(health.status).toBe(200);
    expect(await tx.withoutTenant(pidOf)).not.toBe(before);
  });

  it('connexion coupée pendant une transaction : elle échoue, sans être validée, et la suivante passe', async () => {
    let before = 0;
    const lost = tx.withoutTenant(async (client) => {
      before = await pidOf(client);
      await terminate(before);
      // Le temps d'un appel externe : aucune requête en cours quand la coupure arrive.
      await lossLogged();
      return 'jamais rendu';
    });
    await expect(lost).rejects.toThrow();
    expect(losses()).toHaveLength(1);
    expect(await tx.withoutTenant(pidOf)).not.toBe(before);
  });

  it('connexion coupée pendant une requête : la requête est rejetée et la suivante passe', async () => {
    let before = 0;
    const lost = tx.withoutTenant(async (client) => {
      before = await pidOf(client);
      const sleeping = client.query('SELECT pg_sleep(20)');
      sleeping.catch(() => undefined);
      await terminate(before);
      await sleeping;
    });
    await expect(lost).rejects.toMatchObject({ code: '57P01' });
    expect(await tx.withoutTenant(pidOf)).not.toBe(before);
  });

  it('pool plein : échec après le délai réglé, pas d’attente sans fin, puis retour à la normale', async () => {
    let free!: () => void;
    const held = new Promise<void>((resolve) => (free = resolve));
    let taken!: () => void;
    const started = new Promise<void>((resolve) => (taken = resolve));
    const holder = tx.withoutTenant(async () => {
      taken();
      await held;
    });
    await started;

    const start = Date.now();
    const health = await request(app.getHttpServer()).get('/v1/health');
    expect(health.status).toBe(503);
    expect(health.body.code).toBe('SERVICE_UNAVAILABLE');
    expect(Date.now() - start).toBeGreaterThanOrEqual(CONNECT_TIMEOUT_MS - 20);

    free();
    await holder;
    expect((await request(app.getHttpServer()).get('/v1/health')).status).toBe(200);
  });

  it('délais HTTP de la configuration posés sur le serveur', () => {
    const { http } = app.get<AppConfig>(APP_CONFIG);
    applyHttpTimeouts(app, http);
    const server = app.getHttpServer() as Server;
    expect([server.keepAliveTimeout, server.headersTimeout, server.requestTimeout]).toEqual([
      65_000, 20_000, 120_000,
    ]);
  });
});
