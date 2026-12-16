import { expect, test } from '@playwright/test';
import { clickNav, confirmDialog, login, prepare, remember, shot, state, who } from './support';

// CU-09 — Gérer vendeurs et administrateurs du commerçant (MERCHANT_ADMIN) : le vendeur reçoit son PIN (ou un code),
// le second administrateur est invité (UX-004 corrigé : MCH-08).
test('CU-09 Gérer vendeurs et administrateurs du commerçant', async ({ page }) => {
  await prepare('staff');
  const merchant = who('MERCHANT_ADMIN', 1, 'A');
  await login(page, merchant);
  await clickNav(page, /^Vendeurs/);
  await page.getByRole('button', { name: 'Ajouter un vendeur' }).click();
  const vendor = `AUDIT-Vendeur-${Date.now().toString(36)}`;
  await page.getByRole('dialog').getByLabel('Nom du vendeur').fill(vendor);
  await confirmDialog(page, merchant, 'Créer le vendeur');
  // Le PIN (ou le code d'activation) est un secret : ni capture, ni journal. On vérifie qu'il est affiché.
  const secret = page.getByRole('dialog');
  await expect(secret.getByText(/ne sera plus jamais affiché/)).toBeVisible();
  await expect(secret.getByText(/^\d{6}$/)).toBeVisible();
  await secret.getByRole('button', { name: "J'ai transmis l'accès" }).click();
  await expect(page.getByRole('row', { name: new RegExp(vendor) })).toBeVisible();
  await shot(page, 'CU-09', 'vendeur');
  remember('vendorUiName', vendor);

  await clickNav(page, /Administrateurs/);
  const email = `cmm2.${state().pass}.${Date.now().toString(36)}@audit.example`;
  await page.getByRole('button', { name: 'Inviter un administrateur' }).first().click();
  await page.getByRole('dialog').getByLabel('Nom affiché').fill('Second Admin Commercant');
  await page.getByRole('dialog').getByLabel('E-mail').fill(email);
  await confirmDialog(page, merchant, "Envoyer l'invitation");
  await expect(page.getByText(/Invitation envoyée à/)).toBeVisible();
  await shot(page, 'CU-09', 'second-administrateur');
  remember('merchantSecondAdminEmail', email);
});
