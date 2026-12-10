// Webhook de Meta (mission W) de bout en bout : vrai contrôleur, vrai filtre d'erreurs, vraie base sous le rôle
// `cashless_app` (le corps brut est conservé par `record_whatsapp_webhook` seulement). Signature à temps constant, refus AVANT
// toute lecture du corps, rejeu ignoré, taille bornée, GET de vérification, accusés vers le pont de la chaîne du code.
import 'reflect-metadata';
import { Logger, type INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Pool } from 'pg';
import request from 'supertest';
import { APP_CONFIG, loadConfig } from '../../../src/config/config';
import { TenantTx } from '../../../src/db/tenant-tx';
import { ProblemFilter } from '../../../src/errors/problem.filter';
import { computeMetaSignature } from '../../../src/whatsapp/whatsapp-signature';
import { Secret } from '../../../src/psp/secret';
import { WhatsAppDeliveryBus } from '../../../src/whatsapp/whatsapp-delivery-bus';
import { WhatsAppWebhookController } from '../../../src/whatsapp/whatsapp-webhook.controller';
import { WhatsAppWebhookService } from '../../../src/whatsapp/whatsapp-webhook.service';
import { APP_URL, withOwner } from '../../support/db';
import {
  META_TEST_APP_SECRET,
  META_TEST_VERIFY_TOKEN,
  metaEnv,
  startFakeMeta,
} from '../../support/fake-servers/meta-whatsapp';

jest.setTimeout(60_000);

const MESSAGE = 'wamid.ACCUSE-DE-TEST-1';
const statuses = (...items: Array<Record<string, unknown>>): string =>
  JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ id: '1', changes: [{ field: 'messages', value: { statuses: items } }] }],
  });
const signed = (body: string, secret = META_TEST_APP_SECRET): string =>
  `sha256=${computeMetaSignature(Buffer.from(body), Secret.of(secret))}`;

describe('webhook WhatsApp (Meta)', () => {
  let app: INestApplication;
  let pool: Pool;
  let bus: WhatsAppDeliveryBus;
  const acked: string[] = [];
  const receipts = async (): Promise<number> =>
    Number(
      (await withOwner((db) => db.query('SELECT count(*)::int AS n FROM whatsapp_webhook_receipt')))
        .rows[0].n,
    );

  async function build(env: NodeJS.ProcessEnv): Promise<INestApplication> {
    const meta = await startFakeMeta();
    const config = loadConfig(metaEnv(meta, env));
    await meta.close();
    const tx = {
      withoutTenant: async <T>(fn: (c: unknown) => Promise<T>): Promise<T> => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await fn(client);
          await client.query('COMMIT');
          return result;
        } catch (error) {
          await client.query('ROLLBACK').catch(() => undefined);
          throw error;
        } finally {
          client.release();
        }
      },
    };
    const module = await Test.createTestingModule({
      controllers: [WhatsAppWebhookController],
      providers: [
        WhatsAppWebhookService,
        WhatsAppDeliveryBus,
        { provide: APP_CONFIG, useValue: config },
        { provide: TenantTx, useValue: tx },
        { provide: APP_FILTER, useClass: ProblemFilter },
      ],
    }).compile();
    const created = module.createNestApplication({ rawBody: true });
    created.setGlobalPrefix('v1');
    await created.init();
    bus = module.get(WhatsAppDeliveryBus);
    bus.onDelivered((id) => acked.push(id));
    return created;
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: APP_URL, max: 2 });
    app = await build({});
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });
  beforeEach(async () => {
    acked.length = 0;
    await withOwner((db) => db.query('DELETE FROM whatsapp_webhook_receipt'));
  });

  const post = (body: string, headers: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .post('/v1/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set(headers)
      .send(body);

  it('POST signé : delivered et read alimentent la chaîne, sent est sans effet, corps brut conservé', async () => {
    const body = statuses(
      { id: MESSAGE, status: 'sent', timestamp: '1', recipient_id: '221771234567' },
      { id: MESSAGE, status: 'delivered', timestamp: '2', recipient_id: '221771234567' },
      { id: 'wamid.AUTRE', status: 'read', timestamp: '3', recipient_id: '221771234567' },
    );
    const res = await post(body, { 'X-Hub-Signature-256': signed(body) });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true, duplicate: false });
    expect(acked).toEqual([MESSAGE, 'wamid.AUTRE']);
    const stored = await withOwner((db) =>
      db.query('SELECT raw_body FROM whatsapp_webhook_receipt'),
    );
    expect(stored.rows).toHaveLength(1);
    expect(Buffer.from(stored.rows[0].raw_body).toString()).toBe(body);
  });

  it('rejeu du même corps (Meta réessaie 7 jours) : 200 duplicate, rien n’est rejoué ni conservé deux fois', async () => {
    const body = statuses({ id: MESSAGE, status: 'delivered', timestamp: '2' });
    const headers = { 'X-Hub-Signature-256': signed(body) };
    expect((await post(body, headers)).body.duplicate).toBe(false);
    const again = await post(body, headers);
    expect(again.status).toBe(200);
    expect(again.body).toEqual({ received: true, duplicate: true });
    expect(acked).toEqual([MESSAGE]);
    expect(await receipts()).toBe(1);
  });

  it('SENSIBILITÉ : signature absente, mal formée, fausse ou d’un autre secret = 401, rien conservé, rien accusé', async () => {
    const body = statuses({ id: MESSAGE, status: 'delivered', timestamp: '2' });
    const good = signed(body);
    const flipped = `${good.slice(0, -1)}${good.endsWith('0') ? '1' : '0'}`;
    const cases: Array<Record<string, string>> = [
      {},
      { 'X-Hub-Signature-256': '' },
      { 'X-Hub-Signature-256': 'sha256=zz' },
      { 'X-Hub-Signature-256': good.replace('sha256=', 'sha1=') },
      { 'X-Hub-Signature-256': flipped },
      { 'X-Hub-Signature-256': signed(body, 'un-autre-secret') },
      { 'X-Hub-Signature-256': signed(`${body} `) },
    ];
    for (const headers of cases) {
      const res = await post(body, headers);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('WEBHOOK_SIGNATURE_INVALID');
    }
    expect(acked).toEqual([]);
    expect(await receipts()).toBe(0);
  });

  it('rien n’est lu avant la signature : corps non signé = 401 même bien formé ; JSON invalide = 400 sans rien conserver', async () => {
    const delivered = statuses({ id: MESSAGE, status: 'delivered' });
    expect((await post(delivered)).status).toBe(401);
    const junk = 'ceci n’est pas du json';
    // L'analyseur JSON global refuse ce corps avant le contrôleur ; le service le refuserait aussi (400 signé).
    expect((await post(junk, { 'X-Hub-Signature-256': signed(junk) })).status).toBe(400);
    expect(acked).toEqual([]);
    expect(await receipts()).toBe(0);
  });

  it('corps de plus de 64 Kio : 413 avant toute vérification', async () => {
    const big = JSON.stringify({ pad: 'x'.repeat(70_000) });
    const res = await post(big, { 'X-Hub-Signature-256': signed(big) });
    expect(res.status).toBe(413);
    expect(await receipts()).toBe(0);
  });

  it('failed : consigné par le code d’erreur seul (ni numéro, ni identifiant de message, ni texte)', async () => {
    const lines: string[] = [];
    const spy = jest.spyOn(Logger.prototype, 'warn').mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    });
    try {
      const body = statuses({
        id: MESSAGE,
        status: 'failed',
        timestamp: '2',
        recipient_id: '221771234567',
        errors: [{ code: 131026, title: 'TEXTE-DE-META-A-NE-JAMAIS-JOURNALISER' }],
      });
      expect((await post(body, { 'X-Hub-Signature-256': signed(body) })).status).toBe(200);
    } finally {
      spy.mockRestore();
    }
    const text = lines.join('\n');
    expect(text).toContain('131026');
    for (const secret of ['221771234567', MESSAGE, 'TEXTE-DE-META', META_TEST_APP_SECRET])
      expect(text).not.toContain(secret);
    expect(acked).toEqual([]);
  });

  it('forme inattendue après signature : 200, rien d’accusé ; trop de statuts : bornés', async () => {
    const odd = JSON.stringify({ entry: [{ changes: [{ value: { statuses: 'non' } }] }, 7, null] });
    expect((await post(odd, { 'X-Hub-Signature-256': signed(odd) })).status).toBe(200);
    const many = statuses(
      ...Array.from({ length: 300 }, (_, i) => ({ id: `wamid.${i}`, status: 'delivered' })),
    );
    expect((await post(many, { 'X-Hub-Signature-256': signed(many) })).status).toBe(200);
    expect(acked).toHaveLength(200);
  });

  it('GET de vérification : jeton exact = défi renvoyé en texte brut ; jeton faux, mode autre ou défi suspect refusés', async () => {
    const get = (query: Record<string, string | undefined>) =>
      request(app.getHttpServer()).get('/v1/webhooks/whatsapp').query(query);
    const ok = await get({
      'hub.mode': 'subscribe',
      'hub.verify_token': META_TEST_VERIFY_TOKEN,
      'hub.challenge': '1158201444',
    });
    expect(ok.status).toBe(200);
    expect(ok.text).toBe('1158201444');
    expect(ok.headers['content-type']).toMatch(/^text\/plain/);
    for (const query of [
      { 'hub.mode': 'subscribe', 'hub.verify_token': 'faux', 'hub.challenge': '1' },
      { 'hub.mode': 'subscribe', 'hub.challenge': '1' },
      {
        'hub.mode': 'unsubscribe',
        'hub.verify_token': META_TEST_VERIFY_TOKEN,
        'hub.challenge': '1',
      },
    ])
      expect((await get(query)).status).toBe(403);
    const html = await get({
      'hub.mode': 'subscribe',
      'hub.verify_token': META_TEST_VERIFY_TOKEN,
      'hub.challenge': '<script>alert(1)</script>',
    });
    expect(html.status).toBe(400);
  });

  it('non configuré (ni secret de l’app ni jeton de vérification) : 404 neutre sur les deux routes', async () => {
    const bare = await build({ WHATSAPP_APP_SECRET: '', WHATSAPP_VERIFY_TOKEN: '' });
    try {
      const body = statuses({ id: MESSAGE, status: 'delivered' });
      const res = await request(bare.getHttpServer())
        .post('/v1/webhooks/whatsapp')
        .set('Content-Type', 'application/json')
        .set('X-Hub-Signature-256', signed(body))
        .send(body);
      expect(res.status).toBe(404);
      const get = await request(bare.getHttpServer())
        .get('/v1/webhooks/whatsapp')
        .query({ 'hub.mode': 'subscribe', 'hub.verify_token': '', 'hub.challenge': '1' });
      expect(get.status).toBe(404);
    } finally {
      await bare.close();
    }
  });
});

describe('registre des statuts : droits de la base', () => {
  it('cashless_app ne lit ni n’écrit la table, seule la fonction est accordée ; rétention 30 jours purgée', async () => {
    const pool = new Pool({ connectionString: APP_URL, max: 1 });
    try {
      await expect(pool.query('SELECT * FROM whatsapp_webhook_receipt')).rejects.toThrow(
        /permission denied/,
      );
      await expect(
        pool.query(
          `INSERT INTO whatsapp_webhook_receipt (body_sha256, raw_body) VALUES ('\\x00'::bytea, '\\x00'::bytea)`,
        ),
      ).rejects.toThrow(/permission denied/);
      await withOwner((db) => db.query('DELETE FROM whatsapp_webhook_receipt'));
      await pool.query('SELECT record_whatsapp_webhook($1)', [Buffer.from('{"vieux":1}')]);
      await withOwner((db) =>
        db.query(`UPDATE whatsapp_webhook_receipt SET received_at = now() - interval '31 days'`),
      );
      await pool.query('SELECT record_whatsapp_webhook($1)', [Buffer.from('{"neuf":1}')]);
      const left = await withOwner((db) =>
        db.query('SELECT count(*)::int AS n FROM whatsapp_webhook_receipt'),
      );
      expect(left.rows[0].n).toBe(1);
      await expect(
        pool.query('SELECT record_whatsapp_webhook($1)', [Buffer.alloc(0)]),
      ).rejects.toThrow();
    } finally {
      await pool.end();
    }
  });
});
