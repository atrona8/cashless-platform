// Coffre du mot de passe SMTP du prestataire (mission 14f, WP04 ; interfaces.md §4 ; FR-015, NFR-002).
// Même enveloppe que le coffre d'IBAN : `enc:v1:<kid>:<base64url(iv12 ‖ chiffré ‖ tag16)>`, AES-256-GCM, données
// associées (AAD) `CASHLESS/SMTP/v1|<operator_id>` : une enveloppe d'un prestataire ne s'ouvre pas pour un autre.
// ÉCART DE SÉCURITÉ ACCEPTÉ PAR LE PORTEUR (DM 01M985VDHS3K4H731M0WV60XRA) : l'anneau `SMTP_KEYRING` est dans le
// processus public, au lieu d'un KMS. Ce fichier n'importe donc rien de `kms/` (test de borne). Aucun message
// d'erreur ne cite le clair, l'enveloppe ni la clé. À faire relire par une personne (cryptographie).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';

const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const KID = /^[A-Za-z0-9_-]{1,32}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Erreur nommée : message fixe, jamais de valeur, d'enveloppe ni de clé. */
export class SmtpVaultError extends Error {
  constructor(
    readonly code:
      | 'SMTP_VAULT_CONFIG'
      | 'SMTP_VAULT_ALREADY_SEALED'
      | 'SMTP_VAULT_BAD_FORMAT'
      | 'SMTP_VAULT_UNKNOWN_KID'
      | 'SMTP_VAULT_OPEN_FAILED',
  ) {
    super(code);
    this.name = 'SmtpVaultError';
  }
}

const aad = (operatorId: string): Buffer => Buffer.from(`CASHLESS/SMTP/v1|${operatorId}`, 'utf8');

type Ring = Pick<AppConfig, 'smtpKeyring' | 'smtpActiveKid'>;

function checked(ring: Ring): void {
  for (const [kid, key] of ring.smtpKeyring)
    if (!KID.test(kid) || key.length !== KEY_LENGTH) throw new SmtpVaultError('SMTP_VAULT_CONFIG');
  if (!ring.smtpKeyring.has(ring.smtpActiveKid)) throw new SmtpVaultError('SMTP_VAULT_CONFIG');
}

/** Vrai si la valeur est une enveloppe `enc:v1:` (préfixe exact, sensible à la casse). */
export const isSealedSmtpPassword = (value: unknown): boolean =>
  typeof value === 'string' && value.startsWith(PREFIX);

/** Scelle un mot de passe lié à `operatorId` avec le `kid` actif. */
export function sealWith(ring: Ring, operatorId: string, plain: string): string {
  checked(ring);
  if (isSealedSmtpPassword(plain)) throw new SmtpVaultError('SMTP_VAULT_ALREADY_SEALED');
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', ring.smtpKeyring.get(ring.smtpActiveKid)!, iv, {
    authTagLength: TAG_LENGTH,
  });
  cipher.setAAD(aad(operatorId));
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const packed = Buffer.concat([iv, body, cipher.getAuthTag()]);
  return `${PREFIX}${ring.smtpActiveKid}:${packed.toString('base64url')}`;
}

/** Ouvre une enveloppe ; rend le clair en `Buffer` que l'appelant met à zéro (`fill(0)`) après usage. */
export function openWith(ring: Ring, operatorId: string, sealed: string): Buffer {
  checked(ring);
  if (!isSealedSmtpPassword(sealed)) throw new SmtpVaultError('SMTP_VAULT_BAD_FORMAT');
  const rest = sealed.slice(PREFIX.length);
  const sep = rest.indexOf(':');
  if (sep < 1) throw new SmtpVaultError('SMTP_VAULT_BAD_FORMAT');
  const kid = rest.slice(0, sep);
  const payload = rest.slice(sep + 1);
  if (!KID.test(kid) || !BASE64URL.test(payload)) throw new SmtpVaultError('SMTP_VAULT_BAD_FORMAT');
  const packed = Buffer.from(payload, 'base64url');
  if (packed.length < IV_LENGTH + TAG_LENGTH + 1) throw new SmtpVaultError('SMTP_VAULT_BAD_FORMAT');
  const key = ring.smtpKeyring.get(kid);
  if (!key) throw new SmtpVaultError('SMTP_VAULT_UNKNOWN_KID');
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
    throw new SmtpVaultError('SMTP_VAULT_OPEN_FAILED');
  }
}

/** Coffre injectable : `sealSmtpPassword(operatorId, plain)` et `openSmtpPassword(operatorId, sealed)` (§4). */
@Injectable()
export class SmtpVault {
  readonly #ring: Ring;

  constructor(@Inject(APP_CONFIG) config: Ring) {
    const ring = { smtpKeyring: new Map(config.smtpKeyring), smtpActiveKid: config.smtpActiveKid };
    checked(ring);
    this.#ring = ring;
  }

  sealSmtpPassword(operatorId: string, plain: string): string {
    return sealWith(this.#ring, operatorId, plain);
  }

  /** Clair en `Buffer` : l'appelant le met à zéro après usage. */
  openSmtpPassword(operatorId: string, sealed: string): Buffer {
    return openWith(this.#ring, operatorId, sealed);
  }

  toString(): string {
    return 'SmtpVault';
  }

  toJSON(): string {
    return 'SmtpVault';
  }
}
