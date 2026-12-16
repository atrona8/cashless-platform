import { expect, test } from '@playwright/test';
import { clickNav, confirmDialog, decideRequest, otherSession, prepare, who } from './support';
import { ids, mainText, sessionOf, settled, snap } from './support-wp15';

// CU-18 — Ventes et annulation (WP19, de bout en bout) : le superviseur demande l'annulation d'une vente réelle du
// banc (action à deux), la demande reste « en attente » et la vente reste valide ; l'administrateur de l'organisateur
// la valide par « Demandes » ; la vente est alors annulée (écriture inverse, état « Annulée »).
test('CU-18 Ventes : demande d’annulation par le superviseur', async ({ browser }) => {
  await prepare('activite');
  const i = ids();
  const sup1 = who('SUPERVISOR', 1, 'A');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const sup = await sessionOf(browser, 'SUPERVISOR', 1, 'A');
  // Du poste du superviseur : la file des demandes d'annulation hors délai (SUP-08) est atteinte par clic.
  await sup.getByRole('link', { name: 'Voir les demandes d’annulation' }).click();
  await settled(sup);
  await expect(sup.locator('main').getByRole('heading').first()).toBeVisible();
  expect(await mainText(sup)).toMatch(/annulation/i);
  await snap(sup, 'CU-18', 'demandes-annulation');
  // Étape 1 : Ventes de l'événement en cours, une vente, « Demander l'annulation ».
  await clickNav(sup, 'Événements');
  await sup.getByRole('link', { name: i.liveEventName }).first().click();
  await sup
    .locator('main')
    .getByRole('link', { name: /^Ventes/ })
    .first()
    .click();
  await settled(sup);
  const valid = sup.getByRole('row').filter({ hasText: 'Valide' });
  await expect(valid.first()).toBeVisible();
  await snap(sup, 'CU-18', 'ventes');
  await valid.first().getByRole('link').first().click();
  await settled(sup);
  await expect(sup.locator('main')).toContainText(/Vente/);
  await expect(sup.locator('main')).toContainText('Valide');
  await sup.getByRole('button', { name: 'Demander l’annulation' }).click();
  await sup.getByRole('dialog').getByLabel('Motif').selectOption('CUSTOMER_CANCELLED');
  await confirmDialog(sup, sup1, 'Envoyer la demande');
  await expect(sup.locator('main')).toContainText(/Demande envoyée/);
  await expect(sup.locator('main')).toContainText(/La vente reste valide/);
  await snap(sup, 'CU-18', 'demande-envoyee');
  await sup.context().close();

  // Étape 2 : l'administrateur de l'organisateur valide ; la vente est annulée.
  const org = await otherSession(browser, org1);
  await decideRequest(org, org1, /annul|Annul|vente/i, 'Approuver');
  await settled(org);
  await snap(org, 'CU-18', 'validee');
  await org.context().close();
  const sup2 = await sessionOf(browser, 'SUPERVISOR', 1, 'A');
  await clickNav(sup2, 'Événements');
  await sup2.getByRole('link', { name: i.liveEventName }).first().click();
  await sup2
    .locator('main')
    .getByRole('link', { name: /^Ventes/ })
    .first()
    .click();
  await settled(sup2);
  await expect(sup2.locator('main')).toContainText('Annulée');
  await snap(sup2, 'CU-18', 'vente-annulee');
  await sup2.context().close();
});
