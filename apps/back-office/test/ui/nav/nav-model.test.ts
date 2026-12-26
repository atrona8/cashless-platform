import fs from 'node:fs';
import path from 'node:path';
import type { OperationId } from '@/generated/operation-roles';
import { OPERATION_ROLES } from '@/generated/operation-roles';
import { FINANCE_TABS } from '@/features/finance/tabs';
import frCommon from '@/i18n/common.fr.json';
import enCommon from '@/i18n/common.en.json';
import {
  NAV_ICONS,
  NAV_THEMES,
  SCREEN_MAP,
  TAB_SERVED,
  buildNav,
  eventIdFromPath,
  findByRoute,
  type NavItem,
  type Profile,
} from '@/lib/nav';
import { canCall } from '@/lib/roles';

const t = (k: string) => (frCommon as Record<string, string>)[k] ?? k;
const canOf = (...roles: string[]) => {
  const set = new Set(roles);
  return (op: OperationId) => canCall(set, op);
};
const nav = (profile: Profile, roles: string[], pathname: string, search = '') =>
  buildNav(profile, canOf(...roles), pathname, 'fr', t, search);
const byId = (items: NavItem[], id: string) => items.find((i) => i.id === id);
const EV = '16f8c5d4-0000-4000-8000-000000000001';

describe('buildNav : états', () => {
  it('current, active, soon et forbidden pour un organisateur', () => {
    const items = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/events');
    expect(byId(items, 'ORG-01')).toMatchObject({ state: 'current', href: '/fr/events' });
    expect(byId(items, 'ORG-15')).toMatchObject({ state: 'active', href: '/fr/anomalies' });
    // écran servi dont l'opération n'est pas permise (droits d'un superviseur, coque organisateur)
    const denied = buildNav('ORG', canOf('SUPERVISOR'), `/fr/events/${EV}`, 'fr', t);
    expect(byId(denied, 'ORG-15')).toMatchObject({ state: 'forbidden', href: null });
    // écran absent de l'application
    expect(byId(items, 'COM-06')).toBeUndefined();
    expect(items.filter((i) => i.state === 'current')).toHaveLength(1);
  });

  it('manquant : soon, sans lien', () => {
    const items = nav('SUP', ['SUPERVISOR'], '/fr/supervision');
    expect(byId(items, 'SUP-06')).toMatchObject({ state: 'soon', href: null });
    expect(byId(items, 'SUP-01')).toMatchObject({ state: 'current', href: '/fr/supervision' });
    // BO-01 : seul le profil de terrain, sans accueil propre, garde l'entrée (mission AU, FR-005)
    expect(byId(items, 'BO-01')).toBeUndefined();
    expect(byId(nav('STAFF', ['CASHIER'], '/fr'), 'BO-01')).toMatchObject({ state: 'current' });
  });

  it('un écran de détail rend courante l’entrée de sa liste', () => {
    expect(byId(nav('SUP', ['SUPERVISOR'], '/fr/media/abc'), 'BO-03')?.state).toBe('current');
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr/psp/config/x'), 'BO-09')?.state).toBe(
      'current',
    );
    expect(byId(nav('PLT', ['PLATFORM_ADMIN'], '/fr/approvals/x'), 'COM-04')?.state).toBe(
      'current',
    );
  });

  it('au plus une entrée courante, sur chaque route de la carte', () => {
    for (const e of SCREEN_MAP) {
      if (!e.route) continue;
      const path = e.route.replace('/[locale]', '/fr').replace(/\[[^\]]+\]/g, 'x1');
      for (const p of ['PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF'] as const) {
        const roles = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'SUPERVISOR'];
        const n = nav(p, roles, path).filter((i) => i.state === 'current').length;
        expect(n).toBeLessThanOrEqual(1);
      }
    }
  });

  it('le libellé suit la langue', () => {
    const fr = nav('ORG', ['ORGANIZER_ADMIN'], '/fr');
    const en = buildNav('ORG', canOf('ORGANIZER_ADMIN'), '/en', 'en', (k) => k);
    expect(byId(fr, 'ORG-01')?.label).toBe('Événements');
    expect(byId(en, 'ORG-01')?.label).toBe('nav.events');
    expect(byId(en, 'COM-04')?.href).toBe('/en/approvals');
  });

  it('chaque entrée a une icône dans la table fixe', () => {
    for (const p of ['PLT', 'OPE', 'ORG', 'SUP', 'MCH', 'STAFF'] as const) {
      for (const i of nav(p, ['ORGANIZER_ADMIN'], '/fr/events/' + EV)) {
        expect(NAV_ICONS[i.id]).toBe(i.icon);
      }
    }
  });
});

describe('buildNav : groupe événement et paramètres', () => {
  it('ORG-03 (route à [eventId]) est absente hors événement et prend l’événement choisi sinon', () => {
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr/events'), 'ORG-03')).toBeUndefined();
    const items = nav('ORG', ['ORGANIZER_ADMIN'], `/fr/events/${EV}`);
    expect(byId(items, 'ORG-03')).toMatchObject({ state: 'current', href: `/fr/events/${EV}` });
  });

  it('hors événement, le groupe garde seulement les écrans sans paramètre', () => {
    const EVENT_THEMES = ['event', 'people', 'field', 'money', 'settings'];
    const items = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/events').filter(
      (i) => EVENT_THEMES.includes(i.group) && i.id.startsWith('ORG-') && i.state === 'active',
    );
    expect(items.map((i) => i.id).sort()).toEqual([
      'ORG-09',
      'ORG-11',
      'ORG-13',
      'ORG-15',
      'ORG-21',
      'ORG-22',
      'ORG-23',
      'ORG-24',
    ]);
    expect(items.every((i) => i.state === 'active')).toBe(true);
    const inEvent = nav('ORG', ['ORGANIZER_ADMIN'], `/fr/events/${EV}`).filter((i) =>
      EVENT_THEMES.includes(i.group),
    );
    expect(inEvent.length).toBeGreaterThan(items.length);
    expect(byId(inEvent, 'ORG-06')?.state).toBe('active');
  });

  it('eventIdFromPath : routes à [eventId] seulement', () => {
    expect(eventIdFromPath(`/fr/events/${EV}`)).toBe(EV);
    expect(eventIdFromPath(`/en/finance/${EV}`)).toBe(EV);
    expect(eventIdFromPath(`/fr/finance/${EV}/cash/s1`)).toBe(EV);
    expect(eventIdFromPath('/fr/events')).toBeUndefined();
    expect(eventIdFromPath('/fr/media/abc')).toBeUndefined();
    expect(eventIdFromPath('/fr')).toBeUndefined();
  });

  it('14h : le commerçant a « Mes événements » en tête ; relevé et tableau de bord passent par l’événement', () => {
    const home = nav('MCH', ['MERCHANT_ADMIN'], '/fr/merchant');
    expect(byId(home, 'BO-14')).toMatchObject({ state: 'current', href: '/fr/merchant' });
    expect(byId(home, 'MCH-02')).toBeUndefined(); // atteint depuis le tableau de bord de l'événement
    expect(byId(home, 'BO-17')).toBeUndefined(); // groupe événement, absent sans événement choisi
    const inEvent = nav('MCH', ['MERCHANT_ADMIN'], `/fr/merchant/events/${EV}`);
    expect(byId(inEvent, 'BO-17')).toMatchObject({
      state: 'active',
      href: `/fr/merchant/events/${EV}/statement`,
    });
    expect(eventIdFromPath(`/fr/merchant/events/${EV}`)).toBe(EV);
    expect(eventIdFromPath(`/fr/merchant/events/${EV}/statement`)).toBe(EV);
  });

  it('14h : SUP-01, SUP-03 et SUP-07 mènent à leur page', () => {
    const items = nav('SUP', ['SUPERVISOR'], '/fr');
    expect(byId(items, 'SUP-01')).toMatchObject({ state: 'active', href: '/fr/supervision' });
    expect(byId(items, 'SUP-03')).toMatchObject({ state: 'active', href: '/fr/devices' });
    expect(byId(items, 'SUP-07')).toMatchObject({
      state: 'active',
      href: '/fr/supervision/blocked-vendors',
    });
    expect(byId(nav('SUP', ['SUPERVISOR'], '/fr/devices'), 'SUP-03')?.state).toBe('current');
  });
});

describe('entrées servies par un onglet existant (décision du porteur du 06/12)', () => {
  const ids = Object.keys(TAB_SERVED);

  it('la liste est celle de la décision', () => {
    expect(ids.sort()).toEqual(['ORG-19', 'SUP-09']);
  });

  it.each(Object.entries(TAB_SERVED))(
    '%s : la route existe et l’onglet est dans FINANCE_TABS',
    (id, s) => {
      const entry = SCREEN_MAP.find((e) => e.id === id)!;
      expect(entry.classement).toBe('servi'); // 14f : servis
      expect(entry.route).toBeNull(); // sinon la route appartiendrait à deux entrées
      expect(findByRoute('/finance/abc')?.route).toBe(s.route);
      expect(FINANCE_TABS.map((x) => x.key)).toContain(s.tab);
      const app = path.resolve(__dirname, '../../../src/app/[locale]/(staff)/finance/[eventId]');
      expect(fs.existsSync(path.join(app, 'page.tsx'))).toBe(true);
    },
  );

  it('sans événement choisi, l’entrée reste grisée (soon)', () => {
    const items = nav('SUP', ['SUPERVISOR'], '/fr');
    expect(byId(items, 'SUP-09')).toMatchObject({ state: 'soon', href: null });
  });

  it.each([
    ['ORG', 'ORGANIZER_ADMIN', 'ORG-19', 'statement'],
    ['SUP', 'SUPERVISOR', 'SUP-09', 'cash'],
  ] as const)(
    '%s / %s : %s mène à l’onglet %s quand un événement est choisi',
    (p, role, id, tab) => {
      const items = nav(p, [role], `/fr/finance/${EV}`);
      expect(byId(items, id)).toMatchObject({
        state: 'active',
        href: `/fr/finance/${EV}?tab=${tab}`,
      });
      // l’onglet affiché rend l’entrée courante
      expect(byId(nav(p, [role], `/fr/finance/${EV}`, `tab=${tab}`), id)?.state).toBe('current');
    },
  );

  it('forbidden si l’opération de l’onglet n’est pas permise', () => {
    // ORG-19 : onglet statement, `getPartyStatement` (pas SUPERVISOR)
    expect(OPERATION_ROLES.getPartyStatement as readonly string[]).not.toContain('SUPERVISOR');
    const denied = buildNav('ORG', canOf('SUPERVISOR'), `/fr/finance/${EV}`, 'fr', t);
    expect(byId(denied, 'ORG-19')).toMatchObject({ state: 'forbidden', href: null });
  });

  it('les versements de l’organisateur n’ont plus d’entrée (mission MU)', () => {
    const items = nav('ORG', ['ORGANIZER_ADMIN'], `/fr/finance/${EV}`);
    expect(byId(items, 'ORG-18')).toBeUndefined();
  });

  it('les entrées sans route ni onglet restent soon', () => {
    const items = nav('OPE', ['OPERATOR_ADMIN'], `/fr/finance/${EV}`);
    expect(byId(items, 'OPE-06')).toMatchObject({ state: 'active', href: '/fr/app-mode' });
    expect(byId(nav('SUP', ['SUPERVISOR'], '/fr'), 'SUP-06')).toMatchObject({ state: 'soon' });
  });
});

describe('écrans de mise en place et d’argent (mission 14f)', () => {
  const ope = (path: string, search = '') => nav('OPE', ['OPERATOR_ADMIN'], path, search);
  const org = (path: string) => nav('ORG', ['ORGANIZER_ADMIN'], path);

  it('OPE-09 : page des versements du prestataire, courante sur sa route', () => {
    expect(byId(ope('/fr'), 'OPE-09')).toMatchObject({ state: 'active', href: '/fr/payouts' });
    expect(byId(ope('/fr/payouts'), 'OPE-09')?.state).toBe('current');
  });

  it('OPE-01, OPE-06, OPE-11 et OPE-12 : liens actifs du prestataire', () => {
    const items = ope('/fr/organizers');
    expect(byId(items, 'OPE-01')).toMatchObject({ state: 'active', href: '/fr/dashboard' });
    expect(byId(items, 'OPE-06')).toMatchObject({ state: 'active', href: '/fr/app-mode' });
    expect(byId(items, 'OPE-11')).toMatchObject({ state: 'active', href: '/fr/preferences' });
    expect(byId(items, 'OPE-12')).toMatchObject({ state: 'active', href: '/fr/app-ledger' });
    expect(byId(ope('/fr/preferences'), 'OPE-11')?.state).toBe('current');
  });

  it('OPE-07 : page des réglages du prestataire, sans événement choisi (mission AU)', () => {
    expect(byId(ope('/fr/organizers'), 'OPE-07')).toMatchObject({
      state: 'active',
      href: '/fr/operator-settings',
    });
    expect(byId(ope('/fr/operator-settings'), 'OPE-07')?.state).toBe('current');
    // la page des réglages d'un événement reste celle de ORG-04, absente de la barre du prestataire
    expect(byId(ope(`/fr/events/${EV}/settings`), 'OPE-07')?.state).toBe('active');
  });

  it('OPE-07 reste absente de la barre des autres profils', () => {
    for (const p of ['PLT', 'ORG', 'SUP', 'MCH', 'STAFF'] as const) {
      expect(byId(nav(p, ['ORGANIZER_ADMIN'], `/fr/events/${EV}`), 'OPE-07')).toBeUndefined();
    }
  });

  it('organisateur : commerçants, personnel et lots sont des liens actifs de l’événement', () => {
    const items = org(`/fr/events/${EV}`);
    expect(byId(items, 'ORG-06')).toMatchObject({
      state: 'active',
      href: `/fr/events/${EV}/merchants`,
    });
    expect(byId(items, 'ORG-11')).toMatchObject({ state: 'active', href: '/fr/staff' });
    expect(byId(items, 'ORG-13')).toMatchObject({ state: 'active', href: '/fr/media/batches' });
  });

  it.each([
    [`/fr/events/${EV}/merchants/p1`, 'ORG-06'],
    ['/fr/devices/enrollment-codes', 'ORG-09'],
    ['/fr/media/batches/b1', 'ORG-13'],
    ['/fr/anomalies/a1', 'ORG-15'],
  ])('%s rend courante l’entrée %s de sa liste', (path, id) => {
    expect(byId(org(path), id)?.state).toBe('current');
  });

  it('MCH-04 : vendeurs, lien actif du commerçant seul', () => {
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr'), 'MCH-04')).toMatchObject({
      state: 'active',
      href: '/fr/vendors',
    });
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr'), 'MCH-04')).toBeUndefined();
  });

  it('COM-04 : visible de la plateforme, du prestataire, de l’organisateur et du superviseur', () => {
    for (const [p, r] of [
      ['PLT', 'PLATFORM_ADMIN'],
      ['OPE', 'OPERATOR_ADMIN'],
      ['ORG', 'ORGANIZER_ADMIN'],
      ['SUP', 'SUPERVISOR'],
    ] as const) {
      expect(byId(nav(p, [r], '/fr'), 'COM-04')).toMatchObject({ href: '/fr/approvals' });
    }
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr'), 'COM-04')).toBeUndefined();
  });

  it('une entrée de la mission est absente de la barre d’un profil qui n’en a pas le droit', () => {
    for (const id of ['OPE-01', 'OPE-06', 'OPE-11', 'OPE-12', 'OPE-09']) {
      for (const p of ['PLT', 'ORG', 'SUP', 'MCH', 'STAFF'] as const) {
        expect(byId(nav(p, ['ORGANIZER_ADMIN'], '/fr'), id)).toBeUndefined();
      }
    }
  });

  it('classement : 20 servis, OPE-12 seul partiel avec ses manques nommés', () => {
    const ids = [
      'ORG-06',
      'ORG-07',
      'ORG-08',
      'ORG-09',
      'ORG-10',
      'ORG-11',
      'ORG-12',
      'ORG-13',
      'ORG-16',
      'ORG-19',
      'OPE-09',
      'SUP-09',
      'MCH-04',
      'MCH-05',
      'COM-04',
      'COM-05',
      'OPE-06',
      'OPE-07',
      'OPE-01',
      'OPE-11',
      'OPE-12',
    ];
    const entries = ids.map((id) => SCREEN_MAP.find((e) => e.id === id)!);
    expect(entries.filter((e) => e.classement === 'servi')).toHaveLength(20);
    const partiels = entries.filter((e) => e.classement === 'partiel').map((e) => e.id);
    expect(partiels.sort()).toEqual(['OPE-12']);
    for (const e of entries.filter((x) => x.classement === 'partiel')) {
      expect(e.manques.length).toBeGreaterThan(0);
    }
  });
});

describe('14m : écrans nouveaux atteignables depuis le menu', () => {
  it('COM-08 : notifications, dans la barre de chaque profil', () => {
    const ROLE: Record<string, string> = {
      PLT: 'PLATFORM_ADMIN',
      OPE: 'OPERATOR_ADMIN',
      ORG: 'ORGANIZER_ADMIN',
      SUP: 'SUPERVISOR',
      MCH: 'MERCHANT_ADMIN',
      STAFF: 'CASHIER',
    };
    for (const [profile, role] of Object.entries(ROLE)) {
      expect(byId(nav(profile as Profile, [role], '/fr'), 'COM-08')).toMatchObject({
        state: 'active',
        href: '/fr/notifications',
      });
    }
    expect(byId(nav('OPE', ['OPERATOR_ADMIN'], '/fr/notifications'), 'COM-08')?.state).toBe(
      'current',
    );
  });

  it('OPE-14 : portefeuilles bloqués, pour le prestataire seul', () => {
    expect(byId(nav('OPE', ['OPERATOR_ADMIN'], '/fr'), 'OPE-14')).toMatchObject({
      state: 'active',
      href: '/fr/operator/blocked-wallets',
    });
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr'), 'OPE-14')).toBeUndefined();
    const denied = buildNav('OPE', canOf('ORGANIZER_ADMIN'), '/fr', 'fr', t);
    expect(byId(denied, 'OPE-14')).toMatchObject({ state: 'forbidden', href: null });
  });

  it('SUP-08 : demandes d’annulation, dans le thème Argent du superviseur', () => {
    expect(byId(nav('SUP', ['SUPERVISOR'], '/fr'), 'SUP-08')).toBeUndefined();
    const inEvent = nav('SUP', ['SUPERVISOR'], `/fr/events/${EV}/sale-reversal-requests`);
    expect(byId(inEvent, 'SUP-08')).toMatchObject({
      state: 'current',
      href: `/fr/events/${EV}/sale-reversal-requests`,
    });
  });

  it.each([
    ['MCH-06', '/fr/merchant/catalog'],
    ['MCH-07', '/fr/merchant/payouts'],
    ['MCH-08', '/fr/merchant/admins'],
  ])('%s : page du commerçant', (id, href) => {
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr/merchant'), id)).toMatchObject({
      state: 'active',
      href,
    });
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], href), id)?.state).toBe('current');
  });

  it('chaque écran de la mission est servi, sauf OPE-12 (mission H) ; ORG-12 est servi par la mission E', () => {
    const IDS = [
      'SUP-08',
      'OPE-14',
      'COM-08',
      'PLT-01',
      'PLT-09',
      'COM-06',
      'ORG-15',
      'MCH-06',
      'MCH-07',
      'MCH-08',
      'BO-17',
    ];
    for (const id of IDS) expect(SCREEN_MAP.find((e) => e.id === id)?.classement).toBe('servi');
    const ope12 = SCREEN_MAP.find((e) => e.id === 'OPE-12')!;
    const org12 = SCREEN_MAP.find((e) => e.id === 'ORG-12')!;
    expect(ope12.manques.join(' ')).toContain('mission H');
    expect(org12.classement).toBe('servi');
    expect(org12.route).toBe('/[locale]/staff');
    expect(org12.manques).toEqual([]);
  });

  it('OPE-14 : l’ancienne note « réservée à ORGANIZER_ADMIN » a disparu', () => {
    const e = SCREEN_MAP.find((x) => x.id === 'OPE-14')!;
    expect(JSON.stringify(e)).not.toContain('ORGANIZER_ADMIN');
    expect(OPERATION_ROLES.requestWalletUnblock).toEqual(['OPERATOR_ADMIN']);
  });
});

describe('libellés', () => {
  it('chaque libellé de la carte et clé de barre existe en fr et en', () => {
    for (const k of Object.keys(frCommon).filter((k) => /^(nav|shell)\./.test(k))) {
      expect((enCommon as Record<string, string>)[k]).toBeTruthy();
    }
  });
});

describe('écrans du prestataire et de la plateforme (mission 14d)', () => {
  it('PLATFORM_ADMIN : PLT-01, PLT-02 et PLT-05 sont des liens actifs', () => {
    const items = nav('PLT', ['PLATFORM_ADMIN'], '/fr');
    expect(byId(items, 'PLT-02')).toMatchObject({ state: 'active', href: '/fr/operators' });
    expect(byId(items, 'PLT-05')).toMatchObject({ state: 'active', href: '/fr/jurisdictions' });
    expect(byId(items, 'PLT-01')).toMatchObject({ state: 'active', href: '/fr/platform' });
  });

  it('OPERATOR_ADMIN : OPE-02 et OPE-08 sont des liens actifs', () => {
    const items = nav('OPE', ['OPERATOR_ADMIN'], '/fr');
    expect(byId(items, 'OPE-02')).toMatchObject({ state: 'active', href: '/fr/organizers' });
    expect(byId(items, 'OPE-08')).toMatchObject({ state: 'active', href: '/fr/tag-keys' });
  });

  it('une fiche ou un détail rend courante l’entrée de sa liste', () => {
    const plt = (p: string) => nav('PLT', ['PLATFORM_ADMIN'], p);
    const ope = (p: string) => nav('OPE', ['OPERATOR_ADMIN'], p);
    expect(byId(plt('/fr/operators/op-1'), 'PLT-02')?.state).toBe('current');
    expect(byId(plt('/fr/jurisdictions/p-1'), 'PLT-05')?.state).toBe('current');
    expect(byId(ope('/fr/organizers/o-1'), 'OPE-02')?.state).toBe('current');
    expect(byId(ope('/fr/tag-keys/3'), 'OPE-08')?.state).toBe('current');
  });

  it('un rôle sans les droits voit l’entrée grisée, sans lien', () => {
    const denied = buildNav('OPE', canOf('SUPERVISOR'), '/fr', 'fr', t);
    expect(byId(denied, 'OPE-08')).toMatchObject({ state: 'forbidden', href: null });
  });

  it('les fenêtres (PLT-04, PLT-06, OPE-03, OPE-05) n’ont pas d’entrée de barre', () => {
    for (const id of ['PLT-04', 'PLT-06', 'OPE-03', 'OPE-05']) {
      expect(SCREEN_MAP.find((e) => e.id === id)?.nav).toBeNull();
    }
  });
});

describe('cycle de l’événement de l’organisateur (mission 14e)', () => {
  const ORG_ONLY = ['ORG-04', 'ORG-05', 'ORG-17'] as const;
  const SEGMENT = { 'ORG-04': 'settings', 'ORG-05': 'offline', 'ORG-17': 'closing' } as const;
  const ROLES = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'SUPERVISOR'] as const;
  const PROFILE = { PLATFORM_ADMIN: 'PLT', OPERATOR_ADMIN: 'OPE', SUPERVISOR: 'SUP' } as const;

  it.each(ORG_ONLY.map((id) => [id] as const))(
    'ORGANIZER_ADMIN : %s est un lien actif de l’événement choisi, courant sur sa page',
    (id) => {
      const href = `/fr/events/${EV}/${SEGMENT[id]}`;
      const items = nav('ORG', ['ORGANIZER_ADMIN'], `/fr/events/${EV}`);
      expect(byId(items, id)).toMatchObject({ state: 'active', href });
      expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], href), id)?.state).toBe('current');
    },
  );

  it('ORG-02 et ORG-20 n’ont pas d’entrée de barre ; /events/new rend ORG-01 courante', () => {
    expect(SCREEN_MAP.find((e) => e.id === 'ORG-02')?.nav).toBeNull();
    expect(SCREEN_MAP.find((e) => e.id === 'ORG-20')?.nav).toBeNull();
    const items = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/events/new');
    expect(byId(items, 'ORG-01')?.state).toBe('current');
  });

  it('seules ORG-04, ORG-05 et ORG-17 sont réservées à l’organisateur ; ORG-01 reste visible', () => {
    for (const id of ORG_ONLY) {
      expect(SCREEN_MAP.find((e) => e.id === id)?.nav?.profiles).toEqual(['ORG']);
    }
    const profiles = SCREEN_MAP.find((e) => e.id === 'ORG-01')?.nav?.profiles;
    expect(profiles).toEqual(['PLT', 'OPE', 'ORG', 'SUP']);
  });

  it.each(ROLES.map((r) => [r] as const))(
    '%s : aucune entrée réservée à l’organisateur, ORG-01 visible',
    (role) => {
      const items = nav(PROFILE[role], [role], `/fr/events/${EV}`);
      for (const id of ORG_ONLY) expect(byId(items, id)).toBeUndefined();
      expect(byId(items, 'ORG-01')).toBeDefined();
    },
  );
});

describe('mission AU : écrans nouveaux et fusions (FR-004, FR-005)', () => {
  it('PLT-12, OPE-19 et ORG-24 : liens actifs dans le thème Argent ou Personnes', () => {
    expect(byId(nav('PLT', ['PLATFORM_ADMIN'], '/fr'), 'PLT-12')).toMatchObject({
      group: 'money',
      state: 'active',
      href: '/fr/platform/fee-rules',
    });
    expect(byId(nav('OPE', ['OPERATOR_ADMIN'], '/fr'), 'OPE-19')).toMatchObject({
      group: 'money',
      state: 'active',
      href: '/fr/account-mappings',
    });
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr'), 'OPE-19')).toMatchObject({
      state: 'active',
    });
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], '/fr'), 'ORG-24')).toMatchObject({
      group: 'people',
      state: 'active',
      href: '/fr/vendors',
    });
  });

  it('la page vendors rend courante l’entrée du profil : MCH-04 pour le commerçant, ORG-24 sinon', () => {
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr/vendors'), 'MCH-04')?.state).toBe('current');
    const org = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/vendors');
    expect(byId(org, 'ORG-24')?.state).toBe('current');
    expect(org.filter((i) => i.state === 'current')).toHaveLength(1);
    expect(byId(org, 'MCH-04')).toBeUndefined();
  });

  it('PLT-12 est refusée au prestataire (écran de la plateforme) et ORG-24 au commerçant', () => {
    expect(byId(nav('OPE', ['OPERATOR_ADMIN'], '/fr'), 'PLT-12')).toBeUndefined();
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr'), 'ORG-24')).toBeUndefined();
    const denied = buildNav('PLT', canOf('OPERATOR_ADMIN'), '/fr', 'fr', t);
    expect(byId(denied, 'PLT-12')).toMatchObject({ state: 'forbidden', href: null });
  });

  it.each(['BO-06', 'BO-07', 'BO-08', 'BO-16'])(
    '%s est fondu : aucune entrée de menu, la route reste pour la redirection',
    (id) => {
      const e = SCREEN_MAP.find((x) => x.id === id)!;
      expect(e.nav).toBeNull();
      expect(e.fondu_dans?.length).toBeGreaterThan(0);
      expect(e.route).not.toBeNull();
    },
  );

  it('le détail d’un lot (ORG-13b) rend courante l’entrée ORG-13', () => {
    const items = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/media/batches/b1');
    expect(byId(items, 'ORG-13')?.state).toBe('current');
  });
});

describe('FR-004 : sept thèmes, dans le même ordre pour tous les profils', () => {
  const PROFILES = [
    ['PLT', 'PLATFORM_ADMIN'],
    ['OPE', 'OPERATOR_ADMIN'],
    ['ORG', 'ORGANIZER_ADMIN'],
    ['SUP', 'SUPERVISOR'],
    ['MCH', 'MERCHANT_ADMIN'],
    ['STAFF', 'CASHIER'],
  ] as const;

  it('NAV_THEMES : Accueil, Événement, Personnes, Terrain, Argent, Contrôle, Réglages', () => {
    expect([...NAV_THEMES]).toEqual([
      'main',
      'event',
      'people',
      'field',
      'money',
      'control',
      'settings',
    ]);
  });

  it('chaque entrée de la carte est rangée dans l’un des sept thèmes', () => {
    for (const e of SCREEN_MAP) {
      if (e.nav)
        expect({ id: e.id, ok: NAV_THEMES.includes(e.nav.group) }).toMatchObject({ ok: true });
    }
  });

  it.each(PROFILES)('%s : les thèmes présents suivent l’ordre des sept thèmes', (p, role) => {
    for (const path of ['/fr', `/fr/events/${EV}`]) {
      const groups = nav(p, [role], path).map((i) => i.group);
      const ranks = groups.map((g) => NAV_THEMES.indexOf(g));
      expect(ranks.every((r) => r >= 0)).toBe(true);
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it('un thème vide pour un rôle est masqué, jamais déplacé', () => {
    // le profil de terrain n'a ni Personnes ni Argent : ses entrées gardent leur thème
    const groups = new Set(nav('STAFF', ['CASHIER'], '/fr').map((i) => i.group));
    expect(groups.has('people')).toBe(false);
    expect(groups.has('money')).toBe(false);
    const ent = nav('STAFF', ['CASHIER'], '/fr');
    expect(byId(ent, 'BO-02')?.group).toBe('field');
  });
});
