import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { OPERATION_ROLES, type OperationId } from '@/generated/operation-roles';
import { SCREEN_MAP, findByRoute, type ScreenMapEntry } from '@/lib/nav/screen-map';

const APP = resolve(__dirname, '../../..');
const ROOT = resolve(APP, '../..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');

const PROFILES = ['COM', 'PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF'];
const NAV_PROFILES = ['PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF'];
const ROLES_OF: Record<string, string[]> = {
  PLT: ['PLATFORM_ADMIN'],
  OPE: ['OPERATOR_ADMIN'],
  ORG: ['ORGANIZER_ADMIN'],
  SUP: ['SUPERVISOR'],
  MCH: ['MERCHANT_ADMIN'],
  STAFF: ['CASHIER', 'PERSONALIZER'],
};
const rolesOf = (op: string) => (OPERATION_ROLES as Record<string, readonly string[]>)[op] ?? [];

const allFiches: string[] = (
  JSON.parse(read('docs/maquettes-backoffice-v2/screens.json')) as Array<{ id: string }>
).map((s) => s.id);
// Depuis la mission AU, `screens.json` porte aussi une fiche par entrée hors maquette (BO-xx).
const mockupIds = allFiches.filter((id) => !id.startsWith('BO-'));
const boFiches = allFiches.filter((id) => id.startsWith('BO-'));

/** Chemin de la page (`page.tsx`) d'un motif `/[locale]/…`. */
function pageFile(route: string): string {
  const rest = route.replace('/[locale]', '');
  return resolve(APP, 'src/app/[locale]/(staff)' + rest, 'page.tsx');
}

describe('carte des écrans : identifiants', () => {
  it('contient les 79 écrans des maquettes, une fois chacun, et aucun autre écran de maquette', () => {
    // 74 écrans d'origine plus PLT-12, OPE-19, ORG-13b et ORG-24 (mission AU), et PLT-13 (mission MU).
    expect(mockupIds).toHaveLength(79);
    const mapped = SCREEN_MAP.filter((e) => !e.hors_maquette).map((e) => e.id);
    expect([...mapped].sort()).toEqual([...mockupIds].sort());
    expect(new Set(mapped).size).toBe(mapped.length);
  });

  it('numérote les entrées hors maquette BO-xx, marquées hors_maquette et servies', () => {
    const bo = SCREEN_MAP.filter((e) => e.id.startsWith('BO-'));
    expect(bo.length).toBeGreaterThan(0);
    for (const e of bo) {
      expect(e.hors_maquette).toBe(true);
      expect(e.classement).toBe('servi');
      expect(e.manques).toEqual([]);
    }
    expect(SCREEN_MAP.filter((e) => e.hors_maquette).every((e) => e.id.startsWith('BO-'))).toBe(
      true,
    );
    // Chaque entrée hors maquette a sa fiche, et chaque fiche BO-xx son entrée (UX-042).
    expect(bo.map((e) => e.id).sort()).toEqual([...boFiches].sort());
  });
});

describe('carte des écrans : conformité au schéma', () => {
  const KEYS = [
    'id',
    'profile',
    'hors_maquette',
    'title_fr',
    'title_en',
    'classement',
    'route',
    'operations',
    'manques',
    'nav',
    'fondu_dans',
  ];
  it.each(SCREEN_MAP.map((e) => [e.id, e] as const))('%s', (_id, e: ScreenMapEntry) => {
    expect(Object.keys(e).every((k) => KEYS.includes(k))).toBe(true);
    expect(e.id).toMatch(/^((COM|PLT|OPE|ORG|SUP|MCH)-\d{2}b?|BO-\d{2})$/);
    expect(PROFILES).toContain(e.profile);
    expect(e.title_fr.length).toBeGreaterThan(0);
    expect(e.title_en.length).toBeGreaterThan(0);
    expect(['servi', 'partiel', 'manquant']).toContain(e.classement);
    if (e.route !== null) expect(e.route).toMatch(/^\/\[locale\](\/.*)?$/);
    expect(Array.isArray(e.operations)).toBe(true);
    expect(Array.isArray(e.manques)).toBe(true);
    if (e.classement !== 'servi') expect(e.manques.length).toBeGreaterThan(0);
    if (e.classement === 'manquant') expect(e.route).toBeNull();
    if (e.nav !== null) {
      expect([
        'main',
        'event',
        'people',
        'field',
        'money',
        'control',
        'settings',
        'staff',
      ]).toContain(e.nav.group);
      expect(Number.isInteger(e.nav.order) && e.nav.order >= 0).toBe(true);
      expect(e.nav.profiles.length).toBeGreaterThan(0);
      for (const p of e.nav.profiles) expect(NAV_PROFILES).toContain(p);
    }
  });

  it('SC-004 : 6 écrans partiels sur 98, ORG-12 servi sur la route du personnel', () => {
    expect(SCREEN_MAP).toHaveLength(98); // BO-19 : corrections de recharges (mission RE).
    expect(SCREEN_MAP.filter((e) => e.classement === 'partiel')).toHaveLength(6);
    const org12 = SCREEN_MAP.find((e) => e.id === 'ORG-12')!;
    expect(org12.classement).toBe('servi');
    expect(org12.route).toBe('/[locale]/staff');
    expect(org12.operations).toEqual(['createUser', 'grantRole', 'resendCashierAccess']);
  });

  it('COM-01 à COM-03 et les cas connus', () => {
    for (const id of ['COM-01', 'COM-02', 'COM-03']) {
      const e = SCREEN_MAP.find((x) => x.id === id)!;
      expect(e.classement).toBe('partiel');
      expect(e.route).toBeNull();
      expect(e.nav).toBeNull();
    }
    for (const id of ['COM-04', 'COM-05']) {
      expect(SCREEN_MAP.find((x) => x.id === id)!.classement).toBe('servi'); // 14f
    }
  });
});

describe('carte des écrans : routes et opérations', () => {
  it('chaque route non nulle correspond à un page.tsx existant', () => {
    for (const e of SCREEN_MAP) {
      if (e.route !== null)
        expect({ id: e.id, ok: existsSync(pageFile(e.route)) }).toEqual({ id: e.id, ok: true });
    }
  });

  it('chaque route est portée par une seule entrée, sauf ORG-12 (dialogue de ORG-11) et ORG-24', () => {
    // ORG-12 n'a pas d'écran propre : le parcours caissier est un dialogue de l'écran du personnel (ORG-11).
    // ORG-24 (vendeurs de l'organisateur) est la page `vendors` de MCH-04, servie à un second profil.
    const routes = SCREEN_MAP.filter((e) => !['ORG-12', 'ORG-24'].includes(e.id)).flatMap((e) =>
      e.route === null ? [] : [e.route],
    );
    expect(new Set(routes).size).toBe(routes.length);
    expect(findByRoute('/staff')?.id).toBe('ORG-11');
    expect(findByRoute('/vendors')?.id).toBe('MCH-04');
  });

  it('chaque opération citée existe dans le contrat', () => {
    for (const e of SCREEN_MAP) {
      for (const op of e.operations) {
        expect({ id: e.id, op, ok: op in OPERATION_ROLES }).toEqual({ id: e.id, op, ok: true });
      }
    }
  });

  it("une entrée de barre latérale servie par une page est permise à chaque profil qu'elle liste", () => {
    for (const e of SCREEN_MAP) {
      if (e.nav === null || e.route === null) continue;
      for (const p of e.nav.profiles) {
        for (const op of e.operations) {
          const ok = rolesOf(op).some((r) => ROLES_OF[p]!.includes(r));
          expect({ id: e.id, p, op, ok }).toEqual({ id: e.id, p, op, ok: true });
        }
      }
    }
  });
});

describe("carte des écrans : non-régression de l'ancienne barre (FR-004)", () => {
  const OLD: Array<{ key: string; route: string; op: OperationId }> = [
    { key: 'events', route: '/[locale]/events', op: 'listEvents' },
    { key: 'anomalies', route: '/[locale]/anomalies', op: 'listAnomalies' },
    { key: 'search', route: '/[locale]/search', op: 'searchMedia' },
    { key: 'devices', route: '/[locale]/devices', op: 'listDevices' },
    { key: 'phoneModels', route: '/[locale]/phone-models', op: 'listPhoneModels' },
    { key: 'approvals', route: '/[locale]/approvals', op: 'listApprovalRequests' },
    { key: 'media', route: '/[locale]/media', op: 'listMedia' },
    { key: 'psp', route: '/[locale]/psp', op: 'listPspConfigurations' },
    { key: 'dashboard', route: '/[locale]', op: 'listEvents' },
  ];
  // Mission AU (FR-005) : `/config` (BO-06) est fondu dans PLT-05, OPE-07 et ORG-04 ; il n'a plus d'entrée.
  // BO-01 : l'accueil du rôle remplace l'entrée ; seul le profil de terrain, sans accueil, la garde.

  it.each(OLD.map((o) => [o.key, o] as const))(
    '%s reste dans la barre de chaque profil permis',
    (_k, o) => {
      const entry = SCREEN_MAP.find((e) => e.route === o.route);
      expect(entry).toBeDefined();
      expect(entry!.nav).not.toBeNull();
      if (o.key === 'dashboard') {
        expect(entry!.nav!.profiles).toEqual(['STAFF']);
        return;
      }
      // 14h : `listDevices` est permise au superviseur, mais la page de ORG-09 porte aussi des
      // opérations qu'il n'a pas ; son entrée de barre est SUP-03 (même page, `SHARED_ROUTE`).
      const SERVED_BY_OTHER_ENTRY: Record<string, string[]> = { devices: ['SUP'] };
      const expected = NAV_PROFILES.filter(
        (p) =>
          rolesOf(o.op).some((r) => ROLES_OF[p]!.includes(r)) &&
          !(SERVED_BY_OTHER_ENTRY[o.key] ?? []).includes(p),
      );
      for (const p of SERVED_BY_OTHER_ENTRY[o.key] ?? []) {
        const other = SCREEN_MAP.find(
          (e) => e.nav?.profiles.includes(p as never) && e.id === 'SUP-03',
        );
        expect(other?.operations).toContain(o.op);
      }
      expect([...entry!.nav!.profiles].sort()).toEqual([...expected].sort());
    },
  );
});

describe('findByRoute', () => {
  it('retrouve les routes, locale retirée', () => {
    expect(findByRoute('/events')?.id).toBe('ORG-01');
    expect(findByRoute('/events/16f8a3b2-0000-4000-8000-000000000001')?.id).toBe('ORG-03');
    expect(findByRoute('/approvals/abc')?.id).toBe('COM-05');
    expect(findByRoute('/finance/e1/cash/c1')?.id).toBe('BO-13');
    expect(findByRoute('/')?.id).toBe('BO-01');
    expect(findByRoute('')?.id).toBe('BO-01');
  });

  it('préfère le segment littéral au paramètre', () => {
    expect(findByRoute('/config/organizer')?.id).toBe('BO-07');
    expect(findByRoute('/config')?.id).toBe('BO-06');
  });

  it('ne trouve rien pour un chemin inconnu', () => {
    expect(findByRoute('/inconnu')).toBeUndefined();
    expect(findByRoute('/events/a/b')).toBeUndefined();
  });
});

describe('carte lisible', () => {
  it('carte-ecrans.md est à jour avec le JSON', () => {
    const expected = execFileSync(
      process.execPath,
      [resolve(APP, 'scripts/gen-screen-map-md.mjs'), '--stdout'],
      { encoding: 'utf8' },
    );
    expect(read('docs/maquettes-backoffice-v2/carte-ecrans.md')).toBe(expected);
  });
});

describe('UX-010 : Identité et SMS atteint par le menu', () => {
  it('PLT-09 a une entrée de menu pour la plateforme', () => {
    const screen = SCREEN_MAP.find((s) => s.id === 'PLT-09');
    expect(screen?.nav?.profiles).toContain('PLT');
  });
});
