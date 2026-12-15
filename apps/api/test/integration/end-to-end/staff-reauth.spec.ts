// Réauthentification par opération d'écriture sur le personnel (WP14, T070 ; FR-017 ; interfaces.md §1) : sans
// authentification récente, `401 REAUTH_REQUIRED` AVANT l'idempotence (aucune ligne `api_idempotency`, aucun effet) ;
// avec, l'opération réussit. Chaque opération a ses objets neufs ; l'appelant est l'ORGANIZER_ADMIN de l'organisateur 1
// (seul rôle qui joue les douze opérations ; `createMerchant` lui est réservé depuis la mission E).
import { randomUUID } from 'node:crypto';
import { ownerRows } from '../../support/media-fixtures';
import { createStaffRightsWorld, type StaffRightsWorld } from './staff-rights-world';

jest.setTimeout(300_000);

interface Operation {
  name: string;
  /** Objets neufs de l'opération ; rend le chemin et le corps. */
  prepare(w: StaffRightsWorld): Promise<{ path: string; body: unknown }>;
}

const operations: Operation[] = [
  {
    name: 'createUser',
    prepare: async (w) => ({
      path: `/operators/${w.ops.a}/users`,
      body: {
        issuer: w.idp.config.issuer,
        subject: `neuf-${randomUUID()}`,
        display_name: 'Neuf',
        email: `neuf-${randomUUID()}@test.local`,
      },
    }),
  },
  {
    name: 'createStaffAccount',
    prepare: async (w) => ({
      path: `/operators/${w.ops.a}/staff-accounts`,
      body: { display_name: 'Compte', email: `compte-${randomUUID()}@festival.test` },
    }),
  },
  {
    name: 'grantRole',
    prepare: async (w) => ({
      path: `/operators/${w.ops.a}/users/${(await w.makePerson({ createdBy: w.people.ORGANIZER_ADMIN.userId })).userId}/role-assignments`,
      body: { role: 'CASHIER', scope_type: 'EVENT', scope_id: w.ids.event1 },
    }),
  },
  {
    name: 'revokeRole',
    prepare: async (w) => {
      const p = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.event1 }],
      });
      return {
        path: `/operators/${w.ops.a}/role-assignments/${p.assignmentIds[0]}/revoke`,
        body: {},
      };
    },
  },
  ...(['disable', 'enable'] as const).map(
    (verb): Operation => ({
      name: `${verb}User`,
      prepare: async (w) => {
        const p = await w.makePerson({
          createdBy: w.people.ORGANIZER_ADMIN.userId,
          roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.event1 }],
          disabled: verb === 'enable',
        });
        return { path: `/operators/${w.ops.a}/users/${p.userId}/${verb}`, body: {} };
      },
    }),
  ),
  {
    name: 'resendCashierAccess',
    prepare: async (w) => {
      const p = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.event1 }],
      });
      return { path: `/operators/${w.ops.a}/users/${p.userId}/cashier-access`, body: {} };
    },
  },
  {
    name: 'unlockCashier',
    prepare: async (w) => {
      const p = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.event1 }],
      });
      return { path: `/cashiers/${p.userId}/unlock`, body: {} };
    },
  },
  {
    name: 'unlockVendor',
    prepare: async (w) => ({
      path: `/vendors/${await w.makeVendor(w.ids.merchant1)}/unlock`,
      body: {},
    }),
  },
  {
    name: 'setVendorPin',
    prepare: async (w) => ({
      path: `/vendors/${await w.makeVendor(w.ids.merchant1)}/pin`,
      body: {},
    }),
  },
  {
    name: 'createVendor',
    prepare: async (w) => ({
      path: `/merchants/${w.ids.merchant1}/vendors`,
      body: { display_name: 'Vendeur neuf' },
    }),
  },
  {
    name: 'createMerchant',
    prepare: async (w) => ({
      path: `/operators/${w.ops.a}/merchants`,
      body: { legal_name: `Commerçant ${randomUUID().slice(0, 8)}`, country_code: 'SN' },
    }),
  },
];

describe('FR-017 : réauthentification des écritures sur le personnel', () => {
  let w: StaffRightsWorld;
  let stale: string;
  beforeAll(async () => {
    w = await createStaffRightsWorld();
    // Jeton sans `auth_time` : l'authentification n'est pas récente.
    stale = await w.idp.accessToken(w.people.ORGANIZER_ADMIN.subject, { auth_time: undefined });
  });
  afterAll(async () => {
    await w?.close();
  });

  it('couvre les douze opérations d’écriture sur le personnel', () => {
    expect(operations.map((o) => o.name)).toEqual([
      'createUser',
      'createStaffAccount',
      'grantRole',
      'revokeRole',
      'disableUser',
      'enableUser',
      'resendCashierAccess',
      'unlockCashier',
      'unlockVendor',
      'setVendorPin',
      'createVendor',
      'createMerchant',
    ]);
  });

  it.each(operations.map((o) => [o.name, o] as const))(
    '%s : sans authentification récente 401 REAUTH_REQUIRED avant l’idempotence ; avec, succès',
    async (_name, op) => {
      const { path, body } = await op.prepare(w);
      const key = randomUUID();
      const refused = await w.call(stale, 'POST', path, body, { 'Idempotency-Key': key });
      expect([refused.status, refused.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
      const rows = await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM api_idempotency WHERE idempotency_key = $1',
        [key],
      );
      expect(rows[0]!.n).toBe(0);
      const ok = await w.call(w.people.ORGANIZER_ADMIN.token, 'POST', path, body);
      expect([op.name, ok.status < 300, ok.status >= 300 ? ok.text : '']).toEqual([
        op.name,
        true,
        '',
      ]);
    },
  );
});
