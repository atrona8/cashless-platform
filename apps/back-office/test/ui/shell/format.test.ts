import { formatDate, formatDateTime, formatMoney, formatUv } from '@/lib/format';

// Caractères attendus, écrits en échappements pour rester visibles :
// U+202F espace fine insécable (milliers en fr), U+00A0 espace insécable avant FCFA, U+2212 signe moins.
const NNBSP = ' ';
const NBSP = ' ';
const MINUS = '−';

describe('formats', () => {
  it('XOF : 0, 1 184 500 et −2 000 en français', () => {
    expect(formatMoney(0, 'XOF', 'fr')).toBe(`0${NBSP}FCFA`);
    expect(formatMoney(1184500, 'XOF', 'fr')).toBe(`1${NNBSP}184${NNBSP}500${NBSP}FCFA`);
    expect(formatMoney(-2000, 'XOF', 'fr')).toBe(`${MINUS}2${NNBSP}000${NBSP}FCFA`);
  });

  it('XOF en anglais : virgule des milliers, signe moins avant le nombre', () => {
    expect(formatMoney(0, 'XOF', 'en')).toBe(`0${NBSP}FCFA`);
    expect(formatMoney(1184500, 'XOF', 'en')).toBe(`1,184,500${NBSP}FCFA`);
    expect(formatMoney(-2000, 'XOF', 'en')).toBe(`${MINUS}2,000${NBSP}FCFA`);
  });

  it('montant de 10 chiffres', () => {
    expect(formatMoney(1234567890, 'XOF', 'fr')).toBe(
      `1${NNBSP}234${NNBSP}567${NNBSP}890${NBSP}FCFA`,
    );
    expect(formatMoney(1234567890, 'XOF', 'en')).toBe(`1,234,567,890${NBSP}FCFA`);
  });

  it('aucun tiret ASCII dans un montant négatif', () => {
    expect(formatMoney(-2000, 'XOF', 'fr')).not.toContain('-');
    expect(formatMoney(-12345, 'EUR', 'en')).not.toContain('-');
  });

  it('devise à deux décimales : unités mineures divisées par 100, signe U+2212', () => {
    expect(formatMoney(12345, 'EUR', 'en')).toContain('123.45');
    expect(formatMoney(-12345, 'EUR', 'en')).toBe(`${MINUS}€123.45`);
  });

  it('UV : signe moins U+2212 pour un négatif', () => {
    expect(formatUv(1500, 'fr')).toBe(`1${NNBSP}500${NBSP}UV`);
    expect(formatUv(0, 'en')).toBe(`0${NBSP}UV`);
    expect(formatUv(-1500, 'en')).toBe(`${MINUS}1,500${NBSP}UV`);
  });

  describe('dates (année courante figée au 6 décembre 2026)', () => {
    beforeAll(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-12-06T12:00:00Z'));
    });
    afterAll(() => {
      jest.useRealTimers();
    });

    it('année courante : sans année, heure sur 24 h, fuseau de l’événement', () => {
      expect(formatDateTime('2026-12-04T10:12:00Z', 'Africa/Dakar', 'fr')).toBe('4 déc., 10:12');
      expect(formatDateTime('2026-12-04T10:12:00Z', 'Africa/Dakar', 'en')).toBe('4 Dec, 10:12');
    });

    it('mois en lettres dans les cinq langues, portugais compris', () => {
      const at = (locale: 'fr' | 'en' | 'es' | 'it' | 'pt') =>
        formatDateTime('2026-03-02T05:00:00Z', 'Africa/Dakar', locale);
      expect([at('fr'), at('en'), at('es'), at('it')]).toEqual([
        '2 mars, 05:00',
        '2 Mar, 05:00',
        '2 mar, 05:00',
        '2 mar, 05:00',
      ]);
      expect(at('pt')).toMatch(/^2 mar\.?, 05:00$/);
    });

    it('autre année : année ajoutée', () => {
      expect(formatDateTime('2025-12-04T10:12:00Z', 'Africa/Dakar', 'fr')).toBe(
        '4 déc. 2025, 10:12',
      );
      expect(formatDateTime('2025-12-04T10:12:00Z', 'Africa/Dakar', 'en')).toBe(
        '4 Dec 2025, 10:12',
      );
    });

    it('23:30 UTC le 3/12 : 3 déc. à Dakar, 4 déc. à Paris (fuseau respecté)', () => {
      const iso = '2026-12-03T23:30:00Z';
      expect(formatDateTime(iso, 'Africa/Dakar', 'fr')).toBe('3 déc., 23:30');
      expect(formatDateTime(iso, 'Europe/Paris', 'fr')).toBe('4 déc., 00:30');
    });

    it('sans fuseau : celui du navigateur, avec son nom affiché', () => {
      expect(formatDateTime('2026-12-03T12:00:00Z', undefined, 'en')).toMatch(/[A-Z]{2,}|GMT|UTC/);
    });

    it('formatDate : date longue', () => {
      expect(formatDate('2026-12-04T10:12:00Z', 'Africa/Dakar', 'fr')).toBe('4 décembre 2026');
      expect(formatDate('2026-12-04T10:12:00Z', 'Africa/Dakar', 'en')).toBe('4 December 2026');
    });
  });
});
