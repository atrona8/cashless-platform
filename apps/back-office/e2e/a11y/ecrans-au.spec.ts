// NFR-002 de la mission AU : contrôle automatique d'accessibilité (axe-core) de TOUTES les routes servies du back-office
// (liste tirée de src/lib/nav/screen-map.json, une page par profil qui la sert) et des fenêtres nouvelles de la
// mission, ouvertes au clavier (Tab, Entrée, Échap). Échec sur toute violation `serious` ou `critical` ; aucune règle
// d'axe-core n'est désactivée. Joué par le banc local : `bash tools/audit-ui/run-scenarios.sh --a11y`
// (la pile, le semis et les comptes viennent de e2e/audit ; jamais en CI GitHub).
// Exception nommée à « aucune URL tapée » (scénarios d'audit) : un contrôle d'accessibilité visite des routes, il ne
// joue pas un parcours ; la visite se fait par `page.goto` après la connexion.
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { login, prepare, state, who } from '../audit/support';
import type { AuditRole } from '../audit/seed';

interface MapScreen {
  id: string;
  profile: string;
  route: string | null;
  title_fr: string;
  nav: { profiles?: string[] } | null;
}

const SCREEN_MAP = JSON.parse(
  readFileSync(join(process.cwd(), 'src/lib/nav/screen-map.json'), 'utf8'),
) as MapScreen[];

const ROLE_OF: Record<string, [AuditRole, 'A' | undefined]> = {
  PLT: ['PLATFORM_ADMIN', undefined],
  OPE: ['OPERATOR_ADMIN', 'A'],
  ORG: ['ORGANIZER_ADMIN', 'A'],
  SUP: ['SUPERVISOR', 'A'],
  MCH: ['MERCHANT_ADMIN', 'A'],
  STAFF: ['ORGANIZER_ADMIN', 'A'],
};

/** Profils qui servent un écran : ceux de son menu, à défaut le sien ; les écrans communs (COM) : plateforme et organisateur. */
function profilesOf(s: MapScreen): string[] {
  if (s.nav?.profiles?.length) return s.nav.profiles;
  return s.profile === 'COM' ? ['PLT', 'ORG'] : [s.profile];
}

/** Valeurs des segments dynamiques que le semis du banc fournit ; les autres : écran sans objet au banc. */
function params(profile: string): Record<string, string> {
  const s = state();
  const draft = s.facts.merchantEventId;
  return {
    locale: 'fr',
    operatorId: s.operatorA!.id,
    organizerId: s.organizerA!.id,
    eventId: profile === 'SUP' || profile === 'MCH' ? draft! : s.facts.liveEventId!,
    participationId: s.merchantExternal!.participationId,
  };
}

function resolve(route: string, profile: string): { path?: string; missing: string[] } {
  const values = params(profile);
  const missing: string[] = [];
  const path = route.replace(/\[(\w+)\]/g, (_m, name: string) => {
    if (!values[name]) missing.push(name);
    return values[name] ?? '';
  });
  return { path: missing.length ? undefined : path, missing };
}

interface PageResult {
  role: string;
  screen: string;
  path: string;
  serious: number;
  other: number;
  rules: string[];
}
interface Skipped {
  role: string;
  screen: string;
  route: string;
  reason: string;
}

async function analyse(page: Page): Promise<{ serious: string[]; other: number }> {
  const res = await new AxeBuilder({ page }).analyze();
  const serious = res.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id} (${v.impact}, ${v.nodes.length} élément(s)) : ${v.nodes[0]?.target.join(' ')}`,
    );
  return { serious, other: res.violations.length - serious.length };
}

async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.locator('main').waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  await page
    .waitForFunction(
      () => !/Chargement/.test(document.querySelector('main')?.textContent ?? ''),
      undefined,
      {
        timeout: 20_000,
      },
    )
    .catch(() => undefined);
}

/** Un fichier par profil (un échec fait redémarrer le processus de test : rien ne se garde en mémoire entre tests). */
function writeResults(profile: string, mine: PageResult[], skippedMine: Skipped[]): void {
  const dir = process.env.AUDIT_REPORT_DIR ?? 'audit-report';
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `a11y-${profile}.json`),
    JSON.stringify({ results: mine, skipped: skippedMine }, null, 2),
  );
}

for (const profile of ['PLT', 'OPE', 'ORG', 'SUP', 'MCH']) {
  test(`A11Y-AU routes servies au profil ${profile} (axe-core, aucune violation grave ou critique)`, async ({
    browser,
  }) => {
    test.setTimeout(900_000);
    // Le semis du banc, plus l'événement En cours (le fichier passe avant les scénarios : ordre alphabétique).
    await prepare('staff');
    await prepare('live');
    const [role, operator] = ROLE_OF[profile]!;
    const ctx = await browser.newContext({ baseURL: process.env.AUDIT_BO_URL, locale: 'fr-FR' });
    const page = await ctx.newPage();
    await login(page, who(role, 1, operator));
    delete (page as unknown as { goto?: unknown }).goto; // exception nommée (voir l'en-tête)
    const failures: string[] = [];
    const mine: PageResult[] = [];
    const skippedMine: Skipped[] = [];
    for (const screen of SCREEN_MAP) {
      if (!screen.route || !profilesOf(screen).includes(profile)) continue;
      const { path, missing } = resolve(screen.route, profile);
      if (!path) {
        skippedMine.push({
          role,
          screen: screen.id,
          route: screen.route,
          reason: `aucun objet « ${missing.join(', ')} » au banc (voir le détail du rapport)`,
        });
        continue;
      }
      await visit(page, path);
      const { serious, other } = await analyse(page);
      mine.push({
        role,
        screen: screen.id,
        path,
        serious: serious.length,
        other,
        rules: serious,
      });
      if (serious.length) failures.push(`${screen.id} ${path} : ${serious.join(' ; ')}`);
    }
    await ctx.close();
    writeResults(profile, mine, skippedMine);
    expect(failures, `violations graves ou critiques (${role})`).toEqual([]);
  });
}

// Fenêtres (dialogues) nouveaux de la mission, ouverts au clavier : le focus entre dans la fenêtre, y reste en
// tournant avec Tab, Échap la ferme et rend le focus au bouton qui l'a ouverte ; axe-core analyse la fenêtre ouverte.
const DIALOGS: Array<{
  name: string;
  profile: string;
  path: (p: Record<string, string>) => string;
  button: string | RegExp;
  /** Défaut constaté et rattaché : le test passe tant qu'il existe, devient rouge dès qu'il est corrigé. */
  known?: string;
}> = [
  {
    name: 'PLT-03 inviter un administrateur',
    profile: 'PLT',
    path: (p) => `/fr/operators/${p.operatorId}`,
    button: 'Inviter un administrateur',
  },
  {
    name: 'OPE-13 retirer un rôle',
    profile: 'OPE',
    path: () => '/fr/operator/admins',
    button: 'Retirer',
  },
  {
    name: 'OPE-08 demander une clé',
    profile: 'OPE',
    path: () => '/fr/tag-keys',
    button: 'Demander une clé',
  },
  {
    name: 'MCH-08 inviter un administrateur',
    profile: 'MCH',
    path: () => '/fr/merchant/admins',
    button: 'Inviter un administrateur',
  },
  {
    name: 'ORG-13 créer un lot de bracelets',
    profile: 'ORG',
    path: () => '/fr/media/batches',
    button: 'Créer un lot',
  },
];

for (const d of DIALOGS) {
  test(`A11Y-AU fenêtre au clavier : ${d.name}`, async ({ browser }) => {
    if (d.known) test.fail(true, d.known);
    await prepare('staff');
    const [role, operator] = ROLE_OF[d.profile]!;
    const ctx = await browser.newContext({ baseURL: process.env.AUDIT_BO_URL, locale: 'fr-FR' });
    const page = await ctx.newPage();
    await login(page, who(role, 1, operator));
    delete (page as unknown as { goto?: unknown }).goto;
    await visit(page, d.path(params(d.profile)));
    const trigger = page.getByRole('button', { name: d.button }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const { serious } = await analyse(page);
    expect(serious, `${d.name} : violations graves ou critiques, fenêtre ouverte`).toEqual([]);
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'));
      expect(inside, `${d.name} : le focus sort de la fenêtre au Tab n° ${i + 1}`).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger, `${d.name} : le focus revient au bouton`).toBeFocused();
    await ctx.close();
  });
}
