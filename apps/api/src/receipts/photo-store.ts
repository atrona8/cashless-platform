// Port du stockage des photos (mission RS, WP07 ; ADR-417, interfaces-guichet.md §9). Il ne reçoit
// que du chiffré. Deux droits distincts : le processus public écrit et lit, la maintenance
// supprime seulement. Les erreurs ne portent ni compartiment, ni clé d'objet, ni octet.

export interface PhotoStoreIdentity {
  /** Vrai pour le stockage local : refusé en production. */
  readonly isFake: boolean;
  /** Service externe de l'adaptateur réel (`PRODUCTION_ENABLED_SERVICES`). */
  readonly service?: 'photo-store';
}

/** Processus public : écrire et lire, ni supprimer ni lister. */
export interface PhotoAccess extends PhotoStoreIdentity {
  /** N'écrase jamais ; rejouer le même contenu réussit. */
  put(key: string, bytes: Buffer): Promise<void>;
  /** `null` si l'objet est absent. */
  get(key: string): Promise<Buffer | null>;
}

/** Maintenance : supprimer seulement. Un objet absent : réussite. */
export interface PhotoEraser extends PhotoStoreIdentity {
  delete(key: string): Promise<void>;
}

export type PhotoStore = PhotoAccess & PhotoEraser;

export type PhotoStoreOperation = 'put' | 'get' | 'delete';

/** `reason` : un code court (du SDK, du système ou d'ici), jamais un message d'origine. */
export class PhotoStoreError extends Error {
  constructor(
    readonly operation: PhotoStoreOperation,
    readonly reason: string,
  ) {
    super(`stockage des photos (${operation}) : ${reason}`);
    this.name = 'PhotoStoreError';
  }
}

/** `receipts/<uuid v4>` en minuscules (contrainte de `receipt_upload`) : aucune autre clé. */
const OBJECT_KEY =
  /^receipts\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function assertObjectKey(operation: PhotoStoreOperation, key: string): void {
  if (typeof key !== 'string' || !OBJECT_KEY.test(key))
    throw new PhotoStoreError(operation, 'InvalidKey');
}
