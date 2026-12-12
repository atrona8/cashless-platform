// Contrôle de format de la photo du profil (mission K, WP05 ; interfaces.md §3.1 ; FR-006,
// NFR-001).
// JPEG ou PNG seulement, 2 Mio décodés au plus ; les octets magiques font foi sur tout
// `media_type` annoncé (l'appelant compare). Le message d'erreur est fixe : ni octet, ni longueur,
// ni extrait de la photo.

/** Borne des octets décodés (2 Mio). */
export const PROFILE_PHOTO_MAX_BYTES = 2_097_152;

const STRICT_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Longueur base64 maximale (avec remplissage) d'une photo de la borne. */
const MAX_BASE64_LENGTH = Math.ceil(PROFILE_PHOTO_MAX_BYTES / 3) * 4;

export type ProfilePhotoMediaType = 'image/jpeg' | 'image/png';

/** Erreur nommée : message fixe, jamais d'octet, de longueur ni d'extrait. */
export class ProfilePhotoRejectedError extends Error {
  constructor() {
    super('PROFILE_PHOTO_REJECTED');
    this.name = 'ProfilePhotoRejectedError';
  }
}

/** Contrôle une photo en base64 et rend ses octets et son type d'après les octets magiques. */
export function checkProfilePhoto(base64: string): {
  bytes: Buffer;
  mediaType: ProfilePhotoMediaType;
} {
  if (typeof base64 !== 'string' || base64.length === 0 || base64.length > MAX_BASE64_LENGTH)
    throw new ProfilePhotoRejectedError();
  if (!STRICT_BASE64.test(base64)) throw new ProfilePhotoRejectedError();
  const bytes = Buffer.from(base64, 'base64');
  if (
    bytes.length === 0 ||
    bytes.length > PROFILE_PHOTO_MAX_BYTES ||
    bytes.toString('base64') !== base64
  )
    throw new ProfilePhotoRejectedError();
  if (bytes.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC))
    return { bytes, mediaType: 'image/jpeg' };
  if (bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC))
    return { bytes, mediaType: 'image/png' };
  throw new ProfilePhotoRejectedError();
}
