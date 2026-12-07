import fs from 'node:fs';
import path from 'node:path';
import type { OperationId } from '@/generated/operation-roles';
import { OPERATION_ROLES } from '@/generated/operation-roles';
import { FINANCE_TABS } from '@/features/finance/tabs';
import frCommon from '@/i18n/common.fr.json';
import enCommon from '@/i18n/common.en.json';
import {
  NAV_ICONS,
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
    const items = nav('SUP', ['SUPERVISOR'], '/fr');
    expect(byId(items, 'SUP-01')).toMatchObject({ state: 'soon', href: null });
    expect(byId(items, 'SUP-03')).toMatchObject({ state: 'soon', href: null });
    expect(byId(items, 'BO-01')).toMatchObject({ state: 'current', href: '/fr' });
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
    const items = nav('ORG', ['ORGANIZER_ADMIN'], '/fr/events').filter((i) => i.group === 'event');
    expect(items.map((i) => i.id).sort()).toEqual(['ORG-09', 'ORG-15']);
    expect(items.every((i) => i.state === 'active')).toBe(true);
    const inEvent = nav('ORG', ['ORGANIZER_ADMIN'], `/fr/events/${EV}`).filter(
      (i) => i.group === 'event',
    );
    expect(inEvent.length).toBeGreaterThan(items.length);
    expect(byId(inEvent, 'ORG-06')?.state).toBe('soon');
  });

  it('eventIdFromPath : routes à [eventId] seulement', () => {
    expect(eventIdFromPath(`/fr/events/${EV}`)).toBe(EV);
    expect(eventIdFromPath(`/en/finance/${EV}`)).toBe(EV);
    expect(eventIdFromPath(`/fr/finance/${EV}/cash/s1`)).toBe(EV);
    expect(eventIdFromPath('/fr/events')).toBeUndefined();
    expect(eventIdFromPath('/fr/media/abc')).toBeUndefined();
    expect(eventIdFromPath('/fr')).toBeUndefined();
  });

  it('MCH-02 (impasse /sales sans événement) est grisée', () => {
    expect(byId(nav('MCH', ['MERCHANT_ADMIN'], '/fr'), 'MCH-02')).toMatchObject({
      state: 'soon',
      href: null,
    });
  });
});

describe('entrées servies par un onglet existant (décision du porteur du 06/12)', () => {
  const ids = Object.keys(TAB_SERVED);

  it('la liste est celle de la décision', () => {
    expect(ids.sort()).toEqual(['MCH-07', 'OPE-09', 'ORG-18', 'ORG-19', 'SUP-09']);
  });

  it.each(Object.entries(TAB_SERVED))(
    '%s : la route existe et l’onglet est dans FINANCE_TABS',
    (id, s) => {
      const entry = SCREEN_MAP.find((e) => e.id === id)!;
      expect(entry.classement).toBe('partiel');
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
    ['ORG', 'ORGANIZER_ADMIN', 'ORG-18', 'payouts'],
    ['ORG', 'ORGANIZER_ADMIN', 'ORG-19', 'statement'],
    ['OPE', 'OPERATOR_ADMIN', 'OPE-09', 'payouts'],
    ['SUP', 'SUPERVISOR', 'SUP-09', 'cash'],
    ['MCH', 'MERCHANT_ADMIN', 'MCH-07', 'statement'],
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
    // ORG-18 : onglet payouts, opérations listPayoutEntitlements et listPayouts (pas SUPERVISOR)
    const ops = FINANCE_TABS.find((x) => x.key === 'payouts')!.ops;
    expect(
      ops.some((op) => !(OPERATION_ROLES[op] as readonly string[]).includes('SUPERVISOR')),
    ).toBe(true);
    const denied = buildNav('ORG', canOf('SUPERVISOR'), `/fr/finance/${EV}`, 'fr', t);
    expect(byId(denied, 'ORG-18')).toMatchObject({ state: 'forbidden', href: null });
    // MCH-07 : getPartyStatement permis à MERCHANT_ADMIN, mais pas listCashSessions
    const mch = nav('MCH', ['MERCHANT_ADMIN'], `/fr/finance/${EV}`);
    expect(byId(mch, 'MCH-07')?.state).toBe('active');
  });

  it('les autres entrées sans route restent soon', () => {
    const items = nav('OPE', ['OPERATOR_ADMIN'], `/fr/finance/${EV}`);
    for (const id of ['OPE-06', 'OPE-07']) {
      expect(byId(items, id)).toMatchObject({ state: 'soon', href: null });
    }
    expect(byId(nav('ORG', ['ORGANIZER_ADMIN'], `/fr/events/${EV}`), 'ORG-06')?.state).toBe('soon');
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
