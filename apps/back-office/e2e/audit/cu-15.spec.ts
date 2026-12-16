import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  decideRequest,
  expirePendingRequest,
  openedRequestId,
  finding,
  login,
  manage,
  openEvent,
  otherSession,
  prepare,
  shot,
  state,
  who,
} from './support';

async function changeLimit(
  page: import('@playwright/test').Page,
  by: { login: string },
  value: string,
) {
  await manage(page, 'Politique hors ligne');
  await page.locator('input[id$="-max_per_sale"]').first().fill(value);
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await confirmDialog(page, by, /Confirmer|Envoyer|Enregistrer|Demander/).catch(() => undefined);
  await expect(page.getByText(/seconde personne/i).first()).toBeVisible();
}

// CU-15 — Action à deux : demander, voir « en attente de … », refuser avec une note, auteur, expiration.
test('CU-15 Action à deux : demander, refuser, auteur, expiration', async ({ page, browser }) => {
  await prepare('event');
  await prepare('live');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const org2 = who('ORGANIZER_ADMIN', 2, 'A');
  const liveName = state().facts.liveEventName ?? '';
  await login(page, org1);

  // Étape 1 : l'action lancée apparaît dans « Mes demandes », en attente.
  await openEvent(page, liveName);
  await changeLimit(page, org1, '2500');
  await clickNav(page, 'Demandes');
  await page.getByRole('tab', { name: 'Mes demandes' }).click();
  await expect(page.getByRole('row', { name: /limites hors ligne/ }).first()).toContainText(
    /En attente/,
  );
  await shot(page, 'CU-15', 'mes-demandes');
  const waits = await page.getByText(/en attente de [A-Z]/i).count();
  if (waits === 0)
    finding(
      'CU-15',
      '« Mes demandes » n’affiche pas le nom de la personne attendue (statut « En attente » seul)',
    );

  // Étape 2 : la seconde personne refuse avec une note ; l'auteur voit le refus et la note.
  const p2 = await otherSession(browser, org2);
  await decideRequest(p2, org2, /limites hors ligne/, 'Refuser', 'Limite trop haute pour ce site');
  await p2.context().close();
  await clickNav(page, 'Demandes');
  await page.waitForURL(/\/approvals/);
  await page.reload();
  await page.getByRole('tab', { name: 'Décidées' }).click();
  await page
    .getByRole('row', { name: /limites hors ligne/ })
    .first()
    .getByRole('link')
    .first()
    .click();
  await expect(page.getByText(/Limite trop haute pour ce site/).first()).toBeVisible();
  await expect(page.getByText(/refusée|Rejetée/i).first()).toBeVisible();
  await shot(page, 'CU-15', 'refus-note');

  // Étape 3 : une demande de plus de 24 h est « expirée » et peut être refaite.
  await openEvent(page, liveName);
  await changeLimit(page, org1, '2600');
  await clickNav(page, 'Demandes');
  await page.waitForURL(/\/approvals/);
  await page.reload();
  await page.getByRole('tab', { name: 'Mes demandes' }).click();
  await page
    .getByRole('row', { name: /limites hors ligne.*En attente/ })
    .first()
    .getByRole('link')
    .first()
    .click();
  await page.waitForURL(/\/approvals\/[0-9a-f-]{36}/);
  const aged = await expirePendingRequest(openedRequestId(page));
  expect(aged, 'une seule demande vieillie, désignée par son identifiant').toBe(1);
  await page.reload();
  await expect(page.getByText(/échéance dépassée|expirée|Expirée/i).first()).toBeVisible();
  await shot(page, 'CU-15', 'expiree');
  await openEvent(page, liveName);
  await changeLimit(page, org1, '2700');
  await shot(page, 'CU-15', 'refaite');
});
