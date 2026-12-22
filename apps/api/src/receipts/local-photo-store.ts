// Stockage factice des photos, dans un dossier local (mission RS, WP07 ; ADR-417) : développement et
// essais seulement, refusé en production (`createPhotoStore`, `assertProcessIsSafe`). La clé
// validée (`receipts/<uuid v4>`) ne permet pas de sortir du dossier.
import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  assertObjectKey,
  PhotoStoreError,
  type PhotoStore,
  type PhotoStoreOperation,
} from './photo-store';

export class LocalPhotoStore implements PhotoStore {
  readonly isFake = true;

  constructor(private readonly dir: string) {}

  async put(key: string, bytes: Buffer): Promise<void> {
    assertObjectKey('put', key);
    const path = join(this.dir, key);
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await mkdir(dirname(path), { recursive: true, mode: 0o700 });
      await writeFile(temporary, bytes, { flag: 'wx', mode: 0o600 });
      // `link` échoue si l'objet existe : jamais d'écrasement, jamais d'objet à moitié écrit.
      await link(temporary, path);
    } catch (error) {
      if (codeOf(error) !== 'EEXIST') throw new PhotoStoreError('put', codeOf(error));
      const existing = await this.get(key);
      if (existing === null || !existing.equals(bytes))
        throw new PhotoStoreError('put', 'AlreadyExists');
    } finally {
      await rm(temporary, { force: true }).catch(() => undefined);
    }
  }

  async get(key: string): Promise<Buffer | null> {
    assertObjectKey('get', key);
    try {
      return await readFile(join(this.dir, key));
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return null;
      throw failed('get', error);
    }
  }

  async delete(key: string): Promise<void> {
    assertObjectKey('delete', key);
    try {
      await rm(join(this.dir, key), { force: true });
    } catch (error) {
      throw failed('delete', error);
    }
  }
}

/** Code du système seulement : le message de Node cite le chemin, donc la clé. */
function codeOf(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[A-Z0-9_]{1,32}$/.test(code) ? code : 'Unknown';
}

const failed = (operation: PhotoStoreOperation, error: unknown) =>
  new PhotoStoreError(operation, codeOf(error));
