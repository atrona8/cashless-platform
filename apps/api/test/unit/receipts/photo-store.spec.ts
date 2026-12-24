// Stockage des photos (mission RS, WP07 ; ADR-417, interfaces-guichet.md §9) : S3 privé ou dossier
// local factice. Clé d'objet imposée, somme SHA-256, aucun écrasement, délais bornés, erreurs sans
// compartiment, clé ni octet. Le faux S3 est local : aucun appel à AWS.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalPhotoStore } from '../../../src/receipts/local-photo-store';
import { PhotoStoreError, type PhotoStore } from '../../../src/receipts/photo-store';
import { S3PhotoStore } from '../../../src/receipts/s3-photo-store';
import { startFakeServer } from '../../support/fake-servers/http-fake';
import { s3ClientFor, startFakeS3, type FakeS3Server } from '../../support/fake-servers/s3';

const key = () => `receipts/${randomUUID()}`;
const BUCKET = 'cashless-photos-test';

const failure = async (promise: Promise<unknown>): Promise<PhotoStoreError> => {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(PhotoStoreError);
  return error as PhotoStoreError;
};

/** Rien du compartiment, de la clé ni du contenu dans ce que l'erreur laisse voir. */
const assertNeutral = (error: Error, objectKey: string, bytes: Buffer) => {
  const text = [String(error), JSON.stringify(error), error.stack ?? ''].join(' ');
  for (const secret of [BUCKET, objectKey, objectKey.slice(9), bytes.toString('base64')])
    expect(text).not.toContain(secret);
  expect((error as { cause?: unknown }).cause).toBeUndefined();
};

const BAD_KEYS = [
  '',
  'receipts/',
  'receipts/..',
  '../receipts/x',
  `receipts/../${randomUUID()}`,
  `receipts/${randomUUID()}/../../etc/passwd`,
  `/receipts/${randomUUID()}`,
  `receipts/${randomUUID().toUpperCase()}`,
  `receipts/${randomUUID()}\n`,
  `seals/${randomUUID()}`,
  // Identifiant qui n'est pas un UUID de version 4.
  'receipts/00000000-0000-1000-8000-000000000000',
];

describe.each(['s3', 'local'] as const)('PhotoStore (%s)', (kind) => {
  let server: FakeS3Server;
  let dir: string;
  let store: PhotoStore;

  beforeEach(async () => {
    server = await startFakeS3(BUCKET);
    dir = await mkdtemp(join(tmpdir(), 'photos-'));
    store =
      kind === 's3'
        ? new S3PhotoStore(s3ClientFor(server), BUCKET)
        : new LocalPhotoStore(join(dir, 'store'));
  });
  afterEach(async () => {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  });

  it('écrit, relit, supprime ; objet absent : null, suppression d’un absent réussie', async () => {
    const objectKey = key();
    const bytes = randomBytes(2048);
    await store.put(objectKey, bytes);
    expect((await store.get(objectKey))?.equals(bytes)).toBe(true);
    await store.delete(objectKey);
    await expect(store.get(objectKey)).resolves.toBeNull();
    await expect(store.delete(objectKey)).resolves.toBeUndefined();
    await expect(store.get(key())).resolves.toBeNull();
  });

  it('aucun écrasement : autre contenu refusé, objet intact ; même contenu admis', async () => {
    const objectKey = key();
    const bytes = randomBytes(64);
    await store.put(objectKey, bytes);
    await expect(store.put(objectKey, Buffer.from(bytes))).resolves.toBeUndefined();
    const other = randomBytes(64);
    const error = await failure(store.put(objectKey, other));
    expect(error.reason).toBe('AlreadyExists');
    assertNeutral(error, objectKey, other);
    expect((await store.get(objectKey))?.equals(bytes)).toBe(true);
  });

  it.each(BAD_KEYS)('clé refusée avant tout accès : %j', async (bad) => {
    for (const call of [
      () => store.put(bad, randomBytes(8)),
      () => store.get(bad),
      () => store.delete(bad),
    ])
      expect((await failure(call())).reason).toBe('InvalidKey');
    expect(server.requests).toHaveLength(0);
    expect(await readdir(dir)).toEqual([]);
  });
});

describe('S3PhotoStore', () => {
  let server: FakeS3Server;
  beforeEach(async () => {
    server = await startFakeS3(BUCKET);
  });
  afterEach(async () => {
    await server.close();
  });

  it('écriture : somme SHA-256 et If-None-Match *, sans verrou ni rétention', async () => {
    const store = new S3PhotoStore(s3ClientFor(server), BUCKET);
    const objectKey = key();
    const bytes = randomBytes(100);
    await store.put(objectKey, bytes);
    const put = server.requests.find((r) => r.method === 'PUT')!;
    expect(put.path).toBe(`/${BUCKET}/${objectKey}?x-id=PutObject`);
    expect(put.headers['if-none-match']).toBe('*');
    expect(put.headers['x-amz-sdk-checksum-algorithm']).toBe('SHA256');
    expect(put.headers['x-amz-object-lock-mode']).toBeUndefined();
    expect(server.objects.get(objectKey)?.checksumSha256).toBe(
      createHash('sha256').update(bytes).digest('base64'),
    );
  });

  it('erreur de S3 : opération et code seulement', async () => {
    const wrong = new S3PhotoStore(s3ClientFor(server), 'compartiment-inconnu');
    const objectKey = key();
    const bytes = randomBytes(32);
    for (const [operation, call] of [
      ['put', () => wrong.put(objectKey, bytes)],
      ['get', () => wrong.get(objectKey)],
      ['delete', () => wrong.delete(objectKey)],
    ] as const) {
      const error = await failure(call());
      expect(error.message).toMatch(new RegExp(`^stockage des photos \\(${operation}\\) : \\w+$`));
      expect(error.message).not.toContain('compartiment-inconnu');
      assertNeutral(error, objectKey, bytes);
    }
  });

  it('délai dépassé : chaque opération échoue dans le délai', async () => {
    const silent = await startFakeServer(() => new Promise<void>(() => undefined));
    const store = new S3PhotoStore(s3ClientFor(silent), BUCKET, 200);
    const objectKey = key();
    const bytes = randomBytes(32);
    try {
      for (const call of [
        () => store.put(objectKey, bytes),
        () => store.get(objectKey),
        () => store.delete(objectKey),
      ]) {
        const started = Date.now();
        const error = await failure(call());
        expect(error.reason).toBe('Timeout');
        expect(Date.now() - started).toBeLessThan(2000);
        assertNeutral(error, objectKey, bytes);
      }
    } finally {
      await silent.close();
    }
  });

  it('réponse interrompue au milieu du corps : délai tenu', async () => {
    const stalled = await startFakeServer((_req, res) => {
      res.writeHead(200, { 'content-length': '1000' });
      res.write('debut');
    });
    try {
      const store = new S3PhotoStore(s3ClientFor(stalled), BUCKET, 200);
      expect((await failure(store.get(key()))).reason).toBe('Timeout');
    } finally {
      await stalled.close();
    }
  });

  it('isFake faux, service « photo-store », compartiment obligatoire', () => {
    const store = new S3PhotoStore(s3ClientFor(server), BUCKET);
    expect(store.isFake).toBe(false);
    expect(store.service).toBe('photo-store');
    expect(() => new S3PhotoStore(s3ClientFor(server), '')).toThrow('compartiment non configuré');
  });
});

describe('LocalPhotoStore', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'photos-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('est un faux ; range sous son dossier, sans fichier temporaire restant', async () => {
    const store = new LocalPhotoStore(dir);
    expect(store.isFake).toBe(true);
    const objectKey = key();
    const bytes = randomBytes(16);
    await store.put(objectKey, bytes);
    await failure(store.put(objectKey, randomBytes(16)));
    expect(await readdir(join(dir, 'receipts'))).toEqual([objectKey.slice(9)]);
    expect((await readFile(join(dir, objectKey))).equals(bytes)).toBe(true);
  });

  it('erreur du disque : sans chemin ni clé', async () => {
    const store = new LocalPhotoStore('/dev/null/photos');
    const objectKey = key();
    const bytes = randomBytes(16);
    const error = await failure(store.put(objectKey, bytes));
    expect(error.message).not.toContain('/dev/null');
    assertNeutral(error, objectKey, bytes);
  });
});

describe('S3PhotoStore.get : taille bornée (2 Mio + 28)', () => {
  const max = 2 * 1024 * 1024 + 28;

  it('au maximum : rendu ; un octet de plus annoncé : TooLarge', async () => {
    const server = await startFakeS3(BUCKET);
    const store = new S3PhotoStore(s3ClientFor(server), BUCKET);
    try {
      const full = key();
      await store.put(full, Buffer.alloc(max));
      expect((await store.get(full))?.length).toBe(max);
      const over = key();
      await store.put(over, Buffer.alloc(max + 1));
      expect((await failure(store.get(over))).reason).toBe('TooLarge');
    } finally {
      await server.close();
    }
  });

  it('taille annoncée trop grande : refusée avant de lire le corps', async () => {
    // Le corps n'arrive jamais : sans le contrôle de l'annonce, la lecture finirait en Timeout.
    const server = await startFakeServer((_req, res) => {
      res.writeHead(200, { 'content-length': String(max + 1) });
      res.write(Buffer.alloc(16));
    });
    try {
      const store = new S3PhotoStore(s3ClientFor(server), BUCKET, 2_000);
      expect((await failure(store.get(key()))).reason).toBe('TooLarge');
    } finally {
      await server.close();
    }
  });

  it('taille non annoncée : la lecture s’arrête au dépassement', async () => {
    let sent = 0;
    const server = await startFakeServer((req, res) => {
      res.statusCode = 200;
      const chunk = Buffer.alloc(256 * 1024);
      // Réponse sans fin, en morceaux : seul l'abandon par le client l'arrête.
      const push = () => {
        if (res.destroyed) return;
        sent += chunk.length;
        res.write(chunk, () => setImmediate(push));
      };
      push();
    });
    try {
      const store = new S3PhotoStore(s3ClientFor(server), BUCKET, 5_000);
      expect((await failure(store.get(key()))).reason).toBe('TooLarge');
      expect(sent).toBeLessThan(64 * 1024 * 1024);
    } finally {
      await server.close();
    }
  });
});
