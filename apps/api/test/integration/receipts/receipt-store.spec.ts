// Envoi et rattachement d'une photo de reçu (mission RS, WP07 ; ADR-417, interfaces-guichet.md §9) :
// envoi déclaré et validé, objet chiffré envoyé hors de toute transaction, puis rattachement dans la
// transaction de l'achat. Une panne ne laisse ni achat sans photo ni objet oublié.
import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pool } from 'pg';
import { AuditService } from '../../../src/audit/audit.service';
import { receiptKeyringSettings } from '../../../src/config/config';
import { PlatformTx } from '../../../src/db/platform-tx';
import { TenantTx } from '../../../src/db/tenant-tx';
import { LocalPhotoStore } from '../../../src/receipts/local-photo-store';
import { PhotoStoreError, type PhotoStore } from '../../../src/receipts/photo-store';
import { ReceiptRejectedError } from '../../../src/receipts/receipt-format';
import { ReceiptVault } from '../../../src/receipts/receipt-vault';
import { ReceiptsService, ReceiptStorageError } from '../../../src/receipts/receipts.service';
import { APP_URL, connect, resetDatabase } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import {
  age,
  createReceiptWorld,
  openTransactions,
  photoRow,
  type ReceiptWorld,
} from './receipt-fixtures';
import { tinyPng } from './receipt-png';

const SENTINEL = 'PHOTO-SENTINELLE-ENVOI';
const PHOTO = tinyPng(SENTINEL);
const BASE64 = PHOTO.toString('base64');
const vault = new ReceiptVault(receiptKeyringSettings({ NODE_ENV: 'test' }));

jest.setTimeout(60_000);

describe('photo d’un reçu : envoi et rattachement', () => {
  let world: ReceiptWorld;
  let dir: string;
  let local: PhotoStore;
  let pool: Pool;

  const service = (store: PhotoStore = local) =>
    new ReceiptsService(vault, new AuditService(), new TenantTx(pool), store);
  const uploads = () =>
    ownerRows<{ object_key: string; linked: boolean; deleted: boolean }>(
      `SELECT object_key, linked_at IS NOT NULL AS linked, deleted_at IS NOT NULL AS deleted
         FROM receipt_upload ORDER BY created_at`,
    );
  const counts = async () =>
    (
      await ownerRows<{ purchases: number; photos: number }>(
        `SELECT (SELECT count(*) FROM other_payment)::int AS purchases,
                (SELECT count(*) FROM receipt_photo)::int AS photos`,
      )
    )[0]!;
  const claim = async () =>
    (await ownerRows<{ k: string }>('SELECT claim_receipt_deletions(100) AS k')).map((r) => r.k);

  beforeAll(async () => {
    resetDatabase();
    dir = await mkdtemp(join(tmpdir(), 'receipt-store-'));
    local = new LocalPhotoStore(dir);
    pool = new Pool({ connectionString: APP_URL });
    world = await createReceiptWorld();
  });
  afterAll(async () => {
    await pool.end();
    await rm(dir, { recursive: true, force: true });
  });

  it('objet chiffré (taille + 28) hors de la base ; empreintes, kid et type notés', async () => {
    const purchase = await world.purchase({ receipts: service(), base64: BASE64 });
    const row = await photoRow(purchase.otherPaymentId);
    expect(row.object_key).toMatch(/^receipts\/[0-9a-f-]{36}$/);
    const object = await readFile(join(dir, row.object_key));
    expect(object).toHaveLength(PHOTO.length + 28);
    expect(object.includes(Buffer.from(SENTINEL))).toBe(false);
    expect(row.cipher_sha256).toBe(createHash('sha256').update(object).digest('hex'));
    expect(row.sha256).toBe(createHash('sha256').update(PHOTO).digest('hex'));
    expect([row.size_bytes, row.media_type, row.kid]).toEqual([PHOTO.length, 'image/png', 'test']);
    expect(await uploads()).toContainEqual({
      object_key: row.object_key,
      linked: true,
      deleted: false,
    });
  });

  it('aucun appel au stockage pendant une transaction ; l’envoi est déclaré avant', async () => {
    const seen: Array<{ open: number; declared: boolean }> = [];
    const watched: PhotoStore = {
      isFake: true,
      put: async (key, bytes) => {
        seen.push({
          open: await openTransactions('cashless_app'),
          declared: (await uploads()).some((u) => u.object_key === key && !u.linked),
        });
        await local.put(key, bytes);
      },
      get: (key) => local.get(key),
      delete: (key) => local.delete(key),
    };
    await world.purchase({ receipts: service(watched), base64: BASE64 });
    expect(seen).toEqual([{ open: 0, declared: true }]);
  });

  it('photo refusée : rien n’est déclaré ni envoyé', async () => {
    const before = [(await uploads()).length, await counts(), await readdir(join(dir, 'receipts'))];
    await expect(
      service().prepare(world.w.ops.a, randomUUID(), Buffer.from('GIF89a').toString('base64')),
    ).rejects.toBeInstanceOf(ReceiptRejectedError);
    expect([
      (await uploads()).length,
      await counts(),
      await readdir(join(dir, 'receipts')),
    ]).toEqual(before);
  });

  it('stockage en panne : erreur nommée, rien d’écrit, orphelin effacé après 24 heures', async () => {
    const down: PhotoStore = {
      isFake: true,
      put: () => Promise.reject(new PhotoStoreError('put', 'Timeout')),
      get: () => Promise.resolve(null),
      delete: () => Promise.resolve(),
    };
    const before = await counts();
    const known = new Set((await uploads()).map((u) => u.object_key));
    const failure = await world
      .purchase({ receipts: service(down), base64: BASE64 })
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ReceiptStorageError);
    expect((failure as Error).message).toBe('RECEIPT_STORAGE_UNAVAILABLE');
    expect(await counts()).toEqual(before);
    const orphans = (await uploads()).filter((u) => !known.has(u.object_key));
    expect(orphans).toEqual([expect.objectContaining({ linked: false, deleted: false })]);
    expect(await claim()).toEqual([]);
    await age([orphans[0]!.object_key], 'created_at', '25 hours');
    expect(await claim()).toEqual([orphans[0]!.object_key]);
  });

  it('transaction de l’achat annulée après l’envoi : objet orphelin, réservé après 24 heures', async () => {
    const before = await counts();
    const known = new Set((await uploads()).map((u) => u.object_key));
    await world.purchase({ receipts: service(), base64: BASE64, rollback: true });
    expect(await counts()).toEqual(before);
    const [orphan] = (await uploads()).filter((u) => !known.has(u.object_key));
    expect(orphan).toMatchObject({ linked: false, deleted: false });
    expect((await readFile(join(dir, orphan!.object_key))).length).toBe(PHOTO.length + 28);
    await age([orphan!.object_key], 'created_at', '25 hours');
    expect(await claim()).toContain(orphan!.object_key);
  });

  it('prepare dans une transaction ouverte : refusé, rien n’est déclaré ni envoyé', async () => {
    const before = (await uploads()).length;
    const receipts = service();
    const tx = new TenantTx(pool);
    for (const open of [
      () => tx.run(world.w.ops.a, () => receipts.prepare(world.w.ops.a, randomUUID(), BASE64)),
      () => tx.withoutTenant(() => receipts.prepare(world.w.ops.a, randomUUID(), BASE64)),
      () => new PlatformTx(pool).run(() => receipts.prepare(world.w.ops.a, randomUUID(), BASE64)),
    ])
      await expect(open()).rejects.toThrow('RECEIPT_PREPARE_IN_TRANSACTION');
    expect((await uploads()).length).toBe(before);
  });

  it('envoi préparé pour un autre achat : rattachement refusé', async () => {
    const receipts = service();
    const prepared = await receipts.prepare(world.w.ops.a, randomUUID(), BASE64);
    const client = await connect(APP_URL);
    try {
      await expect(receipts.attach(client, randomUUID(), prepared)).rejects.toThrow(
        'RECEIPT_ATTACH_MISMATCH',
      );
    } finally {
      await client.end();
    }
  });
});
