// Textes du festivalier après une correction (mission RE ; FR-015, FR-021, NFR-005) : cinq langues,
// montants exacts, SMS de 160 caractères au plus, ni solde, ni nom, ni lien.
import {
  correctionNotice,
  correctionSms,
  correctionTemplateParts,
  formatAmount,
  pushAlert,
} from '../../../src/notifier/customer-messages';
import { SMS_MAX_LENGTH } from '../../../src/notifier/messages';

const source = (locale: string, new_amount: bigint | null = 10_000n) => ({
  event_name: 'Festival du Lac',
  old_amount: 100_000n,
  new_amount,
  currency: 'XOF',
  minor_units: 0,
  locale,
});

const LANGUAGES = [
  ['fr', 'Recharge corrigée', '100 000 FCFA', 'corrigée à 10 000 FCFA', 'annulée'],
  ['en', 'Top-up corrected', '100,000 FCFA', 'corrected to 10,000 FCFA', 'cancelled'],
  ['es', 'Recarga corregida', '100.000 FCFA', 'corregida a 10.000 FCFA', 'anulada'],
  ['it', 'Ricarica corretta', '100.000 FCFA', 'corretta a 10.000 FCFA', 'annullata'],
  ['pt', 'Carregamento corrigido', '100 000 FCFA', 'corrigido para 10 000 FCFA', 'anulado'],
] as const;

describe('textes de la correction d’une recharge', () => {
  it.each(LANGUAGES)(
    '%s : événement, ancien et nouveau montants, rien d’autre',
    (locale, title, old, corrected, cancelled) => {
      const notice = correctionNotice(source(locale));
      expect(notice.title).toBe(title);
      expect(correctionTemplateParts(source(locale))).toEqual({
        eventName: 'Festival du Lac',
        oldAmount: old,
        outcome: corrected,
      });
      expect(correctionTemplateParts(source(locale, null)).outcome).toBe(cancelled);
      for (const text of [notice.body, correctionSms(source(locale))]) {
        expect(text).toContain('Festival du Lac');
        expect(text).toContain(old);
        expect(text).toContain(corrected);
        // Ces deux montants seulement : aucun solde.
        expect(text.match(/FCFA/g)).toHaveLength(2);
        expect(text).not.toMatch(/https?:|www\./);
      }
      expect(correctionSms(source(locale, null)).match(/FCFA/g)).toHaveLength(1);
    },
  );

  it.each(LANGUAGES)('%s : l’alerte ne porte ni montant ni événement', (locale) => {
    const alert = pushAlert(locale);
    expect(`${alert.title} ${alert.body}`).not.toMatch(/\d|FCFA|Festival/);
    if (locale !== 'fr') expect(alert.body).not.toBe(pushAlert('fr').body);
  });

  it.each(LANGUAGES)(
    '%s : le SMS garde les montants, quel que soit le nom',
    (locale, _t, old, c) => {
      for (const event_name of ['É'.repeat(400), 'Nom\r\nautre ligne'])
        for (const text of [correctionSms({ ...source(locale), event_name })]) {
          expect([...text].length).toBeLessThanOrEqual(SMS_MAX_LENGTH);
          expect(text).toContain(old);
          expect(text).toContain(c);
          expect(text).not.toMatch(/[\r\n]/);
        }
    },
  );

  it('décimales de la devise, en arithmétique entière ; langue inconnue : français', () => {
    expect(formatAmount(123_456_789n, 'EUR', 2, 'fr')).toBe('1 234 567,89 EUR');
    expect(formatAmount(5n, 'EUR', 2, 'en')).toBe('0.05 EUR');
    expect(formatAmount(9_007_199_254_740_993n, 'XOF', 0, 'it')).toBe('9.007.199.254.740.993 FCFA');
    expect(correctionNotice(source('xx')).title).toBe('Recharge corrigée');
  });
});
