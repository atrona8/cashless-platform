// Câblage du stockage des photos (mission RS, WP07 ; ADR-417). `PHOTO_STORE=fake` (défaut hors
// production) : dossier local ; `real` : S3. En production, le démarrage est refusé avec le faux, et
// avec le réel tant que `photo-store` n'est pas dans `PRODUCTION_ENABLED_SERVICES`
// (`assertProcessIsSafe`) ; une fois listé, l'absence de compartiment le refuse aussi. Le
// compartiment des scellements est toujours refusé (Object Lock : rien ne s'y efface). Le processus public reçoit
// écrire et lire ; la maintenance reçoit supprimer seulement. Ce fichier n'importe aucune clé.
import { Global, Module } from '@nestjs/common';
import { photoStoreSettings, type PhotoStoreSettings } from '../config/config';
import { PRODUCTION_ENABLED_SERVICES } from '../external-services/production-enabled';
import type { ExternalService } from '../external-services/services';
import { FakeInProductionError } from '../kms/production-guard';
import { PHOTO_ACCESS, PHOTO_ERASER } from '../security/port-tokens';
import { LocalPhotoStore } from './local-photo-store';
import {
  PhotoStoreError,
  type PhotoAccess,
  type PhotoEraser,
  type PhotoStore,
} from './photo-store';
import { s3PhotoStore } from './s3-photo-store';

/**
 * Réel pas encore essayé, en production : aucun client S3 n'est construit, chaque appel échoue, et
 * `assertProcessIsSafe` refuse le démarrage (`UntriedInProductionError`) après avoir signalé les
 * faux des autres ports.
 */
function untried(): PhotoStore {
  const refuse = (operation: 'put' | 'get' | 'delete') =>
    Promise.reject(new PhotoStoreError(operation, 'NotTried'));
  return {
    isFake: false,
    service: 'photo-store',
    put: () => refuse('put'),
    get: () => refuse('get'),
    delete: () => refuse('delete'),
  };
}

/** `enabled` : la liste du code ; le paramètre ne sert qu'aux tests. */
export function createPhotoStore(
  settings: PhotoStoreSettings,
  enabled: readonly ExternalService[] = PRODUCTION_ENABLED_SERVICES,
): PhotoStore {
  if (settings.mode === 'fake') {
    if (settings.production) throw new FakeInProductionError(['le stockage des photos']);
    return new LocalPhotoStore(settings.dir);
  }
  if (settings.production && !enabled.includes('photo-store')) return untried();
  if (settings.bucket !== null && settings.bucket === settings.sealBucket)
    throw new Error(
      'PHOTO_STORE_BUCKET : le compartiment des scellements est refusé (aucun effacement possible)',
    );
  return s3PhotoStore(settings.aws, settings.bucket ?? '');
}

const identity = (store: PhotoStore) => ({
  isFake: store.isFake,
  ...(store.service === undefined ? {} : { service: store.service }),
});

export function createPhotoAccess(
  settings: PhotoStoreSettings,
  enabled?: readonly ExternalService[],
): PhotoAccess {
  const store = createPhotoStore(settings, enabled);
  return {
    ...identity(store),
    put: (key, bytes) => store.put(key, bytes),
    get: (key) => store.get(key),
  };
}

export function createPhotoEraser(
  settings: PhotoStoreSettings,
  enabled?: readonly ExternalService[],
): PhotoEraser {
  const store = createPhotoStore(settings, enabled);
  return { ...identity(store), delete: (key) => store.delete(key) };
}

/** Processus public seulement (`app.module.ts`). */
@Global()
@Module({
  providers: [{ provide: PHOTO_ACCESS, useFactory: () => createPhotoAccess(photoStoreSettings()) }],
  exports: [PHOTO_ACCESS],
})
export class PhotoStoreModule {}

/** Processus `maintenance` : l'effacement. */
@Module({
  providers: [{ provide: PHOTO_ERASER, useFactory: () => createPhotoEraser(photoStoreSettings()) }],
  exports: [PHOTO_ERASER],
})
export class PhotoEraserModule {}
