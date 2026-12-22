import type { OperationId } from '@/generated/operation-roles';
import { FINANCE_TABS, type FinanceTab } from '@/features/finance/tabs';
import type { IconName } from '@/components/ui/icon';
import type { Locale, TFunction } from '@/lib/i18n';
import type { Profile } from './profile';
import { SCREEN_MAP, findByRoute, type NavGroup, type ScreenMapEntry } from './screen-map';
import { LOCALE_PREFIX } from '@/lib/i18n/locales';

export type NavState = 'active' | 'current' | 'soon' | 'forbidden';

export interface NavItem {
  id: string;
  label: string;
  href: string | null;
  state: NavState;
  icon: IconName;
  group: NavGroup;
}

/**
 * Les sept thèmes du menu, dans cet ordre pour tous les profils (FR-004) : Accueil, Événement, Personnes,
 * Terrain, Argent, Contrôle, Réglages. Un thème vide pour un rôle est masqué, jamais déplacé. `staff` ne
 * porte aucune entrée : « Mon compte » est le bloc fixe du bas de la barre (COM-07).
 */
export const NAV_THEMES: readonly NavGroup[] = [
  'main',
  'event',
  'people',
  'field',
  'money',
  'control',
  'settings',
];
const GROUP_ORDER: readonly NavGroup[] = [...NAV_THEMES, 'staff'];

/** Icône de chaque entrée de barre : table fixe, l'identifiant vient de la carte des écrans. */
export const NAV_ICONS: Readonly<Record<string, IconName>> = {
  'COM-04': 'shield-check',
  'COM-06': 'scroll-text',
  'COM-08': 'bell',
  'PLT-01': 'layout-dashboard',
  'PLT-02': 'building',
  'PLT-05': 'globe',
  'PLT-07': 'banknote',
  'PLT-08': 'calendar',
  'PLT-09': 'settings',
  'PLT-10': 'users',
  'PLT-11': 'banknote',
  'PLT-12': 'banknote',
  'OPE-01': 'layout-dashboard',
  'OPE-02': 'building',
  'OPE-06': 'credit-card',
  'OPE-07': 'settings',
  'OPE-08': 'lock',
  'OPE-09': 'banknote',
  'OPE-11': 'settings',
  'OPE-12': 'scroll-text',
  'OPE-13': 'users',
  'OPE-14': 'lock',
  'OPE-15': 'shield-check',
  'OPE-16': 'scroll-text',
  'OPE-17': 'settings',
  'OPE-19': 'scroll-text',
  'ORG-01': 'calendar',
  'ORG-03': 'layout-dashboard',
  'ORG-04': 'settings',
  'ORG-05': 'clock',
  'ORG-06': 'store',
  'ORG-09': 'monitor-smartphone',
  'ORG-11': 'users',
  'ORG-13': 'nfc',
  'ORG-15': 'triangle-alert',
  'ORG-17': 'flag',
  'ORG-18': 'banknote',
  'ORG-19': 'file-text',
  'ORG-21': 'shield-check',
  'ORG-22': 'scroll-text',
  'ORG-23': 'banknote',
  'ORG-24': 'users',
  'SUP-01': 'layout-dashboard',
  'SUP-02': 'bell',
  'SUP-03': 'monitor-smartphone',
  'SUP-06': 'nfc',
  'SUP-07': 'lock',
  'SUP-08': 'credit-card',
  'SUP-09': 'banknote',
  'SUP-10': 'search',
  'MCH-01': 'layout-dashboard',
  'MCH-02': 'banknote',
  'MCH-04': 'users',
  'MCH-06': 'store',
  'MCH-07': 'file-text',
  'MCH-08': 'users',
  'BO-01': 'layout-dashboard',
  'BO-02': 'search',
  'BO-03': 'nfc',
  'BO-05': 'smartphone',
  'BO-09': 'credit-card',
  'BO-14': 'store',
  'BO-15': 'banknote',
  'BO-16': 'credit-card',
  'BO-17': 'file-text',
  'BO-18': 'banknote',
};

/**
 * Les écrans de l'ancienne barre gardent leur libellé (les parcours e2e cherchent le lien par ce texte).
 */
export const NAV_LABEL_KEYS: Readonly<Record<string, string>> = {
  'ORG-01': 'nav.events',
  'ORG-09': 'nav.devices',
  'ORG-15': 'nav.anomalies',
  'COM-04': 'nav.approvals',
  'BO-01': 'nav.dashboard',
  'BO-02': 'nav.search',
  'BO-03': 'nav.media',
  'BO-05': 'nav.phoneModels',
  'BO-09': 'nav.psp',
};

/**
 * Entrées `partiel` sans page propre dont un onglet existant de la page des finances sert l'écran
 * (décision du porteur du 06/12/2026). L'entrée n'a de lien que si un événement est choisi ; l'opération
 * de l'onglet décide de l'état `forbidden`. Les autres entrées sans route restent `soon`.
 */
export const TAB_SERVED: Readonly<Record<string, { route: string; tab: FinanceTab }>> = {
  'ORG-18': { route: '/[locale]/finance/[eventId]', tab: 'payouts' },
  'ORG-19': { route: '/[locale]/finance/[eventId]', tab: 'statement' },
  'SUP-09': { route: '/[locale]/finance/[eventId]', tab: 'cash' },
};

/**
 * Entrées sans route propre dont la page d'un autre écran sert l'écran. Sans événement choisi, l'entrée
 * reste `soon`. Les opérations de l'entrée décident de l'état `forbidden`. (OPE-07 a sa propre page depuis
 * la mission AU : `operator-settings`.)
 */
export const SHARED_ROUTE: Readonly<Record<string, string>> = {
  // 14h : SUP-03 est la liste des terminaux (route de ORG-09), bornée à l'événement de l'espace du superviseur.
  'SUP-03': '/[locale]/devices',
  // 14k : ORG-21 et ORG-22 sont les pages de OPE-15 et OPE-16, bornées à l'événement par `?event=`.
  'ORG-21': '/[locale]/kyc',
  'ORG-22': '/[locale]/reconciliation',
};

const stripLocale = (pathname: string): string => pathname.replace(LOCALE_PREFIX, '');

const isParam = (segment: string): boolean => /^\[.+\]$/.test(segment);

/** `eventId` de la route courante, quand la page courante est servie par une route à `[eventId]`. */
export function eventIdFromPath(pathname: string): string | undefined {
  const path = stripLocale(pathname);
  const entry = findByRoute(path);
  if (!entry?.route) return undefined;
  const segments = entry.route.split('/').filter(Boolean).slice(1); // sans `[locale]`
  const parts = path.split('/').filter(Boolean);
  const index = segments.indexOf('[eventId]');
  return index >= 0 ? parts[index] : undefined;
}

/** Détail sans entrée propre (clé, profil) : l'entrée de la liste, par le chemin du parent. */
function findParent(path: string): ScreenMapEntry | undefined {
  const parts = path.split('/').filter(Boolean);
  for (let n = parts.length - 1; n > 0; n -= 1) {
    const parent = findByRoute(`/${parts.slice(0, n).join('/')}`);
    if (parent) return parent;
  }
  return undefined;
}

/** Entrée de barre dont la page courante est l'écran ou l'un de ses écrans de détail. */
function currentId(entries: readonly ScreenMapEntry[], path: string): string | undefined {
  const cur = findByRoute(path) ?? findParent(path);
  if (!cur) return undefined;
  if (entries.some((e) => e.id === cur.id)) return cur.id;
  // Une route servie par deux profils (`vendors` : MCH-04 et ORG-24) : l'entrée du profil qui porte la route.
  const sameRoute = entries.find((e) => e.route !== null && e.route === cur.route);
  if (sameRoute) return sameRoute.id;
  if (cur.route === null) return undefined;
  let best: ScreenMapEntry | undefined;
  for (const e of entries) {
    if (e.route === null || e.route === '/[locale]') continue;
    if (cur.route.startsWith(`${e.route}/`) && (!best || e.route.length > best.route!.length)) {
      best = e;
    }
  }
  return best?.id;
}

function resolveRoute(route: string, locale: Locale, eventId: string | undefined): string | null {
  const segments = route.split('/').filter(Boolean).slice(1);
  const out: string[] = [];
  for (const [i, seg] of segments.entries()) {
    if (!isParam(seg)) {
      out.push(seg);
    } else if (seg === '[eventId]' && eventId) {
      out.push(eventId);
    } else if (seg === '[eventId]') {
      return null;
    } else {
      // Autre paramètre : la liste parente, si une page la sert.
      const parent = `/[locale]${i > 0 ? `/${segments.slice(0, i).join('/')}` : ''}`;
      return SCREEN_MAP.some((e) => e.route === parent)
        ? resolveRoute(parent, locale, eventId)
        : null;
    }
  }
  return `/${[locale, ...out].join('/')}`;
}

function label(entry: ScreenMapEntry, t: TFunction): string {
  return t(NAV_LABEL_KEYS[entry.id] ?? `nav.${entry.id}`);
}

/**
 * Barre latérale d'un profil, calculée depuis la carte des écrans et les droits actuels. Aucun appel d'API,
 * aucune garde : griser n'est pas protéger (C-005). `search` sert seulement à repérer l'onglet courant.
 */
export function buildNav(
  profile: Profile,
  can: (op: OperationId) => boolean,
  pathname: string,
  locale: Locale,
  t: TFunction,
  search = '',
): NavItem[] {
  const path = stripLocale(pathname);
  const eventId = eventIdFromPath(pathname);
  const entries = SCREEN_MAP.filter((e) => e.nav?.profiles.includes(profile)).sort(
    (a, b) =>
      GROUP_ORDER.indexOf(a.nav!.group) - GROUP_ORDER.indexOf(b.nav!.group) ||
      a.nav!.order - b.nav!.order,
  );
  const cur = findByRoute(path);
  const curTab = new URLSearchParams(search).get('tab');
  // Une page partagée (OPE-07) rend courante l'entrée qui la sert, pas l'entrée de sa liste parente.
  const sharedId = entries.find((e) => SHARED_ROUTE[e.id] && cur?.route === SHARED_ROUTE[e.id])?.id;
  const curId = sharedId ?? currentId(entries, path);

  const needsEvent = new Set<string>();
  const items = entries.map((e): NavItem => {
    const base = { id: e.id, label: label(e, t), icon: NAV_ICONS[e.id] ?? 'file-text' };
    const group = e.nav!.group;
    const served = TAB_SERVED[e.id];
    const soon = (): NavItem => ({ ...base, group, href: null, state: 'soon' });

    const shared = SHARED_ROUTE[e.id];
    const route = served?.route ?? shared ?? e.route;
    const ops: readonly OperationId[] = served
      ? (FINANCE_TABS.find((tab) => tab.key === served.tab)?.ops ?? [])
      : e.operations;
    if ((e.classement === 'manquant' && !served) || route === null) return soon();
    const href = resolveRoute(route, locale, eventId);
    if (href === null) {
      if (eventId === undefined && !served && !shared && route.includes('[eventId]'))
        needsEvent.add(e.id);
      return soon();
    }
    if (!ops.every((op) => can(op))) return { ...base, group, href: null, state: 'forbidden' };
    const target = served ? `${href}?tab=${served.tab}` : href;
    const isCurrent = served
      ? cur?.route === served.route && curTab === served.tab
      : curId === e.id;
    return { ...base, group, href: target, state: isCurrent ? 'current' : 'active' };
  });

  // Sans événement choisi, une entrée qui en demande un (quel que soit son thème) ne figure pas au menu ;
  // le groupe `event` ne garde que les écrans qui n'en demandent pas.
  return items.filter(
    (i) =>
      !needsEvent.has(i.id) &&
      (i.group !== 'event' ||
        eventId !== undefined ||
        i.state === 'active' ||
        i.state === 'current'),
  );
}
