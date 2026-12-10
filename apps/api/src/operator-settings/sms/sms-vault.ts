// Coffre du secret SMS du prestataire (mission 14m, WP06 ; research R4 ; ADR-336). Même noyau que le coffre SMTP
// (enveloppe `enc:v1:<kid>:<base64url(iv12 ‖ chiffré ‖ tag16)>`, AES-256-GCM, anneau `SMTP_KEYRING`) mais AAD propre
// `CASHLESS/SMS/v1|<operator_id>` : une enveloppe SMTP ne s'ouvre pas ici, ni l'inverse, ni pour un autre prestataire.
// Même écart accepté que le coffre SMTP (anneau dans le processus public, pas de KMS) : ce fichier n'importe donc rien
// de `kms/`. Aucun message d'erreur ne cite le clair, l'enveloppe ni la clé. À faire relire par une personne
// (cryptographie).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';

const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const KID = /^[A-Za-z0-9_-]{1,32}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

export class SmsVaultError extends Error {
  constructor(
    readonly code:
      | 'SMS_VAULT_CONFIG'
      | 'SMS_VAULT_ALREADY_SEALED'
      | 'SMS_VAULT_BAD_FORMAT'
      | 'SMS_VAULT_UNKNOWN_KID'
      | 'SMS_VAULT_OPEN_FAILED',
  ) {
    super(code);
    this.name = 'SmsVaultError';
  }
}

const aad = (operatorId: string): Buffer => Buffer.from(`CASHLESS/SMS/v1|${operatorId}`, 'utf8');

type Ring = Pick<AppConfig, 'smtpKeyring' | 'smtpActiveKid'>;

function checked(ring: Ring): void {
  for (const [kid, key] of ring.smtpKeyring)
    if (!KID.test(kid) || key.length !== KEY_LENGTH) throw new SmsVaultError('SMS_VAULT_CONFIG');
  if (!ring.smtpKeyring.has(ring.smtpActiveKid)) throw new SmsVaultError('SMS_VAULT_CONFIG');
}

export const isSealedSmsSecret = (value: unknown): boolean =>
  typeof value === 'string' && value.startsWith(PREFIX);

export function sealSmsWith(ring: Ring, operatorId: string, plain: string): string {
  checked(ring);
  if (isSealedSmsSecret(plain)) throw new SmsVaultError('SMS_VAULT_ALREADY_SEALED');
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', ring.smtpKeyring.get(ring.smtpActiveKid)!, iv, {
    authTagLength: TAG_LENGTH,
  });
  cipher.setAAD(aad(operatorId));
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const packed = Buffer.concat([iv, body, cipher.getAuthTag()]);
  return `${PREFIX}${ring.smtpActiveKid}:${packed.toString('base64url')}`;
}

/** Rend le clair en `Buffer` que l'appelant met à zéro (`fill(0)`) après usage. */
export function openSmsWith(ring: Ring, operatorId: string, sealed: string): Buffer {
  checked(ring);
  if (!isSealedSmsSecret(sealed)) throw new SmsVaultError('SMS_VAULT_BAD_FORMAT');
  const rest = sealed.slice(PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep < 1) throw new SmsVaultError('SMS_VAULT_BAD_FORMAT');
  const kid = rest.slice(0, sep);
  const payload = rest.slice(sep + 1);
  if (!KID.test(kid) || !BASE64URL.test(payload)) throw new SmsVaultError('SMS_VAULT_BAD_FORMAT');
  const packed = Buffer.from(payload, 'base64url');
  if (packed.length < IV_LENGTH + TAG_LENGTH + 1) throw new SmsVaultError('SMS_VAULT_BAD_FORMAT');
  const key = ring.smtpKeyring.get(kid);
  if (!key) throw new SmsVaultError('SMS_VAULT_UNKNOWN_KID');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, packed.subarray(0, IV_LENGTH), {
      authTagLength: TAG_LENGTH,
    });
    decipher.setAAD(aad(operatorId));
    decipher.setAuthTag(packed.subarray(packed.length - TAG_LENGTH));
    return Buffer.concat([
      decipher.update(packed.subarray(IV_LENGTH, packed.length - TAG_LENGTH)),
      decipher.final(),
    ]);
  } catch {
    throw new SmsVaultError('SMS_VAULT_OPEN_FAILED');
  }
}

@Injectable()
export class SmsVault {
  readonly #ring: Ring;

  constructor(@Inject(APP_CONFIG) config: Ring) {
    const ring = { smtpKeyring: new Map(config.smtpKeyring), smtpActiveKid: config.smtpActiveKid };
    checked(ring);
    this.#ring = ring;
  }

  sealSmsSecret(operatorId: string, plain: string): string {
    return sealSmsWith(this.#ring, operatorId, plain);
  }

  openSmsSecret(operatorId: string, sealed: string): Buffer {
    return openSmsWith(this.#ring, operatorId, sealed);
  }

  toString(): string {
    return 'SmsVault';
  }

  toJSON(): string {
    return 'SmsVault';
  }
}
