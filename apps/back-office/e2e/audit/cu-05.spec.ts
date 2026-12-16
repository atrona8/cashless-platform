import { expect, test } from '@playwright/test';
import {
  clickNav,
  finding,
  login,
  pickCombo,
  prepare,
  remember,
  shot,
  state,
  who,
} from './support';

// CU-05 — Créer l'événement (ORGANIZER_ADMIN) : assistant, événement en Brouillon, visible dans la liste.
test('CU-05 Créer l’événement', async ({ page }) => {
  await prepare('base');
  const org = who('ORGANIZER_ADMIN', 1, 'A');
  await login(page, org);
  await clickNav(page, 'Événements');
  await page
    .getByRole('link', { name: 'Nouvel événement' })
    .or(page.getByRole('button', { name: 'Nouvel événement' }))
    .first()
    .click();
  const name = `AUDIT-Festival-${state().pass}`;
  await page.getByLabel('Nom', { exact: true }).fill(name);
  await pickCombo(page, page, 'Devise (code à 3 lettres)', 'XOF');
  await pickCombo(page, page, 'Fuseau horaire (par exemple Africa/Dakar)', 'Africa/Dakar');
  await pickCombo(page, page, 'Profil de législation', 'SN');
  await page.locator('#ev-funds').selectOption('ORGANIZER');
  await shot(page, 'CU-05', 'etape-1');
  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByText(/Étape 2 sur 2/)).toBeVisible();
  // Contrat prestataire–organisateur en vigueur : condition du passage En cours (CU-11).
  await page.locator('#ev-contract').click();
  await page.getByRole('option').first().click();
  await shot(page, 'CU-05', 'etape-2');
  await page.getByRole('button', { name: "Créer l'événement" }).click();
  // Réauthentification éventuelle, puis arrivée sur la fiche de l'événement.
  await page.waitForURL(/\/events\/[0-9a-f-]{36}/, { timeout: 30_000 }).catch(async () => {
    if (page.url().startsWith('http://localhost:8280')) {
      await page.locator('#username').fill(org.login);
      await page.locator('#password').fill(process.env.AUDIT_PASSWORD ?? '');
      await page.locator('#kc-login').click();
    }
  });
  await expect(page.getByText(name).first()).toBeVisible();
  remember('eventUiName', name);
  remember('eventUiId', /\/events\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? '');
  await shot(page, 'CU-05', 'fiche');
  finding(
    'CU-05',
    'l’assistant compte 2 étapes (le scénario en annonce 4) : texte du scénario à ajuster',
  );
  await clickNav(page, 'Événements');
  await expect(page.getByText(name).first()).toBeVisible();
  await expect(page.getByText(/Brouillon/).first()).toBeVisible();
  await shot(page, 'CU-05', 'liste');
});
