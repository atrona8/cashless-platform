import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  finding,
  invitationLink,
  login,
  prepare,
  shot,
  state,
  who,
} from './support';

// MCH-08 (lot WP16) — le MERCHANT_ADMIN d'un commerçant EXTERNE invite, relance et retire ; pour un commerçant
// INTERNE, l'écran répond 404.
test('MCH-08 Inviter, relancer, retirer (commerçant externe)', async ({ page }) => {
  await prepare('staff');
  const merchant = who('MERCHANT_ADMIN', 1, 'A');
  await login(page, merchant);
  await clickNav(page, /Administrateurs/);
  const name = `Admin MCH ${Date.now().toString(36)}`;
  const email = `mch.${state().pass}.${Date.now().toString(36)}@audit.example`;
  await page.getByRole('button', { name: 'Inviter un administrateur' }).first().click();
  await page.getByRole('dialog').getByLabel('Nom affiché').fill(name);
  await page.getByRole('dialog').getByLabel('E-mail').fill(email);
  await confirmDialog(page, merchant, "Envoyer l'invitation");
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await shot(page, 'MCH-08', 'invite');
  expect(invitationLink(email)).toBeTruthy();

  // Relance : un second courrier part.
  await row.getByRole('button', { name: /Renvoyer l'invitation/ }).click();
  await confirmDialog(page, merchant, 'Renvoyer le lien');
  await expect(page.getByText(/Lien renvoyé à/)).toBeVisible();
  await shot(page, 'MCH-08', 'relance');

  // Retrait : la ligne disparaît.
  await row.getByRole('button', { name: /^Retirer/ }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Retirer/ })
    .last()
    .click();
  await expect(page.getByRole('row', { name: new RegExp(name) })).toBeHidden();
  await shot(page, 'MCH-08', 'retire');
});

test('MCH-08 Commerçant interne : l’écran répond 404', async ({ page }) => {
  await prepare('staff');
  const internal = state().facts.internalMerchantAdmin;
  expect(internal).toBeTruthy();
  await login(page, { login: internal! });
  await clickNav(page, /Administrateurs/);
  await expect(page.getByText(/introuvable|404|n'existe pas/i).first()).toBeVisible();
  // Constat : l'écran affiche « introuvable » pour la liste mais garde le bouton « Inviter » (action refusée par l'API).
  const invite = await page.getByRole('button', { name: 'Inviter un administrateur' }).count();
  if (invite > 0) {
    finding(
      'MCH-08',
      'commerçant interne : le bouton « Inviter un administrateur » reste affiché malgré le 404 (WP16)',
    );
  }
  expect.soft(invite, 'aucune action d’administration affichée pour un commerçant interne').toBe(0);
  await shot(page, 'MCH-08', 'interne-404');
});
