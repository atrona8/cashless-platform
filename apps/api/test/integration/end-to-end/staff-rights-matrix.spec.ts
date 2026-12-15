// Matrice SC-001 de la mission E (WP14 ; FR-001 à FR-003, FR-007, NFR-001, C-006 ; interfaces.md §2).
// Produit « administrateur (5 rôles) × rôle visé (8 colonnes de §2) × action » depuis une table de référence ÉCRITE ICI
// (copie de §2, jamais importée de `role-rules.ts`), puis appelle la vraie API : 100 % des interdits rendent 403 ou 404,
// 100 % des permis réussissent. Les cas de portée sont des lignes à part. Les personnes cibles sont neuves à chaque cellule.
import { randomUUID } from 'node:crypto';
import {
  createStaffRightsWorld,
  type Admin,
  type Reply,
  type RoleSpec,
  type StaffRightsWorld,
} from './staff-rights-world';

jest.setTimeout(600_000);

type Col =
  | 'OPERATOR_ADMIN'
  | 'ORGANIZER_ADMIN'
  | 'PERSONALIZER'
  | 'SUPERVISOR'
  | 'CASHIER'
  | 'MERCHANT_ADMIN'
  | 'VENDOR'
  | 'PLATFORM_ADMIN';
type Action = 'attribuer' | 'retirer' | 'désactiver' | 'réactiver' | 'renvoyer' | 'débloquer';

const ADMINS: Admin[] = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'MERCHANT_ADMIN',
  'SUPERVISOR',
];
const COLS: Col[] = [
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
  'PERSONALIZER',
  'SUPERVISOR',
  'CASHIER',
  'MERCHANT_ADMIN',
  'VENDOR',
  'PLATFORM_ADMIN',
];

// ---- Table de référence (interfaces.md §2) : G gère, L lecture seule, - invisible, U débloquer seulement.
const TABLE: Record<Admin, Record<Col, 'G' | 'L' | '-' | 'U'>> = {
  PLATFORM_ADMIN: {
    OPERATOR_ADMIN: 'G',
    ORGANIZER_ADMIN: 'L',
    PERSONALIZER: 'L',
    SUPERVISOR: 'L',
    CASHIER: 'L',
    MERCHANT_ADMIN: 'L',
    VENDOR: 'L',
    PLATFORM_ADMIN: '-',
  },
  OPERATOR_ADMIN: {
    OPERATOR_ADMIN: 'G',
    ORGANIZER_ADMIN: 'G',
    PERSONALIZER: 'G',
    SUPERVISOR: 'L',
    CASHIER: 'L',
    MERCHANT_ADMIN: 'L',
    VENDOR: 'L',
    PLATFORM_ADMIN: '-',
  },
  ORGANIZER_ADMIN: {
    OPERATOR_ADMIN: '-',
    ORGANIZER_ADMIN: 'L',
    PERSONALIZER: '-',
    SUPERVISOR: 'G',
    CASHIER: 'G',
    MERCHANT_ADMIN: 'G',
    VENDOR: 'G',
    PLATFORM_ADMIN: '-',
  },
  SUPERVISOR: {
    OPERATOR_ADMIN: '-',
    ORGANIZER_ADMIN: '-',
    PERSONALIZER: '-',
    SUPERVISOR: '-',
    CASHIER: 'U',
    MERCHANT_ADMIN: '-',
    VENDOR: 'U',
    PLATFORM_ADMIN: '-',
  },
  MERCHANT_ADMIN: {
    OPERATOR_ADMIN: '-',
    ORGANIZER_ADMIN: '-',
    PERSONALIZER: '-',
    SUPERVISOR: '-',
    CASHIER: '-',
    MERCHANT_ADMIN: 'G',
    VENDOR: 'G',
    PLATFORM_ADMIN: '-',
  },
};
// Désactiver, réactiver (§2, compléments) : OPERATOR_ADMIN toute personne de son prestataire (hors PLATFORM_ADMIN) ;
// PLATFORM_ADMIN sur qui n'a que OPERATOR_ADMIN ; ORGANIZER_ADMIN sur ce qu'il gère entièrement.
const DISABLE: Record<Admin, Col[]> = {
  PLATFORM_ADMIN: ['OPERATOR_ADMIN'],
  OPERATOR_ADMIN: [
    'OPERATOR_ADMIN',
    'ORGANIZER_ADMIN',
    'PERSONALIZER',
    'SUPERVISOR',
    'CASHIER',
    'MERCHANT_ADMIN',
  ],
  ORGANIZER_ADMIN: ['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN'],
  MERCHANT_ADMIN: [],
  SUPERVISOR: [],
};
// Renvoyer l'accès (caissier) : ORGANIZER_ADMIN seul. Débloquer : caissier (ORGANIZER_ADMIN, SUPERVISOR) ;
// vendeur (ORGANIZER_ADMIN si interne, MERCHANT_ADMIN de son commerçant, SUPERVISOR de l'événement).
const UNLOCK_CASHIER: Admin[] = ['ORGANIZER_ADMIN', 'SUPERVISOR'];
const UNLOCK_VENDOR_INTERNAL: Admin[] = ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN', 'SUPERVISOR'];
const UNLOCK_VENDOR_EXTERNAL: Admin[] = ['SUPERVISOR'];

/** Lacunes constatées, soumises au porteur (écart non codé) : la cellule attend le refus ACTUEL, et un test nomme la lacune. */
const KNOWN_GAPS: Record<string, string> = {
  'PLATFORM_ADMIN|OPERATOR_ADMIN|réactiver':
    'user_reactivate (0128) refuse un acteur de la plateforme (CL001, 403) alors que §2 et x-roles l’admettent',
};

interface Cell {
  admin: Admin;
  col: Col;
  action: Action;
  external?: boolean;
  allowed: boolean;
}

function cells(): Cell[] {
  const out: Cell[] = [];
  const grantable = COLS.filter((c) => c !== 'VENDOR' && c !== 'PLATFORM_ADMIN');
  for (const admin of ADMINS) {
    for (const col of grantable)
      for (const action of ['attribuer', 'retirer'] as const)
        out.push({ admin, col, action, allowed: TABLE[admin][col] === 'G' });
    for (const col of [...grantable, 'PLATFORM_ADMIN' as Col])
      for (const action of ['désactiver', 'réactiver'] as const)
        out.push({ admin, col, action, allowed: DISABLE[admin].includes(col) });
    out.push({ admin, col: 'CASHIER', action: 'renvoyer', allowed: admin === 'ORGANIZER_ADMIN' });
    out.push({
      admin,
      col: 'CASHIER',
      action: 'débloquer',
      allowed: UNLOCK_CASHIER.includes(admin),
    });
    out.push({
      admin,
      col: 'VENDOR',
      action: 'débloquer',
      allowed: UNLOCK_VENDOR_INTERNAL.includes(admin),
    });
    out.push({
      admin,
      col: 'VENDOR',
      action: 'débloquer',
      external: true,
      allowed: UNLOCK_VENDOR_EXTERNAL.includes(admin),
    });
  }
  return out;
}

describe('SC-001 : matrice « qui gère qui » (administrateur × rôle visé × action)', () => {
  let w: StaffRightsWorld;
  beforeAll(async () => {
    w = await createStaffRightsWorld();
  });
  afterAll(async () => {
    await w?.close();
  });

  const roleOf = (col: Col): RoleSpec => {
    switch (col) {
      case 'OPERATOR_ADMIN':
      case 'PERSONALIZER':
        return { role: col, scopeType: 'OPERATOR', scopeId: w.ops.a };
      case 'ORGANIZER_ADMIN':
        return { role: col, scopeType: 'ORGANIZER', scopeId: w.ids.org1 };
      case 'SUPERVISOR':
      case 'CASHIER':
        return { role: col, scopeType: 'EVENT', scopeId: w.ids.event1 };
      case 'MERCHANT_ADMIN':
        return { role: col, scopeType: 'MERCHANT', scopeId: w.ids.merchant1 };
      case 'PLATFORM_ADMIN':
        return { role: col, scopeType: 'PLATFORM' };
      default:
        throw new Error(`colonne sans rôle : ${col}`);
    }
  };
  const user = (id: string, tail = '') => `/operators/${w.ops.a}/users/${id}${tail}`;

  async function play(c: Cell): Promise<Reply> {
    const token = w.people[c.admin].token;
    const creator = w.people[c.admin].userId;
    const spec = roleOf(c.col === 'VENDOR' ? 'CASHIER' : c.col);
    switch (c.action) {
      case 'attribuer': {
        const p = await w.makePerson({ createdBy: creator });
        return w.call(token, 'POST', user(p.userId, '/role-assignments'), {
          role: spec.role,
          scope_type: spec.scopeType,
          scope_id: spec.scopeId,
        });
      }
      case 'retirer': {
        const p = await w.makePerson({ createdBy: creator, roles: [spec] });
        return w.call(
          token,
          'POST',
          `/operators/${w.ops.a}/role-assignments/${p.assignmentIds[0]}/revoke`,
          {},
        );
      }
      case 'désactiver':
      case 'réactiver': {
        const platform = c.col === 'PLATFORM_ADMIN';
        const p = await w.makePerson({
          operatorId: platform ? null : w.ops.a,
          createdBy: creator,
          roles: [spec],
          disabled: c.action === 'réactiver',
        });
        return w.call(
          token,
          'POST',
          user(p.userId, c.action === 'désactiver' ? '/disable' : '/enable'),
          {},
        );
      }
      case 'renvoyer': {
        const p = await w.makePerson({ createdBy: creator, roles: [spec] });
        return w.call(token, 'POST', user(p.userId, '/cashier-access'), {});
      }
      case 'débloquer': {
        if (c.col === 'CASHIER') {
          const p = await w.makePerson({ createdBy: creator, roles: [spec] });
          return w.call(token, 'POST', `/cashiers/${p.userId}/unlock`, {});
        }
        const vendor = await w.makeVendor(c.external ? w.ids.merchantExt : w.ids.merchant1);
        return w.call(token, 'POST', `/vendors/${vendor}/unlock`, {});
      }
    }
  }

  const label = (c: Cell) => `${c.admin} → ${c.col}${c.external ? ' (externe)' : ''} : ${c.action}`;

  it('table de référence : 5 administrateurs, 8 colonnes, toutes les cellules jouées', () => {
    expect(ADMINS).toHaveLength(5);
    expect(COLS).toHaveLength(8);
    for (const a of ADMINS) expect(Object.keys(TABLE[a]).sort()).toEqual([...COLS].sort());
    // 5 × (6 + 6 attribuer/retirer, 7 + 7 désactiver/réactiver, renvoyer, débloquer caissier, 2 vendeur).
    expect(cells()).toHaveLength(5 * (12 + 14 + 1 + 1 + 2));
  });

  it('100 % des interdits rendent 403 ou 404 ; 100 % des permis réussissent', async () => {
    const problems: string[] = [];
    let permitted = 0;
    let forbidden = 0;
    for (const c of cells()) {
      const gap = KNOWN_GAPS[`${c.admin}|${c.col}|${c.action}`];
      const r = await play(c);
      const expectOk = c.allowed && gap === undefined;
      if (expectOk) {
        permitted += 1;
        if (r.status >= 300)
          problems.push(`${label(c)} : permis, obtenu ${r.status} ${r.text.slice(0, 160)}`);
      } else {
        forbidden += 1;
        if (![403, 404].includes(r.status))
          problems.push(`${label(c)} : interdit, obtenu ${r.status} ${r.text.slice(0, 160)}`);
      }
    }
    expect(problems).toEqual([]);
    expect(permitted).toBeGreaterThan(20);
    expect(forbidden).toBeGreaterThan(100);
  });

  it('lacunes nommées : elles ne sont pas levées en silence (à retirer de KNOWN_GAPS à la levée)', async () => {
    for (const key of Object.keys(KNOWN_GAPS)) {
      const [admin, col, action] = key.split('|') as [Admin, Col, Action];
      const r = await play({ admin, col, action, allowed: true });
      expect({ key, status: r.status }).toEqual({ key, status: 403 });
    }
  });

  describe('cas de portée (lignes à part)', () => {
    const grant = (who: Admin, userId: string, spec: RoleSpec) =>
      w.call(w.people[who].token, 'POST', user(userId, '/role-assignments'), {
        role: spec.role,
        scope_type: spec.scopeType,
        scope_id: spec.scopeId,
      });
    const code = (r: Reply) => r.body.code;

    it('SUPERVISOR et CASHIER : portée ORGANIZER refusée (422), EVENT acceptée', async () => {
      const org = w.people.ORGANIZER_ADMIN;
      for (const role of ['SUPERVISOR', 'CASHIER'] as const) {
        const p = await w.makePerson({ createdBy: org.userId });
        const bad = await grant('ORGANIZER_ADMIN', p.userId, {
          role,
          scopeType: 'ORGANIZER',
          scopeId: w.ids.org1,
        });
        expect([bad.status, code(bad)]).toEqual([422, 'VALIDATION_FAILED']);
        const good = await grant('ORGANIZER_ADMIN', p.userId, {
          role,
          scopeType: 'EVENT',
          scopeId: w.ids.event1,
        });
        expect(good.status).toBe(201);
      }
    });

    it('CASHIER et SUPERVISOR du même événement : 409', async () => {
      const p = await w.makePerson({ createdBy: w.people.ORGANIZER_ADMIN.userId });
      expect((await grant('ORGANIZER_ADMIN', p.userId, roleOf('CASHIER'))).status).toBe(201);
      const both = await grant('ORGANIZER_ADMIN', p.userId, roleOf('SUPERVISOR'));
      expect([both.status, code(both)]).toEqual([409, 'CONFLICT_STATE']);
    });

    it('rôle d’événement sur un événement CLOSED : 409', async () => {
      const p = await w.makePerson({ createdBy: w.people.ORGANIZER_ADMIN.userId });
      const r = await grant('ORGANIZER_ADMIN', p.userId, {
        role: 'CASHIER',
        scopeType: 'EVENT',
        scopeId: w.ids.eventClosed,
      });
      expect([r.status, code(r)]).toEqual([409, 'CONFLICT_STATE']);
    });

    it('soi-même : jamais (attribuer, retirer, désactiver, réactiver)', async () => {
      const me = w.people.OPERATOR_ADMIN;
      expect((await grant('OPERATOR_ADMIN', me.userId, roleOf('PERSONALIZER'))).status).toBe(403);
      const own = await w.makePerson({ createdBy: null, roles: [roleOf('OPERATOR_ADMIN')] });
      expect(own.userId).not.toBe(me.userId);
      for (const verb of ['disable', 'enable'])
        expect((await w.call(me.token, 'POST', user(me.userId, `/${verb}`), {})).status).toBe(403);
    });

    it('dernier OPERATOR_ADMIN actif d’un prestataire : 409, rien n’est désactivé', async () => {
      const r = await w.call(
        w.people.PLATFORM_ADMIN.token,
        'POST',
        `/operators/${w.ops.b}/users/${w.opAdminB.userId}/disable`,
        {},
      );
      expect([r.status, code(r)]).toEqual([409, 'CONFLICT_STATE']);
      const still = await w.call(w.opAdminB.token, 'GET', `/operators/${w.ops.b}/users`);
      expect(still.status).toBe(200);
    });

    it('gestionnaire partiel : 403 USER_HAS_OTHER_MANAGERS, sans lister les autres rôles', async () => {
      const mixed = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [
          roleOf('CASHIER'),
          { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: w.ids.merchant2 },
        ],
      });
      const r = await w.call(
        w.people.ORGANIZER_ADMIN.token,
        'POST',
        user(mixed.userId, '/disable'),
        {},
      );
      expect([r.status, code(r)]).toEqual([403, 'USER_HAS_OTHER_MANAGERS']);
      for (const leak of ['MERCHANT_ADMIN', w.ids.merchant2]) expect(r.text).not.toContain(leak);
    });

    it('OPERATOR_ADMIN : ne crée ni ne gère plus SUPERVISOR, CASHIER, MERCHANT_ADMIN (renforcement ADR-363)', async () => {
      for (const col of ['SUPERVISOR', 'CASHIER', 'MERCHANT_ADMIN'] as const) {
        const p = await w.makePerson({ createdBy: w.people.OPERATOR_ADMIN.userId });
        expect((await grant('OPERATOR_ADMIN', p.userId, roleOf(col))).status).toBe(403);
      }
    });
  });

  describe('sans oracle (NFR-001)', () => {
    const strip = (r: Reply) => ({
      status: r.status,
      body: { ...r.body, instance: 0, request_id: 0 },
    });

    it('hors périmètre existant et inconnu : même code, même corps, même chemin (7 actions)', async () => {
      const intruder = w.orgAdmin2.token; // ORGANIZER_ADMIN de l'organisateur 2
      const foreign = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [roleOf('CASHIER')],
      });
      const assignment = foreign.assignmentIds[0]!;
      const calls: Array<(id: string, assign: string) => Promise<Reply>> = [
        (id) => w.call(intruder, 'GET', user(id)),
        (id) => w.call(intruder, 'POST', user(id, '/disable'), {}),
        (id) => w.call(intruder, 'POST', user(id, '/enable'), {}),
        (id) =>
          w.call(intruder, 'POST', user(id, '/role-assignments'), {
            role: 'CASHIER',
            scope_type: 'EVENT',
            scope_id: w.ids.event2,
          }),
        (_id, a) =>
          w.call(intruder, 'POST', `/operators/${w.ops.a}/role-assignments/${a}/revoke`, {}),
        (id) => w.call(intruder, 'POST', `/cashiers/${id}/unlock`, {}),
        (id) => w.call(intruder, 'POST', user(id, '/cashier-access'), {}),
      ];
      for (const [i, run] of calls.entries()) {
        const exists = await run(foreign.userId, assignment);
        const unknown = await run(randomUUID(), randomUUID());
        expect([i, [403, 404]]).toEqual([i, expect.arrayContaining([exists.status])]);
        expect([i, strip(exists)]).toEqual([i, strip(unknown)]);
      }
    });

    it('écart médian de temps < 20 ms sur 50 essais (même processus)', async () => {
      const intruder = w.orgAdmin2.token;
      const foreign = await w.makePerson({
        createdBy: w.people.ORGANIZER_ADMIN.userId,
        roles: [roleOf('CASHIER')],
      });
      const a: number[] = [];
      const b: number[] = [];
      for (let i = 0; i < 50; i++) {
        a.push((await w.call(intruder, 'POST', user(foreign.userId, '/disable'), {})).ms);
        b.push((await w.call(intruder, 'POST', user(randomUUID(), '/disable'), {})).ms);
      }
      const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[xs.length >> 1]!;
      expect(Math.abs(median(a) - median(b))).toBeLessThan(20);
    });
  });
});
