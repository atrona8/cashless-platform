import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  login,
  pickCombo,
  prepare,
  remember,
  shot,
  state,
  who,
} from './support';

// CU-01 — Créer le prestataire (PLATFORM_ADMIN). UX-001 est corrigé : le prestataire apparaît, sa fiche s'ouvre.
test('CU-01 Créer le prestataire', async ({ page }) => {
  await prepare('base');
  const admin = who('PLATFORM_ADMIN', 1);
  await login(page, admin);
  await clickNav(page, 'Prestataires');
  await page.getByRole('button', { name: 'Nouveau prestataire' }).click();
  const name = `AUDIT-Prestataire-${state().pass}`;
  await page.getByLabel('Raison sociale').fill(name);
  await pickCombo(page, page.getByRole('dialog'), 'Pays', 'Sénégal');
  await shot(page, 'CU-01', 'formulaire');
  await confirmDialog(page, admin, 'Créer le prestataire');
  await expect(page.getByText(name).first()).toBeVisible();
  remember('operatorUiName', name);
  await shot(page, 'CU-01', 'liste');
  await page.getByText(name).first().click();
  await expect(
    page.getByRole('heading', { name: /Prestataire|AUDIT-Prestataire/ }).first(),
  ).toBeVisible();
  await shot(page, 'CU-01', 'fiche');
});
