// Corps des quatre routes de téléphone vérifié (contrat `PhoneChangeRequest`,
// `PhoneChallengeConfirm`). Refus en `422 VALIDATION_FAILED` ; le détail ne reprend jamais la
// valeur reçue (un numéro ne va dans aucune réponse d'erreur).
import type { OtpChannel } from '../../customer-auth/otp-sender';
import { ProblemException } from '../../errors/problem';

const invalid = (detail: string) =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });
const PHONE = /^\+[1-9][0-9]{6,14}$/;
const CODE = /^[0-9]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function body(raw: unknown, allowed: string[]): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw invalid('Corps JSON attendu.');
  const unknown = Object.keys(raw).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) throw invalid(`${unknown.join(', ')} : champ inconnu.`);
  return raw as Record<string, unknown>;
}

export function parsePhoneChangeRequest(raw: unknown): { phone: string; channel: OtpChannel } {
  const value = body(raw, ['phone', 'channel']);
  if (typeof value.phone !== 'string' || !PHONE.test(value.phone))
    throw invalid('phone : numéro au format E.164 attendu.');
  const channel = value.channel ?? 'AUTO';
  if (channel !== 'AUTO' && channel !== 'SMS' && channel !== 'WHATSAPP')
    throw invalid('channel : AUTO, SMS ou WHATSAPP attendu.');
  return { phone: value.phone, channel };
}

/** `challenge_id` : l'identifiant du défi, avec ou sans le préfixe `otp_` de la connexion. */
export function parsePhoneConfirm(raw: unknown): { challengeId: string; code: string } {
  const value = body(raw, ['challenge_id', 'code']);
  const id = typeof value.challenge_id === 'string' ? value.challenge_id.replace(/^otp_/, '') : '';
  if (!UUID.test(id)) throw invalid('challenge_id : identifiant attendu.');
  if (typeof value.code !== 'string' || !CODE.test(value.code))
    throw invalid('code : 6 chiffres attendus.');
  return { challengeId: id.toLowerCase(), code: value.code };
}
