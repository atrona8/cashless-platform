import { ApiFailure } from '@/lib/api/bff-client';
import { messageForFailure } from '@/lib/errors';
import { translate, type Messages } from '@/lib/i18n';
import commonFr from '@/i18n/errors.fr.json';
import commonEn from '@/i18n/errors.en.json';

const MESSAGES: Messages = { fr: commonFr, en: commonEn };
const tFr = (k: string, v?: Record<string, string | number>) => translate(MESSAGES, 'fr', k, v);
const tEn = (k: string, v?: Record<string, string | number>) => translate(MESSAGES, 'en', k, v);

describe('messageForFailure', () => {
  it('code connu', () => {
    expect(messageForFailure(new ApiFailure({ status: 404, code: 'NOT_FOUND' }), tFr)).toMatch(
      /introuvable/,
    );
  });

  it('raison : message dédié, sinon celui du code', () => {
    const f = new ApiFailure({
      status: 422,
      code: 'VALIDATION_FAILED',
      reason: 'ANOMALY_KIND_NOT_CLASSIFIABLE',
    });
    expect(messageForFailure(f, tEn)).toMatch(/cannot be classified/);
    const other = new ApiFailure({ status: 422, code: 'VALIDATION_FAILED', reason: 'AUTRE' });
    expect(messageForFailure(other, tEn)).toMatch(/invalid/);
  });

  it('code inconnu : message générique avec le code', () => {
    expect(messageForFailure(new ApiFailure({ status: 500, code: 'ZZZ_INCONNU' }), tFr)).toBe(
      'Erreur ZZZ_INCONNU',
    );
  });

  it('RATE_LIMITED : délai de Retry-After', () => {
    const f = new ApiFailure({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 12 });
    expect(messageForFailure(f, tFr)).toContain('12 s');
    expect(messageForFailure(new ApiFailure({ status: 429, code: 'RATE_LIMITED' }), tFr)).toMatch(
      /quelques instants/,
    );
  });
});
