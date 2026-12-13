// Coffre de la photo du profil (mission K, WP05 ; interfaces.md §3.1 ; FR-006, NFR-002, C-005).
// AES-256-GCM sur des OCTETS : `iv(12) ‖ chiffré ‖ tag(16)`, données associées (AAD)
// `CASHLESS/PROFILE-PHOTO/v1|<operatorId ?? 'platform'>|<type>|<id>` : une photo ne s'ouvre que
// pour son propriétaire.
// ÉCART DE SÉCURITÉ ACCEPTÉ PAR LE PORTEUR (OP-N326) : l'anneau `PROFILE_KEYRING` est dans le
// processus public, au lieu d'un KMS. Ce fichier n'importe donc rien de `kms/`. Aucun message
// d'erreur ne cite le clair, la clé, le `kid` ni une taille. À faire relire par une personne
// (cryptographie).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { profileKeyringSettings } from '../../config/config';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const KID = /^[A-Za-z0-9_-]{1,32}$/;

/** Propriétaire d'une photo : `operatorId` NULL pour une personne de la plateforme. */
export interface PhotoOwner {
  type: 'CUSTOMER' | 'APP_USER';
  id: string;
  operatorId: string | null;
}

/** Erreur nommée : message fixe, jamais de valeur, de clé ni de `kid`. */
export class ProfileVaultError extends Error {
  constructor(
    readonly code:
      | 'PROFILE_VAULT_CONFIG'
      | 'PROFILE_VAULT_UNKNOWN_KID'
      | 'PROFILE_VAULT_OPEN_FAILED',
  ) {
    super(code);
    this.name = 'ProfileVaultError';
  }

  override toString(): string {
    return this.code;
  }

  toJSON(): string {
    return this.code;
  }
}

const aad = (owner: PhotoOwner): Buffer =>
  Buffer.from(
    `CASHLESS/PROFILE-PHOTO/v1|${owner.operatorId ?? 'platform'}|${owner.type}|${owner.id}`,
    'utf8',
  );

/** Anneau de la photo, lu par `profileKeyringSettings` (processus public seul). */
export interface ProfileKeyring {
  profileKeyring: ReadonlyMap<string, Buffer>;
  profileActiveKid: string;
}

export class ProfilePhotoVault {
  readonly #keys: ReadonlyMap<string, Buffer>;
  readonly #activeKid: string;

  constructor(config: ProfileKeyring) {
    const keys = new Map<string, Buffer>();
    for (const [kid, key] of config.profileKeyring) {
      if (!KID.test(kid) || key.length !== KEY_LENGTH)
        throw new ProfileVaultError('PROFILE_VAULT_CONFIG');
      keys.set(kid, Buffer.from(key));
    }
    if (!keys.has(config.profileActiveKid)) throw new ProfileVaultError('PROFILE_VAULT_CONFIG');
    this.#keys = keys;
    this.#activeKid = config.profileActiveKid;
  }

  /** Scelle des octets pour `owner` avec le `kid` actif. */
  seal(clear: Buffer, owner: PhotoOwner): { ciphertext: Buffer; kid: string } {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv('aes-256-gcm', this.#keys.get(this.#activeKid)!, iv, {
      authTagLength: TAG_LENGTH,
    });
    cipher.setAAD(aad(owner));
    const body = Buffer.concat([cipher.update(clear), cipher.final()]);
    return { ciphertext: Buffer.concat([iv, body, cipher.getAuthTag()]), kid: this.#activeKid };
  }

  /** Ouvre des octets scellés ; toute anomalie lève une erreur nommée, jamais le clair en repli. */
  open(ciphertext: Buffer, kid: string, owner: PhotoOwner): Buffer {
    const key = this.#keys.get(kid);
    if (!key) throw new ProfileVaultError('PROFILE_VAULT_UNKNOWN_KID');
    if (!Buffer.isBuffer(ciphertext) || ciphertext.length < IV_LENGTH + TAG_LENGTH + 1)
      throw new ProfileVaultError('PROFILE_VAULT_OPEN_FAILED');
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, ciphertext.subarray(0, IV_LENGTH), {
        authTagLength: TAG_LENGTH,
      });
      decipher.setAAD(aad(owner));
      decipher.setAuthTag(ciphertext.subarray(ciphertext.length - TAG_LENGTH));
      return Buffer.concat([
        decipher.update(ciphertext.subarray(IV_LENGTH, ciphertext.length - TAG_LENGTH)),
        decipher.final(),
      ]);
    } catch {
      // Message fixe : l'erreur d'origine peut décrire le contexte, jamais la valeur.
      throw new ProfileVaultError('PROFILE_VAULT_OPEN_FAILED');
    }
  }

  toString(): string {
    return 'ProfilePhotoVault';
  }

  toJSON(): string {
    return 'ProfilePhotoVault';
  }
}

/**
 * Fourni au seul processus public (`app.module.ts`) : il lit et exige l'anneau à sa création (refus de démarrer en
 * production sans lui). `loadConfig` ne le lit pas : les autres processus ne le reçoivent pas (OP-N326, M2).
 */
@Global()
@Module({
  providers: [
    {
      provide: ProfilePhotoVault,
      useFactory: () => new ProfilePhotoVault(profileKeyringSettings()),
    },
  ],
  exports: [ProfilePhotoVault],
})
export class ProfileVaultModule {}
