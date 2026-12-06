// Entier strict du relais (key_index, 0 à 65535) : chiffres seuls, sans signe, zéro de tête, espace ni notation
// décimale ou exponentielle. Un paramètre non déclaré entier reste un UUID.
import { BFF_OPERATIONS } from '@/server/bff/operations';
import { validatePathValues } from '@/server/bff/validate';

const OPERATOR = '11111111-1111-4111-8111-111111111111';
const run = (name: 'getTagKey' | 'requestDekRotation' | 'requestTagKeyRetirement', index: string) =>
  validatePathValues(
    BFF_OPERATIONS[name],
    new URLSearchParams({ operator_id: OPERATOR, key_index: index }),
  );

describe('key_index : entier strict de 0 à 65535', () => {
  it.each(['0', '1', '42', '65535', '9999', '10000'])('accepte %j', (v) => {
    for (const n of ['getTagKey', 'requestDekRotation', 'requestTagKeyRetirement'] as const) {
      expect(run(n, v)).toEqual({ ok: true, value: { operator_id: OPERATOR, key_index: v } });
    }
  });

  it.each([
    '65536',
    '99999',
    '100000',
    '-1',
    '+1',
    '01',
    '00',
    '1e3',
    ' 1',
    '1 ',
    '1.0',
    '0x10',
    'abc',
    '',
    '١٢',
    '1\n',
  ])('refuse %j', (v) => {
    for (const n of ['getTagKey', 'requestDekRotation', 'requestTagKeyRetirement'] as const) {
      expect(run(n, v).ok).toBe(false);
    }
  });

  it('refuse un key_index absent', () => {
    const r = validatePathValues(
      BFF_OPERATIONS.getTagKey,
      new URLSearchParams({ operator_id: OPERATOR }),
    );
    expect(r.ok).toBe(false);
  });

  it('un paramètre non déclaré entier reste un UUID (operator_id)', () => {
    const r = validatePathValues(
      BFF_OPERATIONS.getTagKey,
      new URLSearchParams({ operator_id: '12', key_index: '3' }),
    );
    expect(r.ok).toBe(false);
  });
});
