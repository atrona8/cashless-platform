import { generateKeyPairSync, sign as cryptoSign, verify as cryptoVerify } from 'node:crypto';
import { derToJose, joseToDer } from '../../../src/device-keys/ecdsa-der';

const pad = (bytes: number[], to = 32): number[] => [...Array(to - bytes.length).fill(0), ...bytes];
/** DER à la main : `parts` = [tag, longueur, ...octets] concaténés. */
const der = (...parts: number[][]): Buffer => {
  const body = parts.flat();
  return Buffer.from([0x30, body.length, ...body]);
};
const int = (bytes: number[]): number[] => [0x02, bytes.length, ...bytes];
const ones = (n: number, value = 0x11): number[] => Array(n).fill(value);

describe('ecdsa-der : derToJose', () => {
  it('composantes de 31, 32 et 33 octets (0x00 de signe)', () => {
    const r31 = ones(31);
    const s32 = ones(32, 0x22);
    expect(derToJose(der(int(r31), int(s32)))).toEqual(Buffer.from([...pad(r31), ...s32]));
    const r33 = [0x00, 0xff, ...ones(31, 0xaa)];
    const s33 = [0x00, 0x80, ...ones(31, 0xbb)];
    expect(derToJose(der(int(r33), int(s33)))).toEqual(
      Buffer.from([...r33.slice(1), ...s33.slice(1)]),
    );
  });

  it('aller-retour sur 1 000 signatures réelles, comparées à ieee-p1363', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    for (let i = 0; i < 1000; i += 1) {
      const message = Buffer.from(`message ${i}`);
      const derSig = cryptoSign('sha256', message, { key: privateKey, dsaEncoding: 'der' });
      const raw = derToJose(derSig);
      expect(raw).toHaveLength(64);
      expect(
        cryptoVerify('sha256', message, { key: publicKey, dsaEncoding: 'ieee-p1363' }, raw),
      ).toBe(true);
      expect(joseToDer(raw)).toEqual(derSig);
    }
  });

  it('rend une copie : modifier le résultat ne touche pas l’entrée', () => {
    const input = der(int(ones(32)), int(ones(32, 0x22)));
    const copy = Buffer.from(input);
    derToJose(input).fill(0);
    expect(input).toEqual(copy);
  });

  const valid = (): number[][] => [int(ones(32)), int(ones(32, 0x22))];
  const refused: Array<[string, () => Uint8Array]> = [
    ['entier négatif', () => der(int([0x80, ...ones(31)]), valid()[1]!)],
    ['zéro de tête superflu', () => der(int([0x00, 0x7f, ...ones(30)]), valid()[1]!)],
    ['composante nulle (r)', () => der(int([0x00]), valid()[1]!)],
    ['composante nulle (s)', () => der(valid()[0]!, int([0x00]))],
    ['entier de longueur nulle', () => der([0x02, 0x00], valid()[1]!)],
    ['34 octets utiles', () => der(int([0x00, 0x80, ...ones(32)]), valid()[1]!)],
    ['33 octets sans 0x00 de signe', () => der(int([0x01, ...ones(32)]), valid()[1]!)],
    [
      'longueur d’entier 0x81',
      () => Buffer.from([0x30, 0x46, 0x02, 0x81, 0x20, ...ones(32), ...valid()[1]!]),
    ],
    ['longueur de séquence 0x81', () => Buffer.from([0x30, 0x81, 0x44, ...valid().flat()])],
    ['octets en trop', () => Buffer.from([0x30, 0x45, ...valid().flat(), 0x00])],
    ['séquence tronquée', () => der(...valid()).subarray(0, 40)],
    ['mauvais tag de séquence', () => Buffer.from([0x31, 0x44, ...valid().flat()])],
    ['mauvais tag d’entier (r)', () => der([0x03, 32, ...ones(32)], valid()[1]!)],
    ['mauvais tag d’entier (s)', () => der(valid()[0]!, [0x03, 32, ...ones(32)])],
    ['longueur de séquence trop grande', () => Buffer.from([0x30, 0x50, ...valid().flat()])],
    ['longueur de séquence trop petite', () => Buffer.from([0x30, 0x40, ...valid().flat()])],
    ['entrée vide', () => Buffer.alloc(0)],
    [
      'r déborde sur s',
      () =>
        der(
          int(ones(32)).map((b, i) => (i === 1 ? 40 : b)),
          valid()[1]!,
        ),
    ],
  ];
  it.each(refused)('refuse : %s', (_name, build) => {
    expect(() => derToJose(build())).toThrow(/Signature ECDSA DER refusée/);
  });

  it('le message d’erreur ne contient aucun octet de la signature', () => {
    try {
      derToJose(der(int([0x80, ...ones(31, 0xab)]), valid()[1]!));
      throw new Error('devait refuser');
    } catch (error) {
      expect((error as Error).message).not.toMatch(/ab|0xab|171/i);
    }
  });
});

describe('ecdsa-der : ordre n de P-256', () => {
  const n = Buffer.from('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551', 'hex');
  const minus1 = Buffer.from(n);
  minus1[31]! -= 1;
  const plus1 = Buffer.from(n);
  plus1[31]! += 1;
  const one = Buffer.concat([Buffer.alloc(31), Buffer.from([1])]);
  /** DER canonique d'après les octets (indépendant de `joseToDer`). */
  const canonical = (value: Buffer): number[] => {
    let body = [...value];
    while (body.length > 1 && body[0] === 0) body = body.slice(1);
    if (body[0]! >= 0x80) body = [0, ...body];
    return int(body);
  };
  const sig = (r: Buffer, s: Buffer): Buffer => der(canonical(r), canonical(s));

  it('accepte n-1 et refuse n, n+1 et 2^256-1 pour r comme pour s', () => {
    expect(derToJose(sig(minus1, one))).toEqual(Buffer.concat([minus1, one]));
    expect(derToJose(sig(one, minus1))).toEqual(Buffer.concat([one, minus1]));
    const max = Buffer.alloc(32, 0xff);
    for (const bad of [n, plus1, max]) {
      expect(() => derToJose(sig(bad, one))).toThrow(/ordre du groupe/);
      expect(() => derToJose(sig(one, bad))).toThrow(/ordre du groupe/);
    }
  });
});

describe('ecdsa-der : joseToDer', () => {
  it('encodage canonique minimal : zéros de tête retirés, 0x00 de signe ajouté', () => {
    const raw = Buffer.from([...pad([0x01, 0x02]), ...pad([0x80, ...ones(31, 0x05)], 32)]);
    expect(joseToDer(raw)).toEqual(
      Buffer.from([0x30, 0x27, 0x02, 0x02, 0x01, 0x02, 0x02, 0x21, 0x00, 0x80, ...ones(31, 0x05)]),
    );
  });

  it('refuse une taille autre que 64 octets', () => {
    expect(() => joseToDer(Buffer.alloc(63, 1))).toThrow(/64 octets/);
    expect(() => joseToDer(Buffer.alloc(65, 1))).toThrow(/64 octets/);
  });

  it('refuse r nul ou s nul', () => {
    expect(() => joseToDer(Buffer.concat([Buffer.alloc(32), Buffer.alloc(32, 1)]))).toThrow(
      /nulle/,
    );
    expect(() => joseToDer(Buffer.concat([Buffer.alloc(32, 1), Buffer.alloc(32)]))).toThrow(
      /nulle/,
    );
  });
});
