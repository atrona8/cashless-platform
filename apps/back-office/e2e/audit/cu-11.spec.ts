import { expect, test } from '@playwright/test';
import {
  clickNav,
  decideRequest,
  expectEventStateFresh,
  expectEventState,
  finding,
  login,
  otherSession,
  prepare,
  requestTransition,
  shot,
  state,
  who,
} from './support';

// CU-11 — Brouillon vers En cours (à deux) : demande EVENT_GO_LIVE, l'auteur ne peut pas la valider, la seconde oui.
test('CU-11 Brouillon vers En cours (à deux)', async ({ page, browser }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const org2 = who('ORGANIZER_ADMIN', 2, 'A');
  await login(page, org1);
  await requestTransition(page, org1, state().eventName ?? '', 'En cours');
  await expect(page.getByText(/en attente d'une seconde personne/i).first()).toBeVisible();
  await expectEventState(page, 'Brouillon');
  await shot(page, 'CU-11', 'demande-creee');

  // Étape 2 : l'auteur essaie de valider sa propre demande.
  await clickNav(page, 'Demandes');
  await page.getByRole('tab', { name: 'Mes demandes' }).click();
  await page
    .getByRole('row', { name: /Mise en ligne/ })
    .first()
    .getByRole('link')
    .first()
    .click();
  const approve = page.getByRole('button', { name: 'Approuver', exact: true });
  const blocked = (await approve.count()) === 0 || (await approve.isDisabled());
  expect(blocked, 'l’auteur ne peut pas approuver sa propre demande').toBe(true);
  await expect(
    page.getByText(/une autre personne doit la décider|créée par vous/i).first(),
  ).toBeVisible();
  await shot(page, 'CU-11', 'auteur-bloque');
  finding(
    'CU-11',
    'scénario périmé : le refus d’auteur dit « Vous avez créé cette demande ; une autre personne doit la décider » (le scénario cite « n’est plus à décider »)',
  );

  // Étape 3 : la seconde personne valide ; l'événement passe En cours.
  const p2 = await otherSession(browser, org2);
  await decideRequest(p2, org2, /Mise en ligne/, 'Approuver');
  await shot(p2, 'CU-11', 'validee');
  await p2.context().close();
  await expectEventStateFresh(browser, org1, state().eventName ?? '', 'En cours');
});
