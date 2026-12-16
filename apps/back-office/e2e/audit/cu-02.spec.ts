import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  finding,
  login,
  recall,
  remember,
  shot,
  state,
  who,
} from './support';

// CU-02 — Inviter l'administrateur du prestataire (PLATFORM_ADMIN) : l'action existe sur la fiche (UX-001).
test('CU-02 Inviter l’administrateur du prestataire', async ({ page }) => {
  const name = recall('operatorUiName') ?? `AUDIT-Prestataire-${state().pass}`;
  const admin = who('PLATFORM_ADMIN', 1);
  await login(page, admin);
  await clickNav(page, 'Prestataires');
  await page.getByText(name).first().click();
  await shot(page, 'CU-02', 'fiche');
  await page.getByRole('button', { name: 'Inviter un administrateur' }).click();
  const email = `admin-ui.${state().pass}.${Date.now().toString(36)}@audit.example`;
  await page.getByRole('dialog').getByLabel("Nom d'affichage").fill('Admin UI Prestataire');
  await page.getByRole('dialog').getByLabel('E-mail').fill(email);
  await shot(page, 'CU-02', 'formulaire');
  await confirmDialog(page, admin, 'Créer le compte');
  // L'invitation est créée ; le dialogue suivant fixe le rôle (Administrateur prestataire, portée proposée).
  await expect(page.getByRole('dialog').getByText(/Attribuer un rôle à Admin UI/)).toBeVisible();
  await confirmDialog(page, admin, /^Attribuer$/);
  const row = page.getByRole('row', { name: /Admin UI Prestataire/ });
  await expect(row).toBeVisible();
  // Constat : aucun état « invité » (la personne n'a jamais ouvert son lien) : la ligne affiche « Actif ».
  await expect(row).toContainText('Actif');
  await expect(row.getByRole('button', { name: /Renvoyer l'invitation/ })).toBeVisible();
  finding('CU-02', 'pas d’état invité : la ligne affiche Actif pour une personne jamais activée');
  remember('operatorUiAdminEmail', email);
  await shot(page, 'CU-02', 'resultat');
});
