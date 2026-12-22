// Coffre des photos de reçus « Autre » (mission RS, WP07 ; FR-109, NFR-003, ADR-352).
// Chiffrement applicatif AES-256-GCM. Octets rangés : `iv(12) ‖ chiffré ‖ tag(16)`, `kid` à part ;
// données associées (AAD) `CASHLESS/RECEIPT/v1|<operator_id>|<other_payment_id>` : une photo ne
// s'ouvre ni pour un autre prestataire ni pour un autre achat. IV aléatoire à chaque scellement.
// ÉCART DE SÉCURITÉ ACCEPTÉ (OP-N324) : l'anneau `RECEIPT_KEYRING` est dans la configuration du
// processus public, au lieu d'un KMS. Aucun message d'erreur ne cite le clair, le chiffré ni la
// clé. À faire relire par une personne (cryptographie).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { receiptKeyringSettings } from '../config/config';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const KID = /^[A-Za-z0-9_-]{1,32}$/;

/** Erreur nommée du coffre : message fixe, jamais de valeur ni de clé. */
export class ReceiptVaultError extends Error {
  constructor(
    readonly code:
      | 'RECEIPT_VAULT_CONFIG'
      | 'RECEIPT_VAULT_UNKNOWN_KID'
      | 'RECEIPT_VAULT_OPEN_FAILED',
  ) {
    super(code);
    this.name = 'ReceiptVaultError';
  }
}

export interface ReceiptOwner {
  operatorId: string;
  otherPaymentId: string;
}

const aad = ({ operatorId, otherPaymentId }: ReceiptOwner): Buffer =>
  Buffer.from(
    `CASHLESS/RECEIPT/v1|${operatorId.toLowerCase()}|${otherPaymentId.toLowerCase()}`,
    'utf8',
  );

export class ReceiptVault {
  readonly #keys: ReadonlyMap<string, Buffer>;
  readonly #activeKid: string;

  constructor(settings: { receiptKeyring: ReadonlyMap<string, Buffer>; receiptActiveKid: string }) {
    for (const [kid, key] of settings.receiptKeyring) {
      if (!KID.test(kid) || key.length !== KEY_LENGTH)
        throw new ReceiptVaultError('RECEIPT_VAULT_CONFIG');
    }
    if (!settings.receiptKeyring.has(settings.receiptActiveKid))
      throw new ReceiptVaultError('RECEIPT_VAULT_CONFIG');
    this.#keys = new Map(settings.receiptKeyring);
    this.#activeKid = settings.receiptActiveKid;
  }

  /** Chiffre une photo pour un achat, avec le `kid` actif. */
  sealReceipt(clear: Buffer, owner: ReceiptOwner): { ciphertext: Buffer; kid: string } {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv('aes-256-gcm', this.#keys.get(this.#activeKid)!, iv, {
      authTagLength: TAG_LENGTH,
    });
    cipher.setAAD(aad(owner));
    const body = Buffer.concat([cipher.update(clear), cipher.final()]);
    return {
      ciphertext: Buffer.concat([iv, body, cipher.getAuthTag()]),
      kid: this.#activeKid,
    };
  }

  /** Ouvre une photo ; toute anomalie lève une erreur nommée, jamais d'octets en repli. */
  openReceipt(ciphertext: Buffer, kid: string, owner: ReceiptOwner): Buffer {
    const key = this.#keys.get(kid);
    if (!key) throw new ReceiptVaultError('RECEIPT_VAULT_UNKNOWN_KID');
    if (ciphertext.length < IV_LENGTH + TAG_LENGTH + 1)
      throw new ReceiptVaultError('RECEIPT_VAULT_OPEN_FAILED');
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
      throw new ReceiptVaultError('RECEIPT_VAULT_OPEN_FAILED');
    }
  }

  toString(): string {
    return 'ReceiptVault';
  }

  toJSON(): string {
    return 'ReceiptVault';
  }
}

/**
 * Fourni au seul processus public (`app.module.ts`) : il lit et exige l'anneau à sa création (refus
 * de démarrer en production sans lui). `loadConfig` ne le lit pas : les autres processus, dont la
 * maintenance, ne le reçoivent pas (OP-N324).
 */
@Global()
@Module({
  providers: [
    { provide: ReceiptVault, useFactory: () => new ReceiptVault(receiptKeyringSettings()) },
  ],
  exports: [ReceiptVault],
})
export class ReceiptVaultModule {}
