import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  decideRequest,
  finding,
  login,
  manage,
  openEvent,
  otherSession,
  prepare,
  recall,
  shot,
  state,
  who,
} from './support';

// CU-06 — Régler l'événement : sans seconde personne en Brouillon, à deux une fois l'événement En cours.
test('CU-06 Régler l’événement', async ({ page, browser }) => {
  await prepare('event');
  await prepare('live');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const org2 = who('ORGANIZER_ADMIN', 2, 'A');
  await login(page, org1);

  // Étape 1 : événement en Brouillon, la politique hors ligne est enregistrée sans seconde personne.
  await openEvent(page, state().eventName ?? '');
  await manage(page, 'Réglages');
  await shot(page, 'CU-06', 'reglages-brouillon');
  await clickNav(page, 'Politique hors ligne');
  const limit = page.locator('input[id$="-max_per_sale"]').first();
  await limit.fill('4000');
  await shot(page, 'CU-06', 'hors-ligne-brouillon');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText(/en attente d'une seconde personne|attente de/i)).toBeHidden();
  await shot(page, 'CU-06', 'hors-ligne-enregistre');

  // Étape 2 : événement En cours, un changement de limite crée une demande à deux.
  await openEvent(page, recall('liveEventName') ?? state().facts.liveEventName ?? '');
  await manage(page, 'Politique hors ligne');
  await page.locator('input[id$="-max_per_sale"]').first().fill('3000');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await confirmDialog(page, org1, /Confirmer|Envoyer|Enregistrer|Demander/).catch(() => undefined);
  await expect(page.getByText(/seconde personne/i).first()).toBeVisible();
  await shot(page, 'CU-06', 'demande-creee');
  const waiting = await page.getByText(/en attente de/i).count();
  if (waiting === 0)
    finding('CU-06', 'la page n’indique pas « en attente de [nom] » (texte générique seulement)');

  // Étape 3 : la seconde personne valide dans Demandes ; le réglage change.
  const p2 = await otherSession(browser, org2);
  await decideRequest(p2, org2, /Changement des limites hors ligne|hors ligne/i, 'Approuver');
  await shot(p2, 'CU-06', 'validee');
  await p2.context().close();
});
