// Unitaires : qui peut attribuer quoi (contracts/identity.md « Attribution des rôles ») — table de vérité de
// canManage, compatibilité rôle ↔ portée, rôles non attribuables.
import type { Assignment, Principal } from '../../../src/identity/principal';
import type { ScopeLink } from '../../../src/identity/scope-resolver';
import {
  canDisable,
  canManage,
  grantTarget,
  manages,
  staffAdminRole,
  type GrantableRole,
} from '../../../src/identity/users/role-rules';

const OP = 'op-1';
const ORG = 'org-1';
const OTHER_ORG = 'org-2';
const EVT = 'evt-1';
const MER = 'mer-1';

const person = (...assignments: Assignment[]): Principal => ({
  userId: 'granter',
  operatorId: OP,
  assignments,
  issuer: 'https://idp.test',
  subject: 's',
});
const platformAdmin = person({ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM', scopeId: null });
const operatorAdmin = person({ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: OP });
const organizerAdmin = person({ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ORG });
const otherOrganizerAdmin = person({
  role: 'ORGANIZER_ADMIN',
  scopeType: 'ORGANIZER',
  scopeId: OTHER_ORG,
});
const supervisor = person({ role: 'SUPERVISOR', scopeType: 'ORGANIZER', scopeId: ORG });

const PLATFORM: ScopeLink = { scope: { type: 'PLATFORM' } };
const chains: Record<'operator' | 'organizer' | 'event' | 'merchant', ScopeLink[]> = {
  operator: [{ scope: { type: 'OPERATOR', id: OP } }, PLATFORM],
  organizer: [
    { scope: { type: 'ORGANIZER', id: ORG } },
    { scope: { type: 'OPERATOR', id: OP } },
    PLATFORM,
  ],
  event: [
    { scope: { type: 'EVENT', id: EVT } },
    { scope: { type: 'ORGANIZER', id: ORG } },
    { scope: { type: 'OPERATOR', id: OP } },
    PLATFORM,
  ],
  // Commerçant dont ORG est l'organisateur parent (party.parent_id), sans autre englobement.
  merchant: [
    { scope: { type: 'MERCHANT', id: MER } },
    { scope: { type: 'ORGANIZER', id: ORG } },
    { scope: { type: 'OPERATOR', id: OP } },
    PLATFORM,
  ],
};

/** Portée naturelle de chaque rôle attribuable dans cette table. */
const target: Record<GrantableRole, ScopeLink[]> = {
  OPERATOR_ADMIN: chains.operator,
  ORGANIZER_ADMIN: chains.organizer,
  SUPERVISOR: chains.event,
  CASHIER: chains.event,
  MERCHANT_ADMIN: chains.merchant,
  // Poste de personnalisation des bracelets (mission bracelets-nfc) : portée prestataire.
  PERSONALIZER: chains.operator,
};

// Table de vérité du contrat : attribuant → rôles attribuables.
const TRUTH: Array<[string, Principal, Record<GrantableRole, boolean>]> = [
  [
    'PLATFORM_ADMIN',
    platformAdmin,
    {
      OPERATOR_ADMIN: true,
      ORGANIZER_ADMIN: false,
      SUPERVISOR: false,
      CASHIER: false,
      MERCHANT_ADMIN: false,
      PERSONALIZER: false,
    },
  ],
  [
    'OPERATOR_ADMIN',
    operatorAdmin,
    {
      OPERATOR_ADMIN: true,
      ORGANIZER_ADMIN: true,
      // Droits retirés exprès à l'OPERATOR_ADMIN (SPEC 2.0 §3.2, décision du 13/12/2026) : lecture seule.
      SUPERVISOR: false,
      CASHIER: false,
      MERCHANT_ADMIN: false,
      PERSONALIZER: true,
    },
  ],
  [
    'ORGANIZER_ADMIN',
    organizerAdmin,
    {
      OPERATOR_ADMIN: false,
      ORGANIZER_ADMIN: false,
      SUPERVISOR: true,
      CASHIER: true,
      MERCHANT_ADMIN: true,
      PERSONALIZER: false,
    },
  ],
  [
    'ORGANIZER_ADMIN (autre organisateur)',
    otherOrganizerAdmin,
    {
      OPERATOR_ADMIN: false,
      ORGANIZER_ADMIN: false,
      SUPERVISOR: false,
      CASHIER: false,
      MERCHANT_ADMIN: false,
      PERSONALIZER: false,
    },
  ],
  [
    'SUPERVISOR',
    supervisor,
    {
      OPERATOR_ADMIN: false,
      ORGANIZER_ADMIN: false,
      SUPERVISOR: false,
      CASHIER: false,
      MERCHANT_ADMIN: false,
      PERSONALIZER: false,
    },
  ],
];

describe('canManage : table de vérité', () => {
  for (const [label, granter, expected] of TRUTH) {
    for (const role of Object.keys(expected) as GrantableRole[]) {
      it(`${label} → ${role} : ${expected[role] ? 'permis' : 'refusé'}`, () => {
        expect(canManage(granter, role, target[role]) !== undefined).toBe(expected[role]);
      });
    }
  }

  it('ORGANIZER_ADMIN : MERCHANT_ADMIN refusé pour un commerçant d’un autre organisateur', async () => {
    const foreign: ScopeLink[] = [
      { scope: { type: 'MERCHANT', id: MER } },
      { scope: { type: 'ORGANIZER', id: OTHER_ORG } },
      { scope: { type: 'OPERATOR', id: OP } },
      PLATFORM,
    ];
    expect(canManage(organizerAdmin, 'MERCHANT_ADMIN', foreign)).toBeUndefined();
  });

  it('MERCHANT_ADMIN : MERCHANT_ADMIN de son commerçant seulement', () => {
    const own = person({ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: MER });
    const other = person({ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: 'mer-2' });
    expect(canManage(own, 'MERCHANT_ADMIN', chains.merchant)).toBe('MERCHANT_ADMIN');
    expect(canManage(other, 'MERCHANT_ADMIN', chains.merchant)).toBeUndefined();
    expect(canManage(own, 'CASHIER', chains.event)).toBeUndefined();
  });

  it('OPERATOR_ADMIN d’un autre prestataire : refusé', () => {
    const foreign = person({ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: 'op-2' });
    expect(canManage(foreign, 'CASHIER', chains.event)).toBeUndefined();
  });

  it('rôle exercé rendu : le plus spécifique qui autorise', () => {
    const both = person(
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: OP },
      { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ORG },
    );
    expect(canManage(both, 'ORGANIZER_ADMIN', chains.organizer)).toBe('OPERATOR_ADMIN');
    expect(canManage(both, 'CASHIER', chains.event)).toBe('ORGANIZER_ADMIN');
  });
});

describe('grantTarget : rôle et portée', () => {
  it.each([
    ['OPERATOR_ADMIN', 'OPERATOR'],
    ['ORGANIZER_ADMIN', 'ORGANIZER'],
    ['SUPERVISOR', 'EVENT'],
    ['CASHIER', 'EVENT'],
    ['MERCHANT_ADMIN', 'MERCHANT'],
  ])('%s sur %s : accepté', (role, scope) => {
    expect(grantTarget(role, scope, 'x')).toEqual({ role, type: scope, id: 'x' });
  });

  it.each([
    ['CASHIER', 'MERCHANT'],
    ['OPERATOR_ADMIN', 'ORGANIZER'],
    ['MERCHANT_ADMIN', 'EVENT'],
    ['ORGANIZER_ADMIN', 'PLATFORM'],
    // ADR-358, OP-N331 : SUPERVISOR et CASHIER, portée EVENT seule.
    ['SUPERVISOR', 'ORGANIZER'],
    ['CASHIER', 'ORGANIZER'],
  ])('%s sur %s : 422', (role, scope) => {
    expect(() => grantTarget(role, scope, 'x')).toThrow(
      expect.objectContaining({ code: 'VALIDATION_FAILED', status: 422 }),
    );
  });

  it.each(['VENDOR', 'CUSTOMER', 'PLATFORM_ADMIN'])('%s : non attribuable ici (422)', (role) => {
    expect(() => grantTarget(role, 'OPERATOR', 'x')).toThrow(
      expect.objectContaining({ status: 422 }),
    );
  });

  it('portée sans objet : 422', () => {
    expect(() => grantTarget('CASHIER', 'EVENT', null)).toThrow(
      expect.objectContaining({ status: 422 }),
    );
  });
});

describe('canDisable et manages', () => {
  const row = { role: 'CASHIER', scopeType: 'EVENT', scopeId: EVT, eventOrganizerId: ORG };
  it('manages : jamais soi-même, rôle hors règle ou portée non permise refusés', () => {
    expect(manages(organizerAdmin, 'autre', row, OP)).toBe(true);
    expect(manages(organizerAdmin, 'granter', row, OP)).toBe(false);
    expect(manages(operatorAdmin, 'autre', row, OP)).toBe(false);
    expect(
      manages(organizerAdmin, 'autre', { ...row, scopeType: 'ORGANIZER', scopeId: ORG }, OP),
    ).toBe(false);
    expect(manages(platformAdmin, 'autre', { ...row, role: 'PLATFORM_ADMIN' }, OP)).toBe(false);
  });

  it('canDisable : OPERATOR_ADMIN sur tout le prestataire sauf lui-même et la plateforme', () => {
    const roles = [{ role: 'CASHIER', managed: false }];
    expect(canDisable(operatorAdmin, { userId: 'x', roles })).toBe(true);
    expect(canDisable(operatorAdmin, { userId: 'granter', roles })).toBe(false);
    expect(
      canDisable(operatorAdmin, {
        userId: 'x',
        roles: [{ role: 'PLATFORM_ADMIN', managed: false }],
      }),
    ).toBe(false);
  });

  it('canDisable : les autres, seulement si TOUS les rôles sont gérés (et au moins un)', () => {
    const all = [
      { role: 'CASHIER', managed: true },
      { role: 'SUPERVISOR', managed: true },
    ];
    expect(canDisable(organizerAdmin, { userId: 'x', roles: all })).toBe(true);
    expect(
      canDisable(organizerAdmin, {
        userId: 'x',
        roles: [...all, { role: 'ORGANIZER_ADMIN', managed: false }],
      }),
    ).toBe(false);
    expect(canDisable(organizerAdmin, { userId: 'x', roles: [] })).toBe(false);
    expect(
      canDisable(platformAdmin, {
        userId: 'x',
        roles: [{ role: 'OPERATOR_ADMIN', managed: true }],
      }),
    ).toBe(true);
  });
});

describe('staffAdminRole', () => {
  it('rôle le plus large tenu parmi ceux permis', () => {
    expect(staffAdminRole(platformAdmin)).toBe('PLATFORM_ADMIN');
    expect(staffAdminRole(organizerAdmin)).toBe('ORGANIZER_ADMIN');
    expect(() => staffAdminRole(organizerAdmin, ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'])).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
    expect(() => staffAdminRole(supervisor)).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN' }),
    );
  });
});
