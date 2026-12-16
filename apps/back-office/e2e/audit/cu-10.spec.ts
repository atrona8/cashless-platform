import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  finding,
  login,
  pickCombo,
  prepare,
  shot,
  state,
  who,
} from './support';

// CU-10 — Enrôler les terminaux (ORGANIZER_ADMIN) : le code d'enrôlement est créé et affiché une seule fois.
// L'enrôlement lui-même exige un téléphone ou un terminal réel (attestation matérielle) : non joué au banc.
test('CU-10 Enrôler les terminaux', async ({ page }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  await login(page, org1);
  await clickNav(page, /^Terminaux/);
  await page.getByRole('button', { name: "Code d'enrôlement" }).click();
  const dialog = page.getByRole('dialog');
  await pickCombo(page, dialog, 'Événement', state().eventName ?? 'AUDIT');
  await dialog
    .getByRole('radio', { name: 'Non' })
    .check()
    .catch(async () => {
      await dialog.getByText('Non', { exact: true }).click();
    });
  await shot(page, 'CU-10', 'formulaire');
  await confirmDialog(page, org1, 'Créer le code');
  const shown = page.getByRole('dialog');
  await expect(shown).toBeVisible();
  await expect(shown.getByText(/une seule fois|plus jamais|ne sera plus/i).first()).toBeVisible();
  // Le code est un secret : aucune capture ni journal de sa valeur (A11).
  await shown.getByRole('button').last().click();
  await expect(page.getByText(/Codes en cours/)).toBeVisible();
  finding(
    'CU-10',
    'partiel : le code est créé ; l’enrôlement réel d’un terminal (attestation matérielle) n’est pas jouable au banc',
  );
});
