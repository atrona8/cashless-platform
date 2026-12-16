// FR-011 : `APP_USE_NOT_ALLOWED` a un message dans les cinq langues, que le code arrive seul ou comme motif d'un
// refus de validation ; le traitement d'erreur commun l'affiche.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ApiFailure } from '@/lib/api/bff-client';
import { messageForFailure } from '@/lib/errors';
import { LOCALES } from '@/lib/i18n/locales';

const load = (l: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../../src/i18n/errors.${l}.json`), 'utf8'),
  ) as Record<string, string>;

describe('APP_USE_NOT_ALLOWED', () => {
  it.each([...LOCALES])('%s : message non vide pour le code et pour le motif', (l) => {
    const d = load(l);
    expect(d['errors.APP_USE_NOT_ALLOWED']?.trim()).toBeTruthy();
    expect(d['errors.VALIDATION_FAILED.APP_USE_NOT_ALLOWED']?.trim()).toBeTruthy();
  });

  it('le message français dit que l’application n’est pas autorisée pour l’opération', () => {
    const fr = load('fr');
    const t = (key: string) => fr[key] ?? key;
    const msg = "Cette application n'est pas autorisée pour cette opération.";
    expect(messageForFailure(new ApiFailure({ status: 422, code: 'APP_USE_NOT_ALLOWED' }), t)).toBe(
      msg,
    );
    const asReason = new ApiFailure({
      status: 422,
      code: 'VALIDATION_FAILED',
      reason: 'APP_USE_NOT_ALLOWED',
    });
    expect(messageForFailure(asReason, t)).toBe(msg);
  });
});
