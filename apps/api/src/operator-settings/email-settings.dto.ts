// Corps et réponse du compte d'envoi (contrat : OperatorEmailSettings, OperatorEmailSettingsUpdate). Validation
// stricte : champ inconnu ou hors bornes ⇒ `422 VALIDATION_FAILED` avec `violations[]` (jamais la valeur du mot
// de passe : `requested` du mot de passe reste nul).
import { ProblemException } from '../errors/problem';
import type { Language } from '../http/language';

export const SMTP_PORTS = [25, 465, 587, 2525] as const;
const HOSTNAME =
  /^(?=.{1,253}$)[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const EMAIL = /^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/;
const FIELDS = [
  'from_address',
  'display_name',
  'smtp_host',
  'smtp_port',
  'smtp_username',
  'password',
] as const;

export interface EmailSettingsInput {
  fromAddress: string;
  displayName: string;
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  /** Absent : mot de passe conservé. Jamais journalisé ni rendu. */
  password: string | undefined;
}

export interface EmailSettingsRow {
  from_address: string;
  display_name: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  password_set: boolean;
  password_set_at: Date | null;
  last_test_at: Date | null;
  last_test_ok: boolean | null;
  last_test_failure_code: string | null;
  updated_at: Date;
}

interface Violation {
  field: string;
  rule: string;
  requested: unknown;
  limit: unknown;
  source: string;
}

export function parseEmailSettings(body: unknown, language: Language): EmailSettingsInput {
  const violations: Violation[] = [];
  const bad = (field: string, rule: string, limit: unknown, requested: unknown = null): void => {
    violations.push({ field, rule, requested, limit, source: 'catalog' });
  };
  const o =
    body !== null && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  if (!o) {
    bad('body', 'email_settings.object', 'object');
  } else {
    for (const key of Object.keys(o))
      if (!(FIELDS as readonly string[]).includes(key))
        bad(key, 'email_settings.unknown_field', FIELDS.join(', '));
    const str = (f: string, max: number, ok: (s: string) => boolean, rule: string): string => {
      const v = o[f];
      if (typeof v !== 'string' || v.length < 1 || v.length > max || !ok(v)) {
        bad(f, rule, max);
        return '';
      }
      return v;
    };
    str('from_address', 254, (s) => EMAIL.test(s), 'email_settings.from_address');
    const name = o.display_name;
    if (typeof name !== 'string' || name.length > 100 || /[\r\n]/.test(name))
      bad('display_name', 'email_settings.display_name', 100);
    str('smtp_host', 253, (s) => HOSTNAME.test(s), 'email_settings.smtp_host');
    if (!SMTP_PORTS.includes(o.smtp_port as (typeof SMTP_PORTS)[number]))
      bad('smtp_port', 'email_settings.smtp_port', SMTP_PORTS.join(', '), o.smtp_port ?? null);
    str('smtp_username', 254, () => true, 'email_settings.smtp_username');
    if (
      o.password !== undefined &&
      (typeof o.password !== 'string' || o.password.length < 1 || o.password.length > 256)
    )
      bad('password', 'email_settings.password', '1 to 256 characters');
  }
  if (violations.length > 0 || !o) {
    const first = violations[0]!;
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail:
        language === 'fr'
          ? `Valeur refusée pour ${first.field} (règle ${first.rule}).`
          : `Value rejected for ${first.field} (rule ${first.rule}).`,
      extensions: { violations },
    });
  }
  return {
    fromAddress: o.from_address as string,
    displayName: o.display_name as string,
    smtpHost: o.smtp_host as string,
    smtpPort: o.smtp_port as number,
    smtpUsername: o.smtp_username as string,
    password: o.password as string | undefined,
  };
}

/** Réponse du contrat : aucune propriété de mot de passe (seulement `password_set`). */
export function emailSettingsDto(row: EmailSettingsRow) {
  return {
    from_address: row.from_address,
    display_name: row.display_name,
    smtp_host: row.smtp_host,
    smtp_port: row.smtp_port,
    smtp_username: row.smtp_username,
    password_set: row.password_set,
    password_set_at: row.password_set_at?.toISOString() ?? null,
    last_test:
      row.last_test_at && row.last_test_ok !== null
        ? {
            tested_at: row.last_test_at.toISOString(),
            ok: row.last_test_ok,
            failure_code: row.last_test_failure_code,
          }
        : null,
    updated_at: row.updated_at.toISOString(),
  };
}
