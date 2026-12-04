// Sécurité : chiffrement des jetons de session au repos (AES-256-GCM) et hachage des identifiants.
// L'identifiant de session haché sert de données associées (AAD) : un blob recollé sur une autre ligne
// échoue au déchiffrement. IV de 12 octets tiré à chaque écriture. Aucun message d'erreur ne contient de
// jeton ni de clé. À faire relire par une personne.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { SessionKey } from '../config';

const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export function hashId(id: string): Buffer {
  return createHash('sha256').update(id, 'utf8').digest();
}

/** Format du blob : iv (12) | tag (16) | texte chiffré. */
export function sealTokens(payload: object, aad: Buffer, key: SessionKey): Buffer {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', key.key, iv, { authTagLength: TAG_LENGTH });
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

/** Lève une erreur sans donnée sensible si la clé est inconnue, le blob tronqué ou altéré. */
export function openTokens(blob: Buffer, keyId: string, aad: Buffer, keys: SessionKey[]): object {
  const key = keys.find((k) => k.id === keyId);
  if (!key) throw new Error('clé de session inconnue');
  if (blob.length < IV_LENGTH + TAG_LENGTH) throw new Error('blob de jetons tronqué');
  const iv = blob.subarray(0, IV_LENGTH);
  const tag = blob.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const body = blob.subarray(IV_LENGTH + TAG_LENGTH);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key.key, iv, { authTagLength: TAG_LENGTH });
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    const text = Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
    return JSON.parse(text) as object;
  } catch {
    throw new Error('déchiffrement des jetons refusé');
  }
}
