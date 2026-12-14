// Règles du PIN (mission E, WP07 ; research R-19) : liste figée, suites, répétitions, tirage.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertStrongPin, drawPin, isWeakPin, WEAK_PINS } from '../../../src/common/pin-rules';
import { PIN_PATTERN } from '../../../src/common/pin-pattern';
import { ProblemException } from '../../../src/errors/problem';

const code = (fn: () => void): string | undefined => {
  try {
    fn();
  } catch (error) {
    return error instanceof ProblemException ? error.code : 'AUTRE';
  }
  return undefined;
};

describe('pin-rules', () => {
  it('la liste fermée est figée (au moins 20 codes, tous valides, sans doublon)', () => {
    expect(WEAK_PINS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(WEAK_PINS).size).toBe(WEAK_PINS.length);
    for (const pin of WEAK_PINS) expect(pin).toMatch(PIN_PATTERN);
    expect([...WEAK_PINS]).toMatchInlineSnapshot(`
[
  "123456",
  "654321",
  "000000",
  "111111",
  "222222",
  "333333",
  "444444",
  "555555",
  "666666",
  "777777",
  "888888",
  "999999",
  "012345",
  "234567",
  "345678",
  "456789",
  "567890",
  "098765",
  "123123",
  "121212",
  "112233",
  "123321",
  "159753",
  "696969",
  "101010",
  "000001",
  "111222",
  "123654",
]
`);
  });

  it('refuse 123456, les répétitions, les suites et la liste, en 422 PIN_TOO_WEAK sans écho', () => {
    for (const pin of [
      '123456',
      '000000',
      '777777',
      '654321',
      '345678',
      '987654',
      '890123',
      ...WEAK_PINS,
    ]) {
      let error: unknown;
      try {
        assertStrongPin(pin);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(ProblemException);
      expect((error as ProblemException).code).toBe('PIN_TOO_WEAK');
      expect((error as ProblemException).status).toBe(422);
      expect(
        JSON.stringify([(error as ProblemException).detail, (error as Error).message]),
      ).not.toContain(pin);
    }
  });

  it('accepte un PIN qui n’est ni une suite ni dans la liste', () => {
    for (const pin of ['314159', '271828', '480192', '135792'])
      expect(code(() => assertStrongPin(pin))).toBeUndefined();
  });

  it('un PIN mal formé lève VALIDATION_FAILED (422), jamais PIN_TOO_WEAK', () => {
    for (const pin of ['12345', '1234567', 'abcdef', '12 456', ''])
      expect(code(() => assertStrongPin(pin))).toBe('VALIDATION_FAILED');
    expect(code(() => assertStrongPin(undefined as unknown as string))).toBe('VALIDATION_FAILED');
  });

  it('10 000 tirages : tous valides et forts', () => {
    for (let i = 0; i < 10_000; i += 1) {
      const pin = drawPin();
      expect(pin).toMatch(PIN_PATTERN);
      expect(isWeakPin(pin)).toBe(false);
    }
  });

  it('le module est neutre : ni argon2, ni Math.random', () => {
    const source = readFileSync(join(__dirname, '../../../src/common/pin-rules.ts'), 'utf8');
    const stripped = source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(stripped).not.toMatch(/argon2|Math\.random/);
  });
});
