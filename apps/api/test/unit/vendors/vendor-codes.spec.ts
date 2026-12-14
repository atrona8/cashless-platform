// Code d'activation du vendeur (mission E, WP09 ; NFR-002) : empreinte liée au vendeur, comparaison à temps
// constant, clé dédiée refusée en production si absente, de test ou égale à un autre secret HMAC.
import {
  generateVendorCode,
  sameCodeHash,
  TEST_VENDOR_CODE_HMAC_KEY,
  vendorCodeHash,
  vendorCodeKey,
} from '../../../src/vendors/vendor-codes';

const V1 = '5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b';
const V2 = '0d1e2f3a-4b5c-4d6e-8f7a-8b9c0d1e2f3a';
const KEY = Buffer.alloc(32, 7);
const HEX = KEY.toString('hex');

describe('empreinte du code du vendeur', () => {
  it('liée au vendeur : même code, deux vendeurs, deux empreintes de 64 hexadécimaux', () => {
    const a = vendorCodeHash(V1, '12345678', KEY);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(vendorCodeHash(V2, '12345678', KEY)).not.toBe(a);
    expect(vendorCodeHash(V1.toUpperCase(), '12345678', KEY)).toBe(a);
  });
  it('formes refusées avant tout calcul', () => {
    expect(() => vendorCodeHash(V1, '1234567', KEY)).toThrow();
    expect(() => vendorCodeHash('x', '12345678', KEY)).toThrow();
    expect(() => vendorCodeHash(V1, '12345678', Buffer.alloc(8))).toThrow();
  });
  it('comparaison : égale, différente, longueur différente sans exception', () => {
    const a = vendorCodeHash(V1, '12345678', KEY);
    expect(sameCodeHash(a, a)).toBe(true);
    expect(sameCodeHash(a, vendorCodeHash(V1, '12345679', KEY))).toBe(false);
    expect(sameCodeHash(a, 'ab')).toBe(false);
  });
  it('code tiré : 8 chiffres', () => {
    for (let i = 0; i < 50; i += 1) expect(generateVendorCode()).toMatch(/^[0-9]{8}$/);
  });
});

describe('VENDOR_CODE_HMAC_KEY en production', () => {
  it('absente : refus en production, clé de test hors production', () => {
    expect(() => vendorCodeKey({}, true)).toThrow(/VENDOR_CODE_HMAC_KEY/);
    expect(vendorCodeKey({}, false)).toBe(TEST_VENDOR_CODE_HMAC_KEY);
  });
  it('trop courte, clé de test, égale à un autre secret (CASHIER_CODE_HMAC_KEY compris) : refus', () => {
    expect(() => vendorCodeKey({ VENDOR_CODE_HMAC_KEY: 'abcd' }, true)).toThrow();
    expect(() =>
      vendorCodeKey({ VENDOR_CODE_HMAC_KEY: TEST_VENDOR_CODE_HMAC_KEY.toString('hex') }, true),
    ).toThrow(/test/);
    expect(() =>
      vendorCodeKey({ VENDOR_CODE_HMAC_KEY: HEX, CASHIER_CODE_HMAC_KEY: HEX }, true),
    ).toThrow(/CASHIER_CODE_HMAC_KEY/);
    expect(vendorCodeKey({ VENDOR_CODE_HMAC_KEY: HEX }, true).equals(KEY)).toBe(true);
  });
});
