import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { SCREEN_MAP, type MapProfile, type ScreenMapEntry } from '../../src/lib/nav/screen-map';
import { DEMO, login, type Staff } from './support';

/**
 * Captures des missions 14c et 14d (NFR-001) : une par couple (compte de démonstration, écran servi), pour la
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

const ACCOUNTS: ReadonlyArray<{ staff: Staff; profile: MapProfile }> = [
  { staff: 'orga.demo', profile: 'ORG' },
  { staff: 'presta.demo', profile: 'OPE' },
  { staff: 'superviseur.demo', profile: 'SUP' },
  { staff: 'plateforme.demo', profile: 'PLT' },
];

/** Écrans à capturer : `servi` ou `partiel` avec une route (la liste est tirée de la carte). */
const CAPTURABLE = SCREEN_MAP.filter(
  (e) => (e.classement === 'servi' || e.classement === 'partiel') && e.route !== null,
);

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

async function capture(page: Page, name: string, to: 'c' | 'd' = 'c'): Promise<void> {
  const dir = to === 'd' ? OUT_14D : OUT_14C;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true });
}

const unresolved: string[] = [];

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
    for (const entry of CAPTURABLE.filter((e) => concerns(e, profile))) {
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
      const to = staff === 'plateforme.demo' || SCREENS_14D.has(entry.id) ? 'd' : 'c';
      await capture(page, `${entry.id}-${staff}`, to);
    }
  });
}

test.afterAll(() => {
  if (unresolved.length > 0) {
    console.log(`Captures non résolues (aucun élément de liste) : ${unresolved.join(', ')}`);
  }
});
