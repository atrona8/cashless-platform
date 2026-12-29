// Corps et réponses du compte SMS (contrat : OperatorSmsAccount, OperatorSmsAccountUpdate, OperatorSmsAccountState).
// Validation stricte : champ inconnu ou hors bornes ⇒ `422 VALIDATION_FAILED` (jamais la valeur du secret).
import { ProblemException } from '../../errors/problem';
import type { Language } from '../../http/language';
import { SMS_PROVIDERS, type SmsProvider } from './sms-sender.port';

const SENDER = /^([A-Za-z0-9]{1,11}|\+[1-9][0-9]{6,14})$/;
const UPDATE_FIELDS = ['provider', 'sender_id', 'secret'] as const;

export interface SmsAccountInput {
  provider: SmsProvider;
  senderId: string;
  /** Absent : secret conservé. Jamais journalisé ni rendu. */
  secret: string | undefined;
}

export interface SmsAccountRow {
  provider: SmsProvider;
  sender_id: string;
  secret_set: boolean;
  secret_set_at: Date | null;
  active: boolean;
  config_version: number;
  last_test_at: Date | null;
  last_test_ok: boolean | null;
  last_test_failure_code: string | null;
  updated_at: Date;
}

export function rejectSms(language: Language, field: string, rule: string, limit: unknown): never {
  throw new ProblemException('VALIDATION_FAILED', {
    status: 422,
    detail:
      language === 'fr'
        ? `Valeur refusée pour ${field} (règle ${rule}).`
        : `Value rejected for ${field} (rule ${rule}).`,
    extensions: { violations: [{ field, rule, requested: null, limit, source: 'catalog' }] },
  });
}

const objectOf = (body: unknown): Record<string, unknown> | undefined =>
  body !== null && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : undefined;

export function parseSmsAccount(body: unknown, language: Language): SmsAccountInput {
  const o = objectOf(body);
  if (!o) return rejectSms(language, 'body', 'sms_account.object', 'object');
  for (const key of Object.keys(o))
    if (!(UPDATE_FIELDS as readonly string[]).includes(key))
      rejectSms(language, key, 'sms_account.unknown_field', UPDATE_FIELDS.join(', '));
  if (!SMS_PROVIDERS.includes(o.provider as SmsProvider))
    rejectSms(language, 'provider', 'sms_account.provider', SMS_PROVIDERS.join(', '));
  if (typeof o.sender_id !== 'string' || !SENDER.test(o.sender_id))
    rejectSms(language, 'sender_id', 'sms_account.sender_id', 16);
  if (
    o.secret !== undefined &&
    (typeof o.secret !== 'string' || o.secret.length < 1 || o.secret.length > 512)
  )
    rejectSms(language, 'secret', 'sms_account.secret', '1 to 512 characters');
  return {
    provider: o.provider as SmsProvider,
    senderId: o.sender_id,
    secret: o.secret as string | undefined,
  };
}

export function parseSmsAccountState(body: unknown, language: Language): { active: boolean } {
  const o = objectOf(body);
  if (!o) return rejectSms(language, 'body', 'sms_account.object', 'object');
  for (const key of Object.keys(o))
    if (key !== 'active') rejectSms(language, key, 'sms_account.unknown_field', 'active');
  if (typeof o.active !== 'boolean') rejectSms(language, 'active', 'sms_account.active', 'boolean');
  return { active: o.active };
}

/** Réponse du contrat : aucune propriété de secret (seulement `secret_set`). */
export function smsAccountDto(row: SmsAccountRow | undefined) {
  if (!row)
    return {
      configured: false,
      sms_mode: 'PLATFORM',
      provider: null,
      sender_id: null,
      secret_set: false,
      secret_set_at: null,
      active: false,
      last_test_at: null,
      last_test_ok: null,
      last_test_failure_code: null,
      updated_at: null,
    };
  return {
    configured: true,
    sms_mode: row.active ? 'OWN' : 'PLATFORM',
    provider: row.provider,
    sender_id: row.sender_id,
    secret_set: row.secret_set,
    secret_set_at: row.secret_set_at?.toISOString() ?? null,
    active: row.active,
    last_test_at: row.last_test_at?.toISOString() ?? null,
    last_test_ok: row.last_test_ok,
    last_test_failure_code: row.last_test_failure_code,
    updated_at: row.updated_at.toISOString(),
  };
}

/** `+221•••••••12` : indicatif et deux derniers chiffres. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, '');
  if (digits.length <= 6) return '•'.repeat(digits.length);
  return `${digits.slice(0, 4)}${'•'.repeat(digits.length - 6)}${digits.slice(-2)}`;
}
