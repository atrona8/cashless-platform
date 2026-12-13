// Coffre de la photo du profil (mission K, WP05) : liaison au propriétaire, falsification, rotation.
import {
  ProfilePhotoVault,
  ProfileVaultError,
  type PhotoOwner,
} from '../../../../src/profile/vault/profile-photo-vault';

const ring = (entries: Record<string, number>, active: string) => ({
  profileKeyring: new Map(Object.entries(entries).map(([k, v]) => [k, Buffer.alloc(32, v)])),
  profileActiveKid: active,
});
const vault = (entries: Record<string, number> = { k1: 1 }, active = 'k1') =>
  new ProfilePhotoVault(ring(entries, active));

const OWNER: PhotoOwner = { type: 'CUSTOMER', id: 'c-1', operatorId: 'op-1' };
const CLEAR = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

const failure = (fn: () => unknown): ProfileVaultError => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ProfileVaultError);
    return error as ProfileVaultError;
  }
  throw new Error('échec attendu');
};

describe('ProfilePhotoVault', () => {
  it('aller-retour, format iv(12) ‖ chiffré ‖ tag(16)', () => {
    const v = vault();
    const sealed = v.seal(CLEAR, OWNER);
    expect(sealed.kid).toBe('k1');
    expect(sealed.ciphertext.length).toBe(12 + CLEAR.length + 16);
    expect(sealed.ciphertext.includes(CLEAR)).toBe(false);
    expect(v.open(sealed.ciphertext, sealed.kid, OWNER).equals(CLEAR)).toBe(true);
  });

  it('deux scellés du même clair diffèrent', () => {
    const v = vault();
    expect(v.seal(CLEAR, OWNER).ciphertext.equals(v.seal(CLEAR, OWNER).ciphertext)).toBe(false);
  });

  it('un octet changé (IV, chiffré, tag) fait échouer l’ouverture', () => {
    const v = vault();
    const { ciphertext, kid } = v.seal(CLEAR, OWNER);
    for (const index of [0, 12, ciphertext.length - 1]) {
      const tampered = Buffer.from(ciphertext);
      tampered[index] = tampered[index]! ^ 0x01;
      expect(failure(() => v.open(tampered, kid, OWNER)).code).toBe('PROFILE_VAULT_OPEN_FAILED');
    }
    expect(failure(() => v.open(ciphertext.subarray(0, 20), kid, OWNER)).code).toBe(
      'PROFILE_VAULT_OPEN_FAILED',
    );
  });

  it('un autre propriétaire (type, id, prestataire, plateforme) ne l’ouvre pas', () => {
    const v = vault();
    const { ciphertext, kid } = v.seal(CLEAR, OWNER);
    const others: PhotoOwner[] = [
      { ...OWNER, type: 'APP_USER' },
      { ...OWNER, id: 'c-2' },
      { ...OWNER, operatorId: 'op-2' },
      { ...OWNER, operatorId: null },
    ];
    for (const other of others)
      expect(failure(() => v.open(ciphertext, kid, other)).code).toBe('PROFILE_VAULT_OPEN_FAILED');
    const platform: PhotoOwner = { type: 'APP_USER', id: 'u-1', operatorId: null };
    const sealed = v.seal(CLEAR, platform);
    expect(v.open(sealed.ciphertext, sealed.kid, platform).equals(CLEAR)).toBe(true);
    expect(
      failure(() => v.open(sealed.ciphertext, sealed.kid, { ...platform, operatorId: 'op-1' }))
        .code,
    ).toBe('PROFILE_VAULT_OPEN_FAILED');
  });

  it('un autre kid : inconnu, ou connu mais autre clé', () => {
    const v = vault({ k1: 1, k2: 2 });
    const { ciphertext } = v.seal(CLEAR, OWNER);
    expect(failure(() => v.open(ciphertext, 'k9', OWNER)).code).toBe('PROFILE_VAULT_UNKNOWN_KID');
    expect(failure(() => v.open(ciphertext, 'k2', OWNER)).code).toBe('PROFILE_VAULT_OPEN_FAILED');
  });

  it('rotation à deux clés : l’ancienne photo reste lisible, la nouvelle utilise le kid actif', () => {
    const old = vault({ k1: 1 }).seal(CLEAR, OWNER);
    const rotated = vault({ k1: 1, k2: 2 }, 'k2');
    expect(rotated.open(old.ciphertext, old.kid, OWNER).equals(CLEAR)).toBe(true);
    expect(rotated.seal(CLEAR, OWNER).kid).toBe('k2');
  });

  it('configuration invalide : erreur nommée', () => {
    expect(failure(() => vault({ k1: 1 }, 'k2')).code).toBe('PROFILE_VAULT_CONFIG');
    expect(
      failure(
        () =>
          new ProfilePhotoVault({
            profileKeyring: new Map([['k1', Buffer.alloc(16)]]),
            profileActiveKid: 'k1',
          }),
      ).code,
    ).toBe('PROFILE_VAULT_CONFIG');
  });

  it('aucun message ni sérialisation ne cite clair, clé, kid ni taille', () => {
    const v = vault({ k1: 7 });
    const { ciphertext } = v.seal(CLEAR, OWNER);
    const errors = [
      failure(() => v.open(ciphertext, 'secret-kid', OWNER)),
      failure(() => v.open(ciphertext, 'k1', { ...OWNER, id: 'autre' })),
      failure(() => vault({ k1: 1 }, 'kid-actif-absent')),
    ];
    for (const error of errors) {
      const text = [error.message, String(error), JSON.stringify(error)].join('|');
      expect(text).toMatch(
        /^PROFILE_VAULT_[A-Z_]+(\|PROFILE_VAULT_[A-Z_]+|\|"PROFILE_VAULT_[A-Z_]+")*$/,
      );
      expect(text).not.toMatch(/secret-kid|kid-actif-absent|k1|\d/);
    }
    expect(JSON.stringify({ v })).toBe('{"v":"ProfilePhotoVault"}');
    expect(String(v)).toBe('ProfilePhotoVault');
  });
});
