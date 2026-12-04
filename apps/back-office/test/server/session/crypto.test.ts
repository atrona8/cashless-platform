import { randomBytes } from 'node:crypto';
import { hashId, openTokens, sealTokens } from '@/server/session/crypto';

const k1 = { id: 'k1', key: randomBytes(32) };
const k2 = { id: 'k2', key: randomBytes(32) };
const aad = hashId('session-a');
const payload = { accessToken: 'AT-SECRET', refreshToken: 'RT-SECRET', accessTokenExpiresAt: 42 };

describe('chiffrement des jetons de session', () => {
  it('aller-retour avec la clé et les données associées', () => {
    expect(openTokens(sealTokens(payload, aad, k1), 'k1', aad, [k1])).toEqual(payload);
  });

  it('format iv(12) | tag(16) | chiffré ; aucun jeton en clair ; IV différent à chaque écriture', () => {
    const a = sealTokens(payload, aad, k1);
    const b = sealTokens(payload, aad, k1);
    expect(a.subarray(0, 12).equals(b.subarray(0, 12))).toBe(false);
    expect(a.length).toBeGreaterThan(28);
    expect(a.toString('latin1')).not.toContain('AT-SECRET');
    expect(a.toString('base64')).not.toContain('AT-SECRET');
  });

  it('un blob recollé sur une autre session (autre AAD) est refusé', () => {
    const blob = sealTokens(payload, aad, k1);
    expect(() => openTokens(blob, 'k1', hashId('session-b'), [k1])).toThrow();
  });

  it('blob altéré, tronqué, clé inconnue ou mauvaise clé : exception sans donnée sensible', () => {
    const blob = sealTokens(payload, aad, k1);
    const flipped = Buffer.from(blob);
    flipped[flipped.length - 1] = (flipped[flipped.length - 1] ?? 0) ^ 1;
    const tag = Buffer.from(blob);
    tag[14] = (tag[14] ?? 0) ^ 1;
    for (const bad of [flipped, tag, blob.subarray(0, 20), Buffer.alloc(0)]) {
      expect(() => openTokens(bad, 'k1', aad, [k1])).toThrow();
    }
    expect(() => openTokens(blob, 'k9', aad, [k1])).toThrow(/inconnue/);
    expect(() => openTokens(blob, 'k1', aad, [{ id: 'k1', key: randomBytes(32) }])).toThrow();
    for (const run of [
      () => openTokens(flipped, 'k1', aad, [k1]),
      () => openTokens(blob, 'k9', aad, [k1]),
    ]) {
      try {
        run();
      } catch (e) {
        const msg = (e as Error).message;
        expect(msg).not.toContain('SECRET');
        expect(msg).not.toContain(k1.key.toString('base64'));
      }
    }
  });

  it('rotation : la clé nommée par keyId déchiffre, parmi plusieurs', () => {
    const old = sealTokens(payload, aad, k1);
    expect(openTokens(old, 'k1', aad, [k2, k1])).toEqual(payload);
    expect(openTokens(sealTokens(payload, aad, k2), 'k2', aad, [k2, k1])).toEqual(payload);
  });

  it("hashId : SHA-256 de l'identifiant (32 octets, déterministe, distinct)", () => {
    expect(hashId('x')).toHaveLength(32);
    expect(hashId('x').equals(hashId('x'))).toBe(true);
    expect(hashId('x').equals(hashId('y'))).toBe(false);
    expect(hashId('abc').toString('hex')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
