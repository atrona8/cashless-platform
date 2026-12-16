import { expect, test } from '@playwright/test';
import { login, prepare, requestTransition, shot, state, who } from './support';

// CU-12 — En cours vers Fin des ventes puis Rapprochement : chaque passage se fait seul, avec confirmation.
test('CU-12 En cours vers Fin des ventes puis Rapprochement', async ({ page }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  await login(page, org1);
  const name = state().eventName ?? '';
  await requestTransition(page, org1, name, 'Fin des ventes');
  await expect(
    page.getByText(/État de l'événement : Fin des ventes|maintenant : Fin des ventes/).first(),
  ).toBeVisible();
  await expect(page.getByText(/seconde personne/i)).toHaveCount(0);
  await shot(page, 'CU-12', 'fin-des-ventes');
  await requestTransition(page, org1, name, 'Rapprochement');
  await expect(
    page.getByText(/État de l'événement : Rapprochement|maintenant : Rapprochement/).first(),
  ).toBeVisible();
  await expect(page.getByText(/seconde personne/i)).toHaveCount(0);
  await shot(page, 'CU-12', 'rapprochement');
});
