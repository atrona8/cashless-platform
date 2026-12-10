// NFR-003 de la 14m : contrôle automatique d'accessibilité (axe-core) des écrans nouveaux ou modifiés, DIALOGUES OUVERTS
// compris (leçon de la 14k : un dialogue fermé n'est pas analysé). Échec sur toute violation `critical` ou `serious`.
// Une ligne `A11Y-14M` par écran en sortie. Les données viennent de `tools/demo-data/seed-14m-demo.ts`
// (à lancer après seed-demo, seed-staff et seed-backoffice-demo).
// Lancer (démo compilée : bash tools/demo-back-office/demarrer.sh ; BO_SESSION_STORE=memory si pas de base de sessions) :
//   BO_E2E_PASSWORD_ORGA_DEMO=… BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_PASSWORD_PLATEFORME_DEMO=…
//   BO_E2E_PASSWORD_SUPERVISEUR_DEMO=… BO_E2E_CHANNEL=chrome npx playwright test e2e/a11y/ecrans-14m.spec.ts
// MCH-06, MCH-07 et MCH-08 : aucun compte de commerçant dans la démo Keycloak (royaume `cashless`) ; ces trois écrans
// sont couverts par jest (test/ui/merchant-*) et par l'axe dès qu'un compte `MERCHANT_ADMIN` existe (ajouter l'entrée
// `commercant.demo` ci-dessous et dans `Staff`).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, login, type Staff } from '../demo/support';

test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

interface Screen {
  name: string;
  path: string;
  /** Action avant l'analyse : ouvre le dialogue ou le panneau à contrôler. */
  prepare?: (page: Page) => Promise<void>;
  /** Le dialogue doit être visible au moment de l'analyse (échec sinon : on n'analyserait que la page). */
  dialog?: boolean;
}

const openRowAction = (name: string | RegExp) => async (page: Page) => {
  await page.getByRole('button', { name }).first().click();
};

const SCREENS: Record<Staff, Screen[]> = {
  'superviseur.demo': [
    {
      name: 'SUP-08 demandes d’annulation',
      path: `/fr/events/${DEMO.eventA}/sale-reversal-requests`,
    },
    {
      name: 'SUP-08 dialogue « Valider » ouvert',
      path: `/fr/events/${DEMO.eventA}/sale-reversal-requests`,
      prepare: openRowAction('Valider'),
      dialog: true,
    },
    {
      name: 'SUP-08 dialogue « Refuser » ouvert',
      path: `/fr/events/${DEMO.eventA}/sale-reversal-requests`,
      prepare: openRowAction('Refuser'),
      dialog: true,
    },
    { name: 'SUP-01 poste de supervision (carte des demandes)', path: '/fr/supervision' },
    { name: 'COM-08 notifications', path: '/fr/notifications' },
  ],
  'presta.demo': [
    { name: 'OPE-14 portefeuilles bloqués', path: '/fr/operator/blocked-wallets' },
    {
      name: 'OPE-14 dialogue de demande de déblocage ouvert',
      path: '/fr/operator/blocked-wallets',
      prepare: openRowAction('Demander le déblocage'),
      dialog: true,
    },
    {
      name: 'OPE-13 panneau « Attribuer un rôle » ouvert',
      path: '/fr/operator/admins',
      prepare: openRowAction('Attribuer un rôle'),
      dialog: true,
    },
    {
      name: 'ORG-09 dialogue du code d’enrôlement ouvert',
      path: '/fr/devices',
      prepare: openRowAction(/code d.enr/i),
      dialog: true,
    },
    { name: 'COM-08 notifications', path: '/fr/notifications' },
  ],
  'orga.demo': [
    { name: 'ORG-15 anomalies (tuile compte d’attente)', path: '/fr/anomalies' },
    { name: 'COM-08 notifications (rappel de clôture)', path: '/fr/notifications' },
    {
      name: 'ORG-11 dialogue « Nouveau membre » ouvert',
      path: '/fr/staff',
      prepare: openRowAction('Nouveau membre'),
      dialog: true,
    },
  ],
  'plateforme.demo': [
    { name: 'PLT-01 vue d’ensemble (tuiles)', path: '/fr/platform' },
    { name: 'PLT-09 identité et compte SMS', path: '/fr/platform/identity' },
    {
      name: 'COM-06 lecture du journal d’un prestataire, dialogue ouvert',
      path: '/fr/audit',
      prepare: async (page) => {
        await page.getByRole('combobox', { name: 'Prestataire' }).click();
        await page.getByRole('option').first().click();
        await page.getByRole('button', { name: 'Lire le journal' }).click();
      },
      dialog: true,
    },
  ],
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
        // Un dialogue annoncé doit être ouvert : sans cela l'analyse ne contrôlerait pas ce qu'elle prétend.
        if (s.dialog) await expect(page.getByRole('dialog'), `${s.name}`).toBeVisible();
        const result = await new AxeBuilder({ page }).analyze();
        const bad = result.violations.filter(
          (v) => v.impact === 'critical' || v.impact === 'serious',
        );
        console.log(
          `A11Y-14M ${s.name} : ${bad.length} violation(s) critique/sérieuse, ${result.violations.length} au total`,
        );
        for (const v of bad)
          failures.push(`${s.name} : ${v.id} (${v.impact}) ${v.nodes.length} nœud(s)`);
      }
      expect(failures).toEqual([]);
    });
  });
}
