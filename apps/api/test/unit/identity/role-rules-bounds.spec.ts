// Borne de la règle « qui gère qui » (ADR-358, OP-N331, interfaces.md §2) : la table complète est figée. Ajouter un
// rôle, une flèche ou une portée sans ADR fait échouer ce test ; il faut alors décider, consigner, puis le changer.
import { GRANTERS, GRANTABLE_ROLES, ROLE_SCOPES } from '../../../src/identity/users/role-rules';

describe('table « qui gère qui » : instantané', () => {
  it('GRANTERS : qui gère quoi', () => {
    expect(GRANTERS.map((g) => [g.granter, [...g.roles]])).toEqual([
      ['PLATFORM_ADMIN', ['OPERATOR_ADMIN']],
      ['OPERATOR_ADMIN', ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'PERSONALIZER']],
      ['ORGANIZER_ADMIN', ['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN']],
      ['MERCHANT_ADMIN', ['MERCHANT_ADMIN']],
    ]);
  });

  it('ROLE_SCOPES : SUPERVISOR et CASHIER en EVENT seul (ADR-358)', () => {
    expect(Object.fromEntries(Object.entries(ROLE_SCOPES).map(([r, s]) => [r, [...s]]))).toEqual({
      OPERATOR_ADMIN: ['OPERATOR'],
      ORGANIZER_ADMIN: ['ORGANIZER'],
      SUPERVISOR: ['EVENT'],
      CASHIER: ['EVENT'],
      MERCHANT_ADMIN: ['MERCHANT'],
      PERSONALIZER: ['OPERATOR'],
    });
  });

  it('rôles attribuables : jamais VENDOR, CUSTOMER ni PLATFORM_ADMIN (C-006)', () => {
    expect([...GRANTABLE_ROLES]).toEqual([
      'OPERATOR_ADMIN',
      'ORGANIZER_ADMIN',
      'SUPERVISOR',
      'CASHIER',
      'MERCHANT_ADMIN',
      'PERSONALIZER',
    ]);
  });

  it('l’OPERATOR_ADMIN ne gère ni SUPERVISOR, ni CASHIER, ni MERCHANT_ADMIN (renforcement du 13/12/2026)', () => {
    const operator = GRANTERS.find((g) => g.granter === 'OPERATOR_ADMIN')!;
    for (const role of ['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN'] as const)
      expect(operator.roles).not.toContain(role);
  });
});
