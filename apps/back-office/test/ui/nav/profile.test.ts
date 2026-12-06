import { SPACE_STORAGE_KEY, pickSpace, profileOf, spacesOf, type StaffAssignment } from '@/lib/nav';

const a = (role: string, scope_id: string | null = 'op-1', scope_type = 'OPERATOR') =>
  ({ role, scope_type, scope_id }) as StaffAssignment;

describe('profil et espaces (R-04)', () => {
  it.each([
    ['PLATFORM_ADMIN', 'PLT'],
    ['OPERATOR_ADMIN', 'OPE'],
    ['ORGANIZER_ADMIN', 'ORG'],
    ['SUPERVISOR', 'SUP'],
    ['MERCHANT_ADMIN', 'MCH'],
    ['CASHIER', 'STAFF'],
    ['PERSONALIZER', 'STAFF'],
  ])('le rôle %s donne le profil %s', (role, profile) => {
    expect(profileOf(role)).toBe(profile);
    expect(spacesOf([a(role)]).map((s) => s.profile)).toEqual([profile]);
  });

  it('un rôle sans coque ne donne aucun espace', () => {
    expect(profileOf('CUSTOMER')).toBeUndefined();
    expect(spacesOf([a('CUSTOMER')])).toEqual([]);
  });

  it('aucun rôle : liste vide, et pickSpace donne undefined', () => {
    expect(spacesOf([])).toEqual([]);
    expect(pickSpace([], null)).toBeUndefined();
    expect(pickSpace([], 'ORG:x')).toBeUndefined();
  });

  it('ordre PLT, OPE, ORG, SUP, MCH, STAFF quel que soit l’ordre des attributions', () => {
    const spaces = spacesOf([
      a('CASHIER'),
      a('MERCHANT_ADMIN', 'm-1'),
      a('SUPERVISOR'),
      a('ORGANIZER_ADMIN', 'o-1'),
      a('OPERATOR_ADMIN'),
      a('PLATFORM_ADMIN', null, 'PLATFORM'),
    ]);
    expect(spaces.map((s) => s.profile)).toEqual(['PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF']);
  });

  it('dédoublonnage par (profil, périmètre) ; un autre périmètre donne un autre espace', () => {
    expect(spacesOf([a('ORGANIZER_ADMIN', 'o-1'), a('ORGANIZER_ADMIN', 'o-1')])).toHaveLength(1);
    expect(spacesOf([a('CASHIER', 'e-1'), a('PERSONALIZER', 'e-1')])).toHaveLength(1);
    const two = spacesOf([a('ORGANIZER_ADMIN', 'o-1'), a('ORGANIZER_ADMIN', 'o-2')]);
    expect(two.map((s) => s.key)).toEqual(['ORG:o-1', 'ORG:o-2']);
  });

  it('CASHIER avec SUPERVISOR : deux espaces, SUP puis STAFF', () => {
    const spaces = spacesOf([a('CASHIER'), a('SUPERVISOR')]);
    expect(spaces.map((s) => s.profile)).toEqual(['SUP', 'STAFF']);
  });

  it('pickSpace : clé connue, inconnue ou absente', () => {
    const spaces = spacesOf([a('SUPERVISOR'), a('CASHIER')]);
    expect(pickSpace(spaces, 'STAFF:op-1')?.profile).toBe('STAFF');
    expect(pickSpace(spaces, 'ORG:inconnu')).toBe(spaces[0]);
    expect(pickSpace(spaces, null)).toBe(spaces[0]);
  });

  it('la clé de stockage ne désigne que l’espace', () => {
    expect(SPACE_STORAGE_KEY).toBe('bo.space');
  });
});
