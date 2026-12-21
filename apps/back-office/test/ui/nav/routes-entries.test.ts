import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCREEN_MAP, SHARED_ROUTE, TAB_SERVED, type ScreenMapEntry } from '@/lib/nav';

/**
 * FR-004, SC-003 : aucune route orpheline. Chaque `page.tsx` de `(staff)` est, au choix :
 *  1. une entrée de menu d'au moins un profil (ou la page qu'une entrée de menu sert) ;
 *  2. une route fondue dont la page redirige (liste : `fondu_dans` de la carte) ;
 *  3. un écran de la carte qui a un lien entrant déclaré par sa fiche (`vient_de` / `mene_a` de
 *     `screens.json`) depuis un écran lui-même atteignable ;
 *  4. une route sans écran de carte, avec un lien entrant explicite ci-dessous, dont la présence dans le
 *     code de l'écran source est vérifiée.
 * Toute route nouvelle non inscrite fait échouer ce test.
 */
const APP = resolve(__dirname, '../../..');
const ROOT = resolve(APP, '../..');
const STAFF_DIR = resolve(APP, 'src/app/[locale]/(staff)');

/** Routes `page.tsx` de `(staff)`, au motif `/[locale]/…`. */
function pageRoutes(): string[] {
  const out: string[] = [];
  const walk = (dir: string, rel: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        // Les groupes `(x)` et les dossiers privés `_x` ne sont pas des segments d'adresse.
        const seg = /^\(.*\)$|^_/.test(name) ? '' : `/${name}`;
        walk(full, rel + seg);
      } else if (name === 'page.tsx') {
        out.push(`/[locale]${rel}`);
      }
    }
  };
  walk(STAFF_DIR, '');
  return out.sort();
}

const pageFile = (route: string) =>
  resolve(STAFF_DIR, route.replace('/[locale]', '').replace(/^\//, ''), 'page.tsx');

/**
 * Routes sans écran de carte (ou sans entrée propre) dont le lien entrant est dans le code : le fichier
 * source (depuis `src/`) contient le motif qui construit l'adresse.
 */
const INCOMING: Readonly<Record<string, { from: string; needle: string }>> = {
  '/[locale]/account': {
    from: 'app/[locale]/(staff)/shell/side-nav.tsx',
    needle: '/account',
  },
  '/[locale]/account/profile': {
    from: 'features/account/account-screen.tsx',
    needle: 'account/profile',
  },
  '/[locale]/events/[eventId]/charts': {
    from: 'features/events/event-detail.tsx',
    needle: '/charts',
  },
  '/[locale]/events/[eventId]/audience': {
    from: 'features/events/event-detail.tsx',
    needle: '/audience',
  },
  '/[locale]/jurisdictions/[profileId]': {
    from: 'features/jurisdictions/profile-list.tsx',
    needle: 'jurisdictions/',
  },
  '/[locale]/tag-keys/[keyIndex]': {
    from: 'features/tag-keys/tag-keys-list.tsx',
    needle: 'tag-keys/',
  },
  '/[locale]/profiles/[kind]/[id]': {
    from: 'features/staff/staff-screen.tsx',
    needle: '/profiles/',
  },
  // Détail d'une recharge PSP : lien depuis une anomalie `PSP_TOPUP_*` (WP13).
  '/[locale]/topups/psp/[topupId]': {
    from: 'features/anomalies/psp-topup-link.tsx',
    needle: 'topups/psp',
  },
};

interface Fiche {
  id: string;
  vient_de: string[];
  mene_a: string[];
}
const FICHES = new Map(
  (
    JSON.parse(
      readFileSync(resolve(ROOT, 'docs/maquettes-backoffice-v2/screens.json'), 'utf8'),
    ) as Fiche[]
  ).map((f) => [f.id, f]),
);
const ID_RE = /\b(?:COM|PLT|OPE|ORG|SUP|MCH|BO)-\d{2}b?\b/g;
const idsIn = (lines: readonly string[]) => lines.flatMap((l) => l.match(ID_RE) ?? []);

/** Routes servies par une entrée de menu : la route de l'entrée, ou la page d'un onglet / d'un écran partagé. */
function menuRoutes(): Set<string> {
  const routes = new Set<string>();
  for (const e of SCREEN_MAP) {
    if (e.nav === null) continue;
    if (e.route !== null) routes.add(e.route);
    const served = TAB_SERVED[e.id]?.route ?? SHARED_ROUTE[e.id];
    if (served) routes.add(served);
  }
  return routes;
}

/** Écrans atteignables : entrées de menu, puis tout écran lié par `mene_a` / `vient_de` à un écran atteint. */
function reachableIds(): Set<string> {
  const fused = new Set(SCREEN_MAP.filter((e) => e.fondu_dans && e.nav === null).map((e) => e.id));
  const reached = new Set(SCREEN_MAP.filter((e) => e.nav !== null).map((e) => e.id));
  for (let changed = true; changed; ) {
    changed = false;
    for (const e of SCREEN_MAP) {
      if (reached.has(e.id) || fused.has(e.id)) continue;
      const fiche = FICHES.get(e.id);
      const from = idsIn(fiche?.vient_de ?? []);
      const linked =
        from.some((id) => reached.has(id)) ||
        [...reached].some((id) => idsIn(FICHES.get(id)?.mene_a ?? []).includes(e.id));
      if (linked) {
        reached.add(e.id);
        changed = true;
      }
    }
  }
  return reached;
}

type Cause = 'menu' | 'fondue' | 'lien-carte' | 'lien-entrant';

/** Pourquoi une route n'est pas orpheline (`undefined` : elle l'est). */
export function whyReachable(route: string): Cause | undefined {
  if (menuRoutes().has(route)) return 'menu';
  const entries = SCREEN_MAP.filter((e) => e.route === route);
  if (entries.some((e) => e.fondu_dans)) return 'fondue';
  const reached = reachableIds();
  if (entries.some((e: ScreenMapEntry) => reached.has(e.id))) return 'lien-carte';
  if (INCOMING[route]) return 'lien-entrant';
  return undefined;
}

describe('T030 : aucune route orpheline (FR-004)', () => {
  const routes = pageRoutes();

  it('la liste des pages est lue sur le disque (garde contre un parcours vide)', () => {
    expect(routes.length).toBeGreaterThan(60);
    expect(routes).toContain('/[locale]/platform/fee-rules');
    expect(routes).toContain('/[locale]/operator-settings');
  });

  it.each(routes.map((r) => [r] as const))(
    '%s a une entrée de menu ou un lien entrant',
    (route) => {
      expect({ route, cause: whyReachable(route) }).not.toEqual({ route, cause: undefined });
    },
  );

  it('une route sans entrée ni lien entrant est reconnue comme orpheline', () => {
    expect(whyReachable('/[locale]/route-inventee')).toBeUndefined();
    expect(whyReachable('/[locale]/platform/fee-rules/nouvelle-page')).toBeUndefined();
  });

  it('les écrans nouveaux de la mission AU ont une entrée de menu ou un lien entrant', () => {
    const wanted: Record<string, Cause> = {
      '/[locale]/platform/fee-rules': 'menu', // PLT-12, thème Argent
      '/[locale]/operator-settings': 'menu', // OPE-07, thème Réglages
      '/[locale]/account-mappings': 'menu', // OPE-19, thème Argent
      '/[locale]/vendors': 'menu', // ORG-24 (Personnes) et MCH-04
      '/[locale]/media/batches/[batchId]': 'lien-carte', // ORG-13b depuis ORG-13
      '/[locale]/topups/psp/[topupId]': 'lien-entrant', // depuis une anomalie
      '/[locale]/merchant/admins': 'menu', // MCH-08
    };
    for (const [route, cause] of Object.entries(wanted)) {
      expect({ route, cause: whyReachable(route) }).toEqual({ route, cause });
    }
  });

  it('chaque lien entrant explicite vise une page existante et est présent dans le code source', () => {
    for (const [route, { from, needle }] of Object.entries(INCOMING)) {
      expect({ route, page: routes.includes(route) }).toEqual({ route, page: true });
      const file = resolve(APP, 'src', from);
      expect({ route, from, exists: existsSync(file) }).toEqual({ route, from, exists: true });
      expect({ route, from, found: readFileSync(file, 'utf8').includes(needle) }).toEqual({
        route,
        from,
        found: true,
      });
    }
  });

  it('une entrée de la liste des liens entrants qui est devenue inutile est retirée', () => {
    // un lien explicite ne double pas une entrée de menu ni un lien déjà déclaré par la carte
    for (const route of Object.keys(INCOMING)) {
      const cause = whyReachable(route);
      expect({ route, cause: cause === 'lien-entrant' || cause === 'menu' }).toEqual({
        route,
        cause: true,
      });
    }
  });

  it('chaque route fondue redirige et ses écrans de remplacement existent', () => {
    const fused = SCREEN_MAP.filter((e) => e.fondu_dans && e.nav === null);
    expect(fused.map((e) => e.id).sort()).toEqual(['BO-06', 'BO-07', 'BO-08', 'BO-16']);
    for (const e of fused) {
      const src = readFileSync(pageFile(e.route!), 'utf8');
      expect({ id: e.id, redirects: /[Rr]edirect/.test(src) }).toEqual({
        id: e.id,
        redirects: true,
      });
      for (const to of e.fondu_dans!) {
        expect({ id: e.id, to, ok: SCREEN_MAP.some((x) => x.id === to) }).toEqual({
          id: e.id,
          to,
          ok: true,
        });
      }
    }
  });

  it('aucune entrée de menu ne vise une route fondue ou une page absente', () => {
    for (const e of SCREEN_MAP) {
      if (e.nav === null) continue;
      expect({ id: e.id, fondu: Boolean(e.fondu_dans) && e.id !== 'BO-01' }).toEqual({
        id: e.id,
        fondu: false,
      });
      const target = TAB_SERVED[e.id]?.route ?? SHARED_ROUTE[e.id] ?? e.route;
      if (target !== null) {
        expect({ id: e.id, page: routes.includes(target) }).toEqual({ id: e.id, page: true });
      }
    }
  });
});
