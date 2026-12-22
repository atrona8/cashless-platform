// Lecture d'une photo de reçu (mission RS, WP07 ; FR-109, NFR-003, C-004, ADR-352) :
// `getOtherPaymentReceipt` réservée à ORGANIZER_ADMIN et OPERATOR_ADMIN de l'événement, chaque
// lecture auditée avant d'être rendue, aucun octet de photo hors du chiffré.
import 'reflect-metadata';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { format } from 'node:util';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { parse } from 'yaml';
import { AppModule } from '../../../src/app.module';
import { AuditService } from '../../../src/audit/audit.service';
import { loadConfig } from '../../../src/config/config';
import { ReceiptVault } from '../../../src/receipts/receipt-vault';
import { ReceiptsService } from '../../../src/receipts/receipts.service';
import { PHOTO_ACCESS, PHOTO_ERASER } from '../../../src/security/port-tokens';
import { PhotoStoreError, type PhotoAccess } from '../../../src/receipts/photo-store';
import { createTestApp } from '../../support/app';
import { connect, OWNER_URL, resetDatabase } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import {
  createReceiptWorld,
  expire,
  openTransactions,
  photoRow,
  receiptViews,
  type Purchase,
  type ReceiptWorld,
} from './receipt-fixtures';
import { tinyPng } from './receipt-png';

const SENTINEL = 'PHOTO-SENTINELLE-7f3a9c';
const PHOTO = tinyPng(SENTINEL);
const BASE64 = PHOTO.toString('base64');

jest.setTimeout(60_000);

describe('photo d’un reçu « Autre »', () => {
  let world: ReceiptWorld;
  let app: INestApplication;
  let receipts: ReceiptsService;
  let withPhoto: Purchase;
  let store: PhotoAccess;
  const dir = mkdtempSync(join(tmpdir(), 'receipt-read-'));
  const savedDir = process.env.PHOTO_STORE_DIR;
  const objectPath = async (id: string) => join(dir, (await photoRow(id)).object_key);
  const logs: string[] = [];
  const answers: string[] = [];

  const read = async (person: TestPerson | null, id: string) => {
    const call = request(app.getHttpServer())
      .get(`/v1/other-payments/${id}/receipt`)
      .buffer(true)
      .parse((res, done) => {
        const parts: Buffer[] = [];
        res.on('data', (part: Buffer) => parts.push(part));
        res.on('end', () => done(null, Buffer.concat(parts)));
      });
    if (person) call.set('Authorization', `Bearer ${person.token}`);
    const res = await call;
    const bytes = res.body as Buffer;
    if (res.status !== 200) answers.push(bytes.toString('utf8'), JSON.stringify(res.headers));
    return { status: res.status, headers: res.headers, bytes };
  };
  const code = (bytes: Buffer) => (JSON.parse(bytes.toString('utf8')) as { code: string }).code;

  beforeAll(async () => {
    process.env.PHOTO_STORE_DIR = dir;
    resetDatabase();
    // Capture de tout ce qui sort du processus : journaux de Nest, console, flux standard.
    for (const stream of [process.stdout, process.stderr]) {
      const write = stream.write.bind(stream);
      jest.spyOn(stream, 'write').mockImplementation((chunk: unknown, ...rest: unknown[]) => {
        logs.push(String(chunk));
        return (write as (...args: unknown[]) => boolean)(chunk, ...rest);
      });
    }
    for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const)
      jest.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        logs.push(format(...args));
      });
    world = await createReceiptWorld();
    app = await createTestApp({ identity: world.w.idp });
    // Les applications de test se taisent : journaux rétablis pour pouvoir les fouiller.
    app.useLogger(new ConsoleLogger());
    receipts = app.get(ReceiptsService, { strict: false });
    store = app.get<PhotoAccess>(PHOTO_ACCESS, { strict: false });
    withPhoto = await world.purchase({ receipts, base64: BASE64 });
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
    rmSync(dir, { recursive: true, force: true });
    if (savedDir === undefined) delete process.env.PHOTO_STORE_DIR;
    else process.env.PHOTO_STORE_DIR = savedDir;
  });

  it('le processus public réel ne reçoit pas le droit de supprimer', () => {
    expect(() => app.get(PHOTO_ERASER, { strict: false })).toThrow();
    expect(Object.keys(store).sort()).toEqual(['get', 'isFake', 'put']);
  });

  it.each([
    ['ORGANIZER_ADMIN', () => world.w.organizerAdminA],
    ['OPERATOR_ADMIN', () => world.w.operatorAdminA],
  ])('%s lit la photo ; une ligne d’audit par lecture', async (role, person) => {
    const before = (await receiptViews(withPhoto.otherPaymentId)).length;
    for (let i = 0; i < 2; i += 1) {
      const res = await read(person(), withPhoto.otherPaymentId);
      expect(res.status).toBe(200);
      expect(res.bytes.equals(PHOTO)).toBe(true);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-disposition']).toBe('inline');
      expect(res.headers['x-request-id']).toBeDefined();
      expect(res.headers.etag).toBeUndefined();
    }
    const views = await receiptViews(withPhoto.otherPaymentId);
    expect(views.slice(before)).toEqual(
      [0, 1].map(() => ({
        actor_id: person().userId,
        actor_role: role,
        object_type: 'other_payment',
        after: { kid: 'test' },
      })),
    );
  });

  it.each([
    ['CASHIER', () => world.cashier, 403],
    ['SUPERVISOR', () => world.supervisor, 403],
    ['ORGANIZER_ADMIN d’un autre événement', () => world.otherOrganizerAdmin, 403],
    ['OPERATOR_ADMIN d’un autre prestataire', () => world.otherOperatorAdmin, 404],
    ['PLATFORM_ADMIN', () => world.w.platformAdmin, 403],
    ['PERSONALIZER', () => world.w.personalizerA, 403],
    ['sans jeton', () => null, 401],
  ])('refusé : %s, sans photo ni ligne d’audit', async (_label, person, status) => {
    const before = (await receiptViews(withPhoto.otherPaymentId)).length;
    const res = await read(person(), withPhoto.otherPaymentId);
    expect(res.status).toBe(status);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(await receiptViews(withPhoto.otherPaymentId)).toHaveLength(before);
  });

  it('un rôle refusé n’apprend pas si la photo existe', async () => {
    const without = await world.purchase();
    for (const id of [withPhoto.otherPaymentId, without.otherPaymentId])
      expect((await read(world.cashier, id)).status).toBe(403);
    expect((await read(world.otherOrganizerAdmin, without.otherPaymentId)).status).toBe(403);
  });

  it('achat sans photo, inconnu ou identifiant mal formé : 404', async () => {
    const without = await world.purchase();
    for (const id of [without.otherPaymentId, 'a0000000-0000-4000-8000-00000000dead', 'x']) {
      const res = await read(world.w.operatorAdminA, id);
      expect(res.status).toBe(404);
      expect(code(res.bytes)).toBe('NOT_FOUND');
    }
    expect(await receiptViews(without.otherPaymentId)).toHaveLength(0);
  });

  it('les seuls rôles du contrat lisent (x-roles de getOtherPaymentReceipt)', () => {
    const contract = parse(
      readFileSync(join(__dirname, '../../../../../packages/contracts/openapi.yaml'), 'utf8'),
    ) as { paths: Record<string, Record<string, { operationId?: string; 'x-roles'?: string[] }>> };
    const operations = Object.entries(contract.paths).flatMap(([path, item]) =>
      Object.values(item)
        .filter((op) => /receipt/i.test(op?.operationId ?? '') && path.includes('/other-payments/'))
        .map((op) => ({ id: op.operationId, roles: [...(op['x-roles'] ?? [])].sort() })),
    );
    expect(operations).toEqual([
      { id: 'getOtherPaymentReceipt', roles: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'] },
    ]);
  });

  it('audit impossible : rien n’est rendu', async () => {
    const audit = app.get(AuditService, { strict: false });
    const spy = jest.spyOn(audit, 'record').mockRejectedValueOnce(new Error('audit en panne'));
    const res = await read(world.w.operatorAdminA, withPhoto.otherPaymentId);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.bytes.includes(Buffer.from(SENTINEL))).toBe(false);
  });

  it('photo ouverte seulement après la ligne d’audit', async () => {
    const audit = app.get(AuditService, { strict: false });
    const vault = app.get(ReceiptVault, { strict: false });
    const record = jest.spyOn(audit, 'record');
    const open = jest.spyOn(vault, 'openReceipt');
    expect((await read(world.w.operatorAdminA, withPhoto.otherPaymentId)).status).toBe(200);
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0]!);
    record.mockRestore();
    open.mockRestore();
  });

  it('clé retirée de l’anneau : 500 sans aucun octet', async () => {
    const lost = new ReceiptVault({
      receiptKeyring: new Map([['autre', Buffer.alloc(32, 9)]]),
      receiptActiveKid: 'autre',
    });
    const other = await createTestApp({
      identity: world.w.idp,
      overrides: [{ provide: ReceiptVault, useValue: lost }],
    });
    try {
      const res = await request(other.getHttpServer())
        .get(`/v1/other-payments/${withPhoto.otherPaymentId}/receipt`)
        .set('Authorization', `Bearer ${world.w.operatorAdminA.token}`);
      expect(res.status).toBe(500);
      expect(res.body.code).toBe('INTERNAL_ERROR');
      answers.push(res.text);
    } finally {
      await other.close();
    }
  });

  it('photo échue : 410 dès l’échéance, objet encore présent ; effacée : 410', async () => {
    const due = await world.purchase({ receipts, base64: BASE64 });
    await expire(due.otherPaymentId, '1 second');
    const get = jest.spyOn(store, 'get');
    const expired = await read(world.w.operatorAdminA, due.otherPaymentId);
    expect(expired.status).toBe(410);
    expect(expired.headers['content-type']).toContain('application/problem+json');
    expect((await readFile(await objectPath(due.otherPaymentId))).length).toBeGreaterThan(0);
    // Effacée par la maintenance : réservation, suppression, confirmation.
    await ownerRows('SELECT claim_receipt_deletions(100)');
    await ownerRows('SELECT confirm_receipt_deletion($1)', [
      (await photoRow(due.otherPaymentId)).object_key,
    ]);
    expect((await read(world.w.organizerAdminA, due.otherPaymentId)).status).toBe(410);
    expect((await read(world.cashier, due.otherPaymentId)).status).toBe(403);
    expect(get).not.toHaveBeenCalled();
    expect(await receiptViews(due.otherPaymentId)).toHaveLength(0);
    get.mockRestore();
  });

  it('l’objet est lu hors de toute transaction, après la ligne d’audit validée', async () => {
    const seen: Array<{ open: number; views: number }> = [];
    const real = store.get.bind(store);
    const before = (await receiptViews(withPhoto.otherPaymentId)).length;
    const spy = jest.spyOn(store, 'get').mockImplementation(async (key) => {
      seen.push({
        open: await openTransactions('cashless_app'),
        views: (await receiptViews(withPhoto.otherPaymentId)).length - before,
      });
      return real(key);
    });
    expect((await read(world.w.operatorAdminA, withPhoto.otherPaymentId)).status).toBe(200);
    spy.mockRestore();
    expect(seen).toEqual([{ open: 0, views: 1 }]);
  });

  /** Lecture refusée parce que l'objet n'est pas celui que la base attend : 500, aucun octet. */
  const expectStorageFailure = async (
    id: string,
    reason: string,
    [status, problem]: [number, string] = [500, 'INTERNAL_ERROR'],
  ) => {
    const open = jest.spyOn(app.get(ReceiptVault, { strict: false }), 'openReceipt');
    const res = await read(world.w.operatorAdminA, id);
    expect(res.status).toBe(status);
    expect(code(res.bytes)).toBe(problem);
    expect(res.bytes.includes(Buffer.from(SENTINEL))).toBe(false);
    expect(logs.join('')).toContain(reason);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  };

  it('objet altéré : refusé avant l’ouverture', async () => {
    const altered = await world.purchase({ receipts, base64: BASE64 });
    const path = await objectPath(altered.otherPaymentId);
    const bytes = await readFile(path);
    bytes[20]! ^= 1;
    await writeFile(path, bytes);
    await expectStorageFailure(altered.otherPaymentId, 'RECEIPT_STORAGE_ALTERED');
  });

  it('objet d’un autre achat mis à sa place : refusé', async () => {
    const target = await world.purchase({ receipts, base64: BASE64 });
    await writeFile(
      await objectPath(target.otherPaymentId),
      await readFile(await objectPath(withPhoto.otherPaymentId)),
    );
    await expectStorageFailure(target.otherPaymentId, 'RECEIPT_STORAGE_ALTERED');
  });

  it('objet absent d’une photo non échue : erreur nommée, sans détail', async () => {
    const lost = await world.purchase({ receipts, base64: BASE64 });
    await rm(await objectPath(lost.otherPaymentId));
    await expectStorageFailure(lost.otherPaymentId, 'RECEIPT_STORAGE_MISSING');
    expect(logs.join('')).not.toContain((await photoRow(lost.otherPaymentId)).object_key);
  });

  it('stockage en panne à la lecture : 503 (ADR-417), sans détail', async () => {
    const spy = jest
      .spyOn(store, 'get')
      .mockRejectedValueOnce(new PhotoStoreError('get', 'Timeout'));
    await expectStorageFailure(withPhoto.otherPaymentId, 'RECEIPT_STORAGE_UNAVAILABLE', [
      503,
      'SERVICE_UNAVAILABLE',
    ]);
    spy.mockRestore();
  });

  it('ni octet de photo dans un journal, une erreur, l’audit ou une colonne', async () => {
    const bytes = Buffer.from(SENTINEL);
    // Première frontière de 3 octets dans la sentinelle : sa trace en base64 dans la photo.
    const at = Math.ceil(PHOTO.indexOf(bytes) / 3) * 4;
    const forms = [SENTINEL, BASE64.slice(at, at + 16), bytes.toString('hex')];
    const outputs = [...logs, ...answers, [...logs].join(''), JSON.stringify(logs)].join('\n');
    expect(outputs).not.toContain([...bytes].join(','));
    // La capture voit bien les journaux : les 500 provoqués plus haut y sont.
    expect(logs.join('')).toMatch(/RECEIPT_VAULT_UNKNOWN_KID|audit en panne|INTERNAL_ERROR/);
    for (const form of forms) expect(outputs).not.toContain(form);
    // Toute la base, ligne à ligne, hors la colonne chiffrée (qui ne contient pas le clair).
    const db = await connect(OWNER_URL);
    try {
      const { rows: tables } = await db.query<{ name: string }>(
        `SELECT format('%I', tablename) AS name FROM pg_tables WHERE schemaname = 'public'`,
      );
      for (const { name } of tables) {
        const { rows } = await db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM ${name} t
            WHERE position($1 in t::text) > 0 OR position($2 in t::text) > 0
               OR position($3 in t::text) > 0`,
          forms,
        );
        expect({ name, n: rows[0]!.n }).toEqual({ name, n: 0 });
      }
    } finally {
      await db.end();
    }
  });

  it('processus public en production sans RECEIPT_KEYRING : ne démarre pas', async () => {
    const saved = { ...process.env };
    const { DEVICE_PRODUCTION } = await import('../../support/tls');
    const { RECEIPT_KEYRING: _k, RECEIPT_ACTIVE_KID: _a, ...rest } = DEVICE_PRODUCTION;
    Object.assign(process.env, rest, {
      NODE_ENV: 'production',
      OIDC_ISSUER: 'https://id.example',
      OIDC_AUDIENCE: 'a',
      OIDC_APPROVAL_AUDIENCE: 'b',
      OIDC_JWKS_URI: 'https://id.example/jwks.json',
      CLAIM_CODE_HMAC_KEY: 'ab'.repeat(32),
      TAG_WRAPPING_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/wrap',
      CLAIM_CODE_DOMAIN: 'pay.example.org',
      TRUST_PROXY_HOPS: '1',
      PROFILE_KEYRING: `k1:${Buffer.alloc(32, 0x0a).toString('base64')}`,
    });
    delete process.env.RECEIPT_KEYRING;
    delete process.env.RECEIPT_ACTIVE_KID;
    try {
      // La configuration commune passe : le refus vient du coffre du processus public.
      expect(() => loadConfig()).not.toThrow();
      await expect(Test.createTestingModule({ imports: [AppModule] }).compile()).rejects.toThrow(
        /RECEIPT_KEYRING manquant/,
      );
    } finally {
      for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  });
});
