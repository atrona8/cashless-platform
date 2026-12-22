// Contrôle d'une photo de reçu « Autre » (mission RS, WP07 ; FR-109, ADR-352) : base64 stricte,
// JPEG ou PNG reconnus à leurs octets magiques, 2 097 152 octets décodés au plus. Le contrôle porte
// sur le format annoncé, pas sur la validité du fichier : des octets magiques suivis de bruit sont
// acceptés. La photo n'est jamais interprétée par le serveur.
import { createHash } from 'node:crypto';

export const RECEIPT_MAX_BYTES = 2_097_152;
/** Longueur en base64 de la borne : refusée avant tout décodage (aucune allocation géante). */
const MAX_BASE64 = 4 * Math.ceil(RECEIPT_MAX_BYTES / 3);

export type ReceiptMediaType = 'image/jpeg' | 'image/png';

const MAGIC: ReadonlyArray<readonly [ReceiptMediaType, Buffer]> = [
  ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff])],
  ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
];

/** Message fixe : ni le début de la photo, ni sa longueur. Le lot WP08 la traduit. */
export class ReceiptRejectedError extends Error {
  constructor() {
    super('RECEIPT_REJECTED');
    this.name = 'ReceiptRejectedError';
  }
}

export interface CheckedReceipt {
  bytes: Buffer;
  mediaType: ReceiptMediaType;
  /** SHA-256 du clair, en hexadécimal. */
  sha256: string;
}

export function checkReceipt(base64: string): CheckedReceipt {
  if (typeof base64 !== 'string' || base64.length > MAX_BASE64) throw new ReceiptRejectedError();
  const bytes = Buffer.from(base64, 'base64');
  // Le décodage de Node ignore ce qu'il ne comprend pas : seul un ré-encodage identique est admis.
  if (bytes.length > RECEIPT_MAX_BYTES || bytes.toString('base64') !== base64)
    throw new ReceiptRejectedError();
  const found = MAGIC.find(([, magic]) => bytes.subarray(0, magic.length).equals(magic));
  if (!found) throw new ReceiptRejectedError();
  return { bytes, mediaType: found[0], sha256: createHash('sha256').update(bytes).digest('hex') };
}
