// Photos dans un compartiment S3 privé (mission RS, WP07 ; ADR-417), sur le modèle de
// `sealing/s3-seal-copy.ts`, sans Object Lock : somme SHA-256 contrôlée par S3, `If-None-Match: *`
// (aucun écrasement), chaque opération bornée dans le temps, corps de la réponse compris.
// Identifiants AWS : chaîne par défaut du SDK. Les erreurs ne portent ni le compartiment ni la clé.
import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { assertObjectKey, PhotoStoreError, type PhotoStore } from './photo-store';
import type { PhotoStoreOperation } from './photo-store';
import { RECEIPT_MAX_BYTES } from './receipt-format';

export const PHOTO_STORE_TIMEOUT_MS = 10_000;
/** Plus grand objet écrit : la photo la plus grande, son vecteur (12) et son étiquette (16). */
export const PHOTO_OBJECT_MAX_BYTES = RECEIPT_MAX_BYTES + 28;

export class S3PhotoStore implements PhotoStore {
  readonly isFake = false;
  readonly service = 'photo-store' as const;

  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
    private readonly timeoutMs: number = PHOTO_STORE_TIMEOUT_MS,
  ) {
    if (!bucket) throw new Error('stockage des photos : compartiment non configuré');
  }

  async put(key: string, bytes: Buffer): Promise<void> {
    assertObjectKey('put', key);
    try {
      await this.bounded('put', (abortSignal) =>
        this.client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: bytes,
            ChecksumAlgorithm: 'SHA256',
            IfNoneMatch: '*',
          }),
          { abortSignal },
        ),
      );
    } catch (error) {
      if (!(error instanceof PhotoStoreError) || error.reason !== 'PreconditionFailed') throw error;
      // Déjà écrit (essai rejoué par le SDK) : même contenu → réussite, sinon aucun écrasement.
      const existing = await this.get(key);
      if (existing === null || !existing.equals(bytes))
        throw new PhotoStoreError('put', 'AlreadyExists');
    }
  }

  async get(key: string): Promise<Buffer | null> {
    assertObjectKey('get', key);
    try {
      return await this.bounded('get', async (abortSignal) => {
        const out = await this.client.send(
          new GetObjectCommand({ Bucket: this.bucket, Key: key }),
          { abortSignal },
        );
        if (out.Body === undefined) return null;
        return readBounded(out.Body as Readable, out.ContentLength);
      });
    } catch (error) {
      if (error instanceof PhotoStoreError && error.reason === 'NoSuchKey') return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    assertObjectKey('delete', key);
    try {
      await this.bounded('delete', (abortSignal) =>
        this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }), {
          abortSignal,
        }),
      );
    } catch (error) {
      if (!(error instanceof PhotoStoreError) || error.reason !== 'NoSuchKey') throw error;
    }
  }

  /** Borne l'appel entier ; toute erreur sort réduite à un code. */
  private async bounded<T>(
    operation: PhotoStoreOperation,
    call: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const expired = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new PhotoStoreError(operation, 'Timeout'));
        controller.abort();
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([call(controller.signal), expired]);
    } catch (error) {
      if (error instanceof PhotoStoreError) throw error;
      throw new PhotoStoreError(operation, codeOf(error));
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Au plus `PHOTO_OBJECT_MAX_BYTES` en mémoire : taille annoncée, puis octets réellement reçus. */
async function readBounded(body: Readable, announced: number | undefined): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    if ((announced ?? 0) > PHOTO_OBJECT_MAX_BYTES) throw new PhotoStoreError('get', 'TooLarge');
    for await (const chunk of body as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > PHOTO_OBJECT_MAX_BYTES) throw new PhotoStoreError('get', 'TooLarge');
      chunks.push(chunk);
    }
  } catch (error) {
    body.destroy();
    throw error;
  }
  return Buffer.concat(chunks);
}

/** Code AWS seulement : jamais le message du SDK. */
function codeOf(error: unknown): string {
  const name = (error as { name?: unknown } | null)?.name;
  return typeof name === 'string' && /^[A-Za-z0-9_.]{1,64}$/.test(name) ? name : 'Unknown';
}

/** Seul fichier des photos qui importe le SDK S3 (`test/unit/architecture.spec.ts`). */
export function s3PhotoStore(
  aws: { region: string; endpoint: string | null },
  bucket: string,
): S3PhotoStore {
  const { region, endpoint } = aws;
  return new S3PhotoStore(
    new S3Client({
      region,
      maxAttempts: 2,
      ...(endpoint === null ? {} : { endpoint, forcePathStyle: true }),
    }),
    bucket,
  );
}
