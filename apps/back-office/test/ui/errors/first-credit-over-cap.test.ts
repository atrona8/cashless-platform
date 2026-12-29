// ADR-441, précision 8 : le refus « au-dessus du plafond anonyme » dit pourquoi dans les cinq
// langues, sur tout écran qui passe par le traitement d'erreur commun (frais, caution, réglage des
// frais de paiement, configuration PSP).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ApiFailure } from '@/lib/api/bff-client';
import { messageForFailure } from '@/lib/errors';
import { LOCALES } from '@/lib/i18n/locales';

const load = (l: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, `../../../src/i18n/errors.${l}.json`), 'utf8'),
  ) as Record<string, string>;

const refused = new ApiFailure({
  status: 422,
  code: 'VALIDATION_FAILED',
  reason: 'FIRST_CREDIT_OVER_CAP',
});

describe('FIRST_CREDIT_OVER_CAP', () => {
  it.each([...LOCALES])('%s : message propre, pas « vérifiez la saisie »', (l) => {
    const d = load(l);
    const message = messageForFailure(refused, (key: string) => d[key] ?? key);
    expect(message).toBe(d['errors.VALIDATION_FAILED.FIRST_CREDIT_OVER_CAP']);
    expect(message).not.toBe(d['errors.VALIDATION_FAILED']);
  });
});
