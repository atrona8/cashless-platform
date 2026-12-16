import { expect, test } from '@playwright/test';
import { clickNav, confirmDialog, decideRequest, otherSession, prepare, who } from './support';
import { ids, mainText, openScreen, sessionOf, settled, snap } from './support-wp15';

// CU-26 — Identifications des clients (KYC), de bout en bout (WP19) : le prestataire lit l'identification faite au
// guichet par l'activité du banc ; l'organisateur 1 demande la révocation (motif de 10 caractères, demande à deux) ;
// le prestataire 1 la valide ; l'identification est révoquée.
test('CU-26 Révoquer une identification KYC', async ({ browser }) => {
  await prepare('activite');
  const i = ids();
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const ope = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(ope, 'Identifications des clients', 'Identifications des clients');
  await settled(ope);
  await expect(ope.getByRole('row', { name: /4821/ }).first()).toBeVisible();
  expect(await mainText(ope)).not.toMatch(/Aucune identification/);
  await snap(ope, 'CU-26', 'prestataire');
  await ope.context().close();

  // Étape 1 : l'organisateur demande la révocation (motif de 10 caractères au moins).
  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await clickNav(org, 'Événements');
  await org.getByRole('link', { name: i.liveEventName }).first().click();
  await openScreen(org, /Identifications des clients/, 'Identifications des clients');
  const select = org.getByRole('combobox', { name: 'Événement', exact: true });
  await select.click();
  await org
    .getByRole('option', { name: new RegExp(i.liveEventName) })
    .first()
    .click();
  await settled(org);
  const row = org.getByRole('row', { name: /4821/ }).first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Révoquer' }).click();
  // Motif trop court : refusé par l'écran avant tout envoi.
  await org.getByRole('dialog').getByRole('textbox').first().fill('court');
  await org.getByRole('dialog').getByRole('button', { name: 'Demander la révocation' }).click();
  await expect(org.getByRole('dialog')).toContainText(/Le motif doit comporter au moins 10/);
  await confirmDialog(org, org1, 'Demander la révocation', 'Pièce signalée comme volée');
  await expect(org.locator('main')).toContainText(/Demande créée/);
  await expect(org.locator('main')).toContainText(/attend l'approbation d'une autre personne/);
  await snap(org, 'CU-26', 'demande');
  await org.context().close();

  // Étape 2 : le prestataire valide ; l'identification est révoquée.
  const p = await otherSession(browser, ope1);
  await decideRequest(p, ope1, /identification|Identification|KYC|révocation/i, 'Approuver');
  await settled(p);
  await snap(p, 'CU-26', 'validee');
  await openScreen(p, 'Identifications des clients', 'Identifications des clients');
  await settled(p);
  await expect(p.getByRole('row', { name: /4821/ }).first()).toContainText('Révoquée');
  await p.context().close();
});
