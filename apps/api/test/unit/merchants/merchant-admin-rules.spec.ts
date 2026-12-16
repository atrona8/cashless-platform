// Unitaire : règles pures des administrateurs du commerçant (WP16, ADR-380) : raison d'un refus de relance
// (`invitationBlock`, une seule règle pour la liste et la relance) et garde du dernier administrateur.
import {
  canRemoveLastGuard,
  invitationBlock,
} from '../../../src/identity/users/merchant-admin-rules';

const ISSUER = 'https://idp.test';
const caller = 'caller';
const person = (
  over: Partial<{ id: string; status: string; issuer: string; email: string | null }> = {},
) => ({
  id: 'p1',
  status: 'ACTIVE',
  issuer: ISSUER,
  email: 'a@b.test',
  ...over,
});
const ctx = { callerId: caller, issuer: ISSUER };

describe('invitationBlock', () => {
  it('rend null quand tout est permis', () => {
    expect(invitationBlock(person(), { can_disable: true }, ctx)).toBeNull();
  });

  it.each([
    ['SELF', person({ id: caller }), { can_disable: true }],
    ['HAS_OTHER_MANAGERS', person(), { can_disable: false }],
    ['DISABLED', person({ status: 'DISABLED' }), { can_disable: true }],
    ['FOREIGN_ISSUER', person({ issuer: 'https://autre.test' }), { can_disable: true }],
    ['NO_EMAIL', person({ email: null }), { can_disable: true }],
  ] as const)('raison %s', (reason, user, dto) => {
    expect(invitationBlock(user, dto, ctx)).toBe(reason);
  });

  it('ordre : soi-même, autres rôles, désactivée, autre serveur, sans e-mail', () => {
    const all = person({ id: caller, status: 'DISABLED', issuer: 'x', email: null });
    expect(invitationBlock(all, { can_disable: false }, ctx)).toBe('SELF');
    const rest = person({ status: 'DISABLED', issuer: 'x', email: null });
    expect(invitationBlock(rest, { can_disable: false }, ctx)).toBe('HAS_OTHER_MANAGERS');
    expect(invitationBlock(rest, { can_disable: true }, ctx)).toBe('DISABLED');
    expect(invitationBlock({ ...rest, status: 'ACTIVE' }, { can_disable: true }, ctx)).toBe(
      'FOREIGN_ISSUER',
    );
    expect(
      invitationBlock({ ...rest, status: 'ACTIVE', issuer: ISSUER }, { can_disable: true }, ctx),
    ).toBe('NO_EMAIL');
  });
});

describe('canRemoveLastGuard', () => {
  it('refuse quand aucun autre administrateur actif ne resterait', () => {
    expect(canRemoveLastGuard(0)).toBe(false);
    expect(canRemoveLastGuard(1)).toBe(true);
    expect(canRemoveLastGuard(5)).toBe(true);
  });
});
