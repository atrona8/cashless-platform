import { expect, test } from '@playwright/test';
import { clickNav, env, prepare, reauthIfAsked, who } from './support';
import { sessionOf, snap } from './support-wp15';

// CU-25 — Session expirée (retour à la connexion) et perte de connexion (bandeau, écritures désactivées, UX-011).
test('CU-25 Session expirée et perte de connexion', async ({ browser }) => {
  await prepare('staff');
  const page = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await clickNav(page, 'Personnel de l’événement');
  await expect(page.getByRole('button', { name: 'Nouveau membre' })).toBeEnabled();
  // Perte de connexion : bandeau « Connexion perdue », écritures désactivées ; retour du réseau : il disparaît.
  await page.context().setOffline(true);
  const banner = page.getByRole('alert').filter({ hasText: 'Connexion perdue' });
  await expect(banner).toBeVisible({ timeout: 20_000 });
  await expect(banner).toContainText(/Vos modifications ne sont pas envoyées/);
  await expect(page.getByRole('button', { name: 'Nouveau membre' })).toBeDisabled();
  await snap(page, 'CU-25', 'connexion-perdue');
  await page.context().setOffline(false);
  await expect(banner).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Nouveau membre' })).toBeEnabled();

  // Session expirée (l'inactivité de 30 minutes est simulée par la suppression des cookies de session) : retour à la
  // connexion, puis à la page demandée (retour).
  await page.context().clearCookies();
  await clickNav(page, 'Terminaux');
  await page.waitForURL(/\/session-expired\?returnTo=/, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Session expirée' })).toBeVisible();
  await snap(page, 'CU-25', 'session-expiree');
  await page.getByRole('link', { name: 'Se reconnecter' }).click();
  await page.waitForURL((u) => u.href.startsWith(env.kc), { timeout: 30_000 });
  await reauthIfAsked(page, who('ORGANIZER_ADMIN', 1, 'A'));
  await expect(page).toHaveURL(/\/fr\/devices/);
  await snap(page, 'CU-25', 'retour-page');
  await page.context().close();
});
