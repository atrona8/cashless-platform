// Masquage du numéro du festivalier (WP03 ; FR-017) : indicatif, 2 chiffres, `•••`, 4 derniers par groupes de 2.
import { maskPhone } from '../../../src/operator-console/phone-mask';
import { safeAmount } from '../../../src/operator-console/safe-amount';

describe('maskPhone', () => {
  it.each([
    ['+221771234118', '+221 77 ••• 41 18'],
    ['+2250707123456', '+225 07 ••• 34 56'],
    ['+33612345678', '+33 61 ••• 56 78'],
    ['+14155552671', '+1 41 ••• 26 71'],
  ])('%s -> %s', (phone, masked) => {
    expect(maskPhone(phone)).toBe(masked);
  });

  it('ne laisse jamais le numéro entier : chiffres du milieu absents', () => {
    expect(maskPhone('+221771234118')).not.toContain('1234');
  });

  it('absent, vide ou mal formé : null ; trop court : indicatif seul', () => {
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone(undefined)).toBeNull();
    expect(maskPhone('')).toBeNull();
    expect(maskPhone('771234118')).toBeNull();
    expect(maskPhone('+221abc')).toBeNull();
    expect(maskPhone('+2211234')).toBe('+221 •••');
  });
});

describe('safeAmount', () => {
  it('rend un entier sûr, refuse au-delà de 2^53 - 1', () => {
    expect(safeAmount('0')).toBe(0);
    expect(safeAmount('9007199254740991')).toBe(9007199254740991);
    expect(() => safeAmount('9007199254740992')).toThrow();
  });
});
