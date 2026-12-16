import { expect, test, type Page } from '@playwright/test';
import { clickNav, confirmDialog, prepare, who } from './support';
import { fillAll, ids, mainText, openScreen, sessionOf, settled, snap } from './support-wp15';

/** Choisit l'événement du catalogue (liste native). */
async function chooseEvent(page: Page, name: string): Promise<void> {
  const value = await page
    .locator('#catalog-event option', { hasText: name })
    .first()
    .getAttribute('value');
  await page.locator('#catalog-event').selectOption(value!);
  await settled(page);
}

// CU-20 — Commerçant : catalogue délégué, création puis modification d'un article (UX-013), ventes et relevés.
test('CU-20 Commerçant : catalogue délégué, création d’un article, vendeurs, relevés', async ({
  browser,
}) => {
  await prepare('activite');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const i = ids();
  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  // L'organisateur confie le catalogue du point de vente au commerçant.
  await clickNav(org, 'Événements');
  await org
    .getByRole('link', { name: /AUDIT-Festival-Commercants/ })
    .first()
    .click();
  await clickNav(org, /^Commerçants/);
  await org
    .getByRole('row', { name: /AUDIT-Commercant-Externe/ })
    .getByRole('link')
    .first()
    .click();
  await org.getByRole('button', { name: /Voir le catalogue de/ }).click();
  const confier = org.getByRole('button', { name: 'Confier au commerçant' });
  await confier.waitFor({ timeout: 10_000 }).catch(() => undefined);
  if (await confier.count()) {
    await confier.click();
    await expect(org.getByRole('dialog')).toBeVisible();
    await confirmDialog(org, org1, /Confier|Confirmer/);
  }
  await expect(confier).toHaveCount(0);
  await snap(org, 'CU-20', 'delegation');
  await org.context().close();

  const mch = await sessionOf(browser, 'MERCHANT_ADMIN', 1, 'A');
  const merchant = who('MERCHANT_ADMIN', 1, 'A');
  await openScreen(mch, 'Catalogue (si autorisé)', 'Catalogue de mes points de vente');
  await settled(mch);
  await chooseEvent(mch, 'AUDIT-Festival-Commercants');
  await settled(mch);
  expect(await mainText(mch)).not.toMatch(/pas le modifier/);
  await mch.getByRole('button', { name: 'Ajouter une catégorie' }).click();
  await fillAll(mch, 'AUDIT-Boissons');
  await confirmDialog(mch, merchant, 'Créer la catégorie');
  await expect(mch.locator('main')).toContainText('AUDIT-Boissons');
  await mch
    .getByRole('button', { name: /Ajouter un article/ })
    .first()
    .click();
  await fillAll(mch, 'AUDIT-Jus', '1500');
  await confirmDialog(mch, merchant, /Créer l'article|Créer|Ajouter/);
  await expect(mch.locator('main')).toContainText('AUDIT-Jus');
  await snap(mch, 'CU-20', 'article-cree');
  // Le catalogue d'un point de vente de l'événement en cours, géré par l'organisateur, reste en lecture seule.
  await chooseEvent(mch, i.liveEventName);
  await settled(mch);
  await expect(mch.locator('main')).toContainText(/pas le modifier/);
  // Vendeurs, relevés.
  await openScreen(mch, 'Vendeurs', 'Vendeurs');
  await expect(mch.getByRole('row', { name: /AUDIT-Vendeur-EXTERNAL/ })).toBeVisible();
  await openScreen(mch, 'Versements', 'Mes versements');
  // Ventes du commerçant (activité réelle du banc) : liste puis détail d'une vente, avec ses lignes.
  await clickNav(mch, 'Mes événements');
  await mch
    .getByRole('row', { name: new RegExp(i.liveEventName) })
    .getByRole('link', { name: 'Ventes' })
    .click();
  await settled(mch);
  const sales = mch.getByRole('row').filter({ hasText: /Valide|Annulée/ });
  await expect(sales.first()).toBeVisible();
  expect(await sales.count()).toBeGreaterThanOrEqual(5);
  await snap(mch, 'CU-20', 'ventes');
  await sales.first().getByRole('link').first().click();
  await settled(mch);
  await expect(mch.locator('main')).toContainText('Lignes');
  await expect(mch.locator('main')).toContainText(/Jus de bissap|Brochette|Eau/);
  await snap(mch, 'CU-20', 'detail-vente');
  await mch.context().close();
});

// UX-013 (WP17, lot approuvé) : le commerçant modifie un article après l'avoir créé, le prix modifié est visible ; la
// colonne Taxe n'affiche plus le gabarit « {pct} % ». Ces deux tests étaient des `test.fail` (défauts constatés par
// WP15) : ils sont retirés, ils passent.
test('CU-20 Le commerçant modifie le prix d’un article (UX-013)', async ({ browser }) => {
  await prepare('staff');
  const mch = await sessionOf(browser, 'MERCHANT_ADMIN', 1, 'A');
  const merchant = who('MERCHANT_ADMIN', 1, 'A');
  await openScreen(mch, 'Catalogue (si autorisé)', 'Catalogue de mes points de vente');
  await settled(mch);
  await chooseEvent(mch, 'AUDIT-Festival-Commercants');
  await settled(mch);
  const row = mch.getByRole('row', { name: /AUDIT-Jus/ }).first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: /Modifier/ }).click();
  await fillAll(mch, 'AUDIT-Jus', '1800');
  await confirmDialog(mch, merchant, /Enregistrer|Modifier|Confirmer/);
  await expect(mch.getByRole('row', { name: /AUDIT-Jus/ }).first()).toContainText(/1\s?800/);
  await snap(mch, 'CU-20', 'article-modifie');
  await mch.context().close();
});

test('CU-20 La colonne Taxe n’affiche plus le gabarit « {pct} % »', async ({ browser }) => {
  await prepare('staff');
  const mch = await sessionOf(browser, 'MERCHANT_ADMIN', 1, 'A');
  await openScreen(mch, 'Catalogue (si autorisé)', 'Catalogue de mes points de vente');
  await settled(mch);
  await chooseEvent(mch, 'AUDIT-Festival-Commercants');
  await settled(mch);
  await expect(mch.getByRole('cell', { name: 'AUDIT-Jus' }).first()).toBeVisible();
  await expect(mch.locator('main')).not.toContainText('{pct}');
  await mch.context().close();
});
