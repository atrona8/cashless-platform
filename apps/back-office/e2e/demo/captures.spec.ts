import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { SCREEN_MAP, type MapProfile, type ScreenMapEntry } from '../../src/lib/nav/screen-map';
import { DEMO, login, type Staff } from './support';

/**
 * Captures des missions 14c, 14d, 14e et 14f (NFR-001) : une par couple (compte de démonstration, écran servi), pour la
 * relecture humaine à côté du PNG de référence. LECTURE SEULE : le parcours navigue et photographie, il ne
 * clique jamais sur une action ni sur une confirmation de dialogue. Le dossier de sortie se règle par
 * `BO_CAPTURES_DIR` (défaut : le dossier commité `captures-14c`, ou `captures-14d` pour le compte plateforme
 * et pour les écrans du prestataire et de la plateforme de la 14d). Le mot de passe de chaque compte vient
 * de `BO_E2E_PASSWORD_<IDENTIFIANT>` (ex. `BO_E2E_PASSWORD_PLATEFORME_DEMO`), jamais écrit dans le dépôt.
 */
test.describe.configure({ mode: 'serial' });
test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });
test.use({ viewport: { width: 1440, height: 900 } });

const DOCS = join(__dirname, '../../../../docs/maquettes-backoffice-v2');
const OUT_14C = resolve(process.env.BO_CAPTURES_DIR ?? join(DOCS, 'captures-14c'));
const OUT_14D = resolve(process.env.BO_CAPTURES_DIR ?? join(DOCS, 'captures-14d'));
const OUT_14E = resolve(process.env.BO_CAPTURES_DIR ?? join(DOCS, 'captures-14e'));
const OUT_14F = resolve(process.env.BO_CAPTURES_DIR ?? join(DOCS, 'captures-14f'));

/** Écrans ajoutés par la 14d : leurs captures vont dans `captures-14d`. */
const SCREENS_14D: ReadonlySet<string> = new Set([
  'PLT-01',
  'PLT-02',
  'PLT-03',
  'PLT-05',
  'OPE-02',
  'OPE-04',
  'OPE-08',
]);

/**
 * Écrans de l'organisateur de la 14e (compte `orga.demo`, lecture seule) : captures dans `captures-14e`.
 * ORG-02 (assistant de création) n'y figure pas : il n'a de sens que rempli, ce qui écrirait.
 */
const SCREENS_14E: ReadonlySet<string> = new Set([
  'ORG-01',
  'ORG-03',
  'ORG-04',
  'ORG-05',
  'ORG-17',
]);

/**
 * Écrans de la 14f (mise en place, argent, écrans du prestataire) : captures dans `captures-14f`, pour
 * les trois comptes de démonstration qui les voient. Les fenêtres (ORG-07, ORG-12, MCH-05) n'ont pas de
 * route : elles ne se photographient pas sans ouvrir un dialogue d'écriture, ce que ce parcours ne fait
 * jamais. Aucun compte commerçant n'existe dans les données de démonstration : MCH-04 n'est pas capturé.
 */
const SCREENS_14F: ReadonlySet<string> = new Set([
  'ORG-06',
  'ORG-08',
  'ORG-09',
  'ORG-10',
  'ORG-11',
  'ORG-13',
  'ORG-16',
  'MCH-04',
  'COM-04',
  'COM-05',
  'OPE-01',
  'OPE-06',
  'OPE-09',
  'OPE-11',
  'OPE-12',
]);

/** Écrans servis par un onglet ou une page partagée : (compte, identifiant, chemin). */
const TAB_SCREENS_14F: ReadonlyArray<{ staff: Staff; id: string; path: string }> = [
  { staff: 'orga.demo', id: 'ORG-18', path: `/fr/finance/${DEMO.eventA}?tab=payouts` },
  { staff: 'orga.demo', id: 'ORG-19', path: `/fr/finance/${DEMO.eventA}?tab=statement` },
  { staff: 'superviseur.demo', id: 'SUP-09', path: `/fr/finance/${DEMO.eventA}?tab=cash` },
  { staff: 'presta.demo', id: 'OPE-07', path: `/fr/events/${DEMO.eventA}/settings` },
];

const ACCOUNTS: ReadonlyArray<{ staff: Staff; profile: MapProfile }> = [
  { staff: 'orga.demo', profile: 'ORG' },
  { staff: 'presta.demo', profile: 'OPE' },
  { staff: 'superviseur.demo', profile: 'SUP' },
  { staff: 'plateforme.demo', profile: 'PLT' },
];

/** Écrans à capturer : `servi` ou `partiel` avec une route (la liste est tirée de la carte). */
const CAPTURABLE = SCREEN_MAP.filter(
  (e) => (e.classement === 'servi' || e.classement === 'partiel') && e.route !== null,
).filter((e) => e.id !== 'ORG-02');
// MCH-04 : aucun compte commerçant de démonstration (voir SCREENS_14F).
const NO_ACCOUNT: ReadonlySet<string> = new Set(['MCH-04']);

/** Un écran concerne un compte s'il est de son profil, commun, ou placé dans sa barre. */
function concerns(entry: ScreenMapEntry, profile: MapProfile): boolean {
  return (
    entry.profile === profile ||
    entry.profile === 'COM' ||
    (entry.nav?.profiles as MapProfile[] | undefined)?.includes(profile) === true
  );
}

const FIXED: Record<string, string> = {
  eventId: DEMO.eventA,
  level: 'organizer',
};

const isParam = (seg: string) => /^\[.+\]$/.test(seg);

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.locator('main').waitFor({ state: 'visible', timeout: 30_000 });
  // Jamais un état de chargement : indicateurs d'occupation (`Spinner` = role="status" animé,
  // `aria-busy`) disparus, puis un titre de page visible.
  const busy = page.locator('main [role="status"].animate-spin, main [aria-busy="true"]');
  await expect(busy)
    .toHaveCount(0, { timeout: 30_000 })
    .catch(() => {});
  // Les cartes de la 14e affichent un texte « Chargement… » (sans indicateur animé) : on attend qu'il disparaisse.
  await expect(page.locator('main').getByText(/^(Chargement…|Loading…)$/))
    .toHaveCount(0, { timeout: 30_000 })
    .catch(() => {});
  await page
    .locator('main h1')
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 })
    .catch(() => {});
  await page.waitForLoadState('networkidle');
}

/** Remplit les paramètres connus ; le premier élément d'une liste sert pour les autres. */
async function resolveRoute(page: Page, route: string): Promise<string | null> {
  const segs = route.replace('/[locale]', '').split('/').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < segs.length; i += 1) {
    const seg = segs[i] ?? '';
    if (!isParam(seg)) {
      out.push(seg);
      continue;
    }
    const name = seg.slice(1, -1);
    const fixed = FIXED[name];
    if (fixed) {
      out.push(fixed);
      continue;
    }
    // Premier lien de la page parente dont le chemin commence par le préfixe déjà résolu.
    const prefix = `/fr/${out.join('/')}/`;
    await page.goto(`/fr/${out.join('/')}`);
    await settle(page);
    const hrefs = await page
      .locator(`main a[href^="${prefix}"]`)
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    const next = hrefs.map((h) => h.slice(prefix.length).split(/[/?#]/)[0]).find((s) => s !== '');
    if (!next) return null;
    out.push(next);
  }
  return `/fr/${out.join('/')}`;
}

async function capture(page: Page, name: string, to: 'c' | 'd' | 'e' | 'f' = 'c'): Promise<void> {
  const dir = { c: OUT_14C, d: OUT_14D, e: OUT_14E, f: OUT_14F }[to];
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true });
}

const unresolved: string[] = [];

/**
 * ORG-20 : onglet « App festivalier » de la page des réglages (ORG-04). Seule une navigation d'onglet : aucun
 * champ n'est rempli, aucun bouton d'enregistrement n'est cliqué.
 */
async function captureAppTab(page: Page): Promise<void> {
  await page.goto(`/fr/events/${DEMO.eventA}/settings`);
  try {
    await settle(page);
    await page.getByRole('tab', { name: 'App festivalier' }).click();
    await settle(page);
    await capture(page, 'ORG-20-orga.demo', 'e');
  } catch {
    unresolved.push('ORG-20-orga.demo');
  }
}

test('page de connexion (avant login)', async ({ page }) => {
  await page.goto('/fr/login');
  await page.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  await capture(page, 'LOGIN-keycloak');
});

test('accès refusé (sansrole.demo)', async ({ page }) => {
  await login(page, 'sansrole.demo', 'fr');
  await page.goto('/fr/no-access');
  await settle(page);
  await capture(page, 'NO-ACCESS-sansrole.demo');
});

for (const { staff, profile } of ACCOUNTS) {
  test(`écrans de ${staff}`, async ({ page }) => {
    test.setTimeout(20 * 60_000);
    await login(page, staff, 'fr');
    for (const entry of CAPTURABLE.filter((e) => concerns(e, profile) && !NO_ACCOUNT.has(e.id))) {
      const url = await resolveRoute(page, entry.route as string).catch(() => null);
      if (url === null) {
        unresolved.push(`${entry.id}-${staff}`);
        continue;
      }
      await page.goto(url);
      try {
        await settle(page);
      } catch {
        // Page sans contenu principal (redirection, refus) : notée, le parcours continue.
        unresolved.push(`${entry.id}-${staff} (${url})`);
        continue;
      }
      const to = SCREENS_14F.has(entry.id)
        ? 'f'
        : staff === 'orga.demo' && SCREENS_14E.has(entry.id)
          ? 'e'
          : staff === 'plateforme.demo' || SCREENS_14D.has(entry.id)
            ? 'd'
            : 'c';
      await capture(page, `${entry.id}-${staff}`, to);
    }
    if (staff === 'orga.demo') await captureAppTab(page);
    for (const tab of TAB_SCREENS_14F.filter((x) => x.staff === staff)) {
      await page.goto(tab.path);
      try {
        await settle(page);
        await capture(page, `${tab.id}-${staff}`, 'f');
      } catch {
        unresolved.push(`${tab.id}-${staff} (${tab.path})`);
      }
    }
  });
}

test.afterAll(() => {
  if (unresolved.length > 0) {
    console.log(`Captures non résolues (aucun élément de liste) : ${unresolved.join(', ')}`);
  }
});
