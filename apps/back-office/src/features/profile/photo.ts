// Photo de profil : contrôles côté navigateur avant l'envoi (l'API juge) et affichage depuis la réponse
// authentifiée (URL `data:`), jamais par une adresse publique. Aucune photo n'est mise en cache ni journalisée.
export const PHOTO_TYPES = ['image/jpeg', 'image/png'] as const;
export type PhotoType = (typeof PHOTO_TYPES)[number];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export type PhotoCheck = 'ok' | 'type' | 'size';

export function checkPhotoFile(file: { type: string; size: number }): PhotoCheck {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'type';
  return file.size > PHOTO_MAX_BYTES ? 'size' : 'ok';
}

/** Contenu d'un fichier en base64 (sans le préfixe `data:`). */
export function readAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const comma = text.indexOf(',');
      if (comma < 0) reject(new Error('read'));
      else resolve(text.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  });
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** URL `data:` d'une photo rendue par l'API ; `null` si le type ou le contenu n'est pas celui attendu. */
export function photoSrc(
  photo: { media_type: string; data_base64: string } | undefined,
): string | null {
  if (!photo) return null;
  if (!(PHOTO_TYPES as readonly string[]).includes(photo.media_type)) return null;
  if (!BASE64.test(photo.data_base64)) return null;
  return `data:${photo.media_type};base64,${photo.data_base64}`;
}
