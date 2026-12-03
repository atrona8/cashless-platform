import type { ApiFailure } from '@/lib/api/bff-client';
import type { TFunction } from '@/lib/i18n';

/**
 * Message lisible pour un échec : `errors.<code>.<reason>`, puis `errors.<code>`, sinon générique avec le
 * code. `t` rend la clé elle-même quand elle manque.
 */
export function messageForFailure(f: ApiFailure, t: TFunction): string {
  const tryKey = (key: string, vars?: Record<string, string | number>): string | undefined => {
    const r = t(key, vars);
    return r === key ? undefined : r;
  };
  if (f.reason) {
    const specific = tryKey(`errors.${f.code}.${f.reason}`);
    if (specific) return specific;
  }
  if (f.code === 'RATE_LIMITED') {
    const withDelay =
      f.retryAfterSeconds !== undefined
        ? tryKey('errors.RATE_LIMITED', { s: f.retryAfterSeconds })
        : tryKey('errors.RATE_LIMITED_NO_DELAY');
    if (withDelay) return withDelay;
  }
  return tryKey(`errors.${f.code}`) ?? t('errors.generic', { code: f.code });
}
