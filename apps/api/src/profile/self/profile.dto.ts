// Corps des routes de profil par soi-même (mission K, WP06 ; contrat `UserProfileUpdate`,
// `ProfilePhoto`). Refus en `422 VALIDATION_FAILED` ; le détail ne nomme que le champ, jamais la
// valeur reçue (aucune donnée du profil dans une erreur).
import { ProblemException } from '../../errors/problem';

const invalid = (detail: string) =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SEXES = ['FEMALE', 'MALE', 'UNDISCLOSED'] as const;
export type ProfileSex = (typeof SEXES)[number];
const TEXT_MAX = 80;
/** Borne basse de la date de naissance (CHECK de la base : 1900-01-01). */
const EARLIEST_BIRTH_DATE = '1900-01-01';

export interface ProfileUpdate {
  birthDate: string;
  sex: ProfileSex;
  city: string | null;
  district: string | null;
}

export interface PhotoUpload {
  mediaType: 'image/jpeg' | 'image/png';
  dataBase64: string;
}

function object(raw: unknown, allowed: string[]): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw invalid('Corps JSON attendu.');
  // Le nom du champ inconnu n'est pas rendu : il vient du client, comme toute valeur reçue.
  if (Object.keys(raw).some((key) => !allowed.includes(key))) throw invalid('Champ inconnu.');
  return raw as Record<string, unknown>;
}

function optionalText(value: Record<string, unknown>, name: string): string | null {
  const field = value[name];
  if (field === undefined || field === null) return null;
  if (typeof field !== 'string' || field.length === 0 || field.length > TEXT_MAX)
    throw invalid(`${name} : texte de 1 à ${TEXT_MAX} caractères attendu.`);
  return field;
}

/** Date réelle du calendrier au format AAAA-MM-JJ. */
function calendarDate(field: unknown): string {
  const match = typeof field === 'string' ? DATE.exec(field) : null;
  if (!match) throw invalid('birth_date : date AAAA-MM-JJ attendue.');
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  )
    throw invalid('birth_date : date AAAA-MM-JJ attendue.');
  return field as string;
}

export function parseProfileUpdate(raw: unknown): ProfileUpdate {
  const value = object(raw, ['birth_date', 'sex', 'city', 'district']);
  const birthDate = calendarDate(value.birth_date);
  const sex = value.sex;
  if (!SEXES.includes(sex as ProfileSex))
    throw invalid('sex : FEMALE, MALE ou UNDISCLOSED attendu.');
  // Avant 1900 : même code que la date future (contrat) ; la date future est refusée par la base
  // (CL083).
  if (birthDate < EARLIEST_BIRTH_DATE)
    throw new ProblemException('PROFILE_BIRTH_DATE_INVALID', { status: 422 });
  return {
    birthDate,
    sex: sex as ProfileSex,
    city: optionalText(value, 'city'),
    district: optionalText(value, 'district'),
  };
}

export function parsePhotoUpload(raw: unknown): PhotoUpload {
  const value = object(raw, ['media_type', 'data_base64']);
  const mediaType = value.media_type;
  if (mediaType !== 'image/jpeg' && mediaType !== 'image/png')
    throw new ProblemException('PROFILE_PHOTO_INVALID', { status: 422 });
  if (typeof value.data_base64 !== 'string')
    throw new ProblemException('PROFILE_PHOTO_INVALID', { status: 422 });
  return { mediaType, dataBase64: value.data_base64 };
}
