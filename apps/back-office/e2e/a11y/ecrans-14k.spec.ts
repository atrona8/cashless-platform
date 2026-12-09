// NFR-003 de la 14k : contrôle automatique d'accessibilité (axe-core) des écrans nouveaux ou modifiés, ouverts avec le
// compte du rôle. Échec sur toute violation `critical` ou `serious`. Une ligne `A11Y-14K` par écran en sortie.
// Lancer (démo compilée : bash tools/demo-back-office/demarrer.sh) :
//   BO_E2E_PASSWORD_ORGA_DEMO=… BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_PASSWORD_PLATEFORME_DEMO=…
//   BO_E2E_PASSWORD_SUPERVISEUR_DEMO=… BO_E2E_CHANNEL=chrome npx playwright test e2e/a11y
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, login, type Staff } from '../demo/support';

test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

interface Screen {
  name: string;
  path: string;
  /** Action facultative avant l'analyse (ex. ouvrir le panneau d'un journal d'audit). */
  prepare?: (page: Page) => Promise<void>;
}

const SCREENS: Record<Staff, Screen[]> = {
  'plateforme.demo': [
    { name: 'PLT-10 administrateurs', path: '/fr/platform/admins' },
    { name: 'PLT-11 dette du guichet', path: '/fr/platform/desk-debt' },
    { name: 'configurations guidées', path: '/fr/config' },
  ],
  'presta.demo': [
    { name: 'OPE-13 administrateurs du prestataire', path: '/fr/operator/admins' },
    { name: 'OPE-15 identifications', path: '/fr/kyc' },
    { name: 'OPE-16 rapprochement', path: '/fr/reconciliation' },
    { name: 'OPE-17 règles de frais', path: '/fr/fee-rules' },
    { name: 'configurations de paiement', path: '/fr/psp' },
    {
      name: 'audit, panneau ouvert (prestataire : le journal de la démo n’a des lignes que pour lui)',
      path: '/fr/audit',
      prepare: async (page) => {
        await page.getByRole('button', { name: 'Voir' }).first().click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
  ],
  'orga.demo': [
    { name: 'ORG-21 identifications', path: '/fr/kyc' },
    { name: 'ORG-22 rapprochement', path: '/fr/reconciliation' },
    { name: 'ORG-23 dépôts d’espèces', path: '/fr/cash-deposits' },
    { name: 'choix de la configuration de paiement', path: `/fr/events/${DEMO.eventA}/psp` },
    { name: 'configurations guidées (organisateur)', path: '/fr/config' },
  ],
  'superviseur.demo': [{ name: 'SUP-10 portefeuille d’un festivalier', path: '/fr/customers' }],
  'sansrole.demo': [],
};

for (const [staff, screens] of Object.entries(SCREENS) as Array<[Staff, Screen[]]>) {
  if (screens.length === 0) continue;
  test.describe(`accessibilité, compte ${staff}`, () => {
    test.setTimeout(5 * 60_000);
    test(`aucune violation critique ou sérieuse (${screens.length} écran(s))`, async ({ page }) => {
      await login(page, staff, 'fr');
      const failures: string[] = [];
      for (const s of screens) {
        await page.goto(s.path, { waitUntil: 'networkidle' });
        await expect(page.locator('main')).toBeVisible();
        expect(page.url(), `${s.name} : redirigé hors de l'écran`).toContain(s.path.split('?')[0]!);
        if (s.prepare) await s.prepare(page);
        const result = await new AxeBuilder({ page }).analyze();
        const bad = result.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        console.log(
          `A11Y-14K ${s.name} : ${bad.length} violation(s) critique/sérieuse, ${result.violations.length} au total`,
        );
        for (const v of bad)
          failures.push(`${s.name} : ${v.id} (${v.impact}) ${v.nodes.length} nœud(s)`);
      }
      expect(failures).toEqual([]);
    });
  });
}
