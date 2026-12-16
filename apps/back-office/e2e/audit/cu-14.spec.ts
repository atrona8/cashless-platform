import { expect, test } from '@playwright/test';
import {
  decideRequest,
  expectEventState,
  expectEventStateFresh,
  openClosing,
  expectReadOnlyClosing,
  finding,
  login,
  manage,
  openEvent,
  reauthIfAsked,
  otherSession,
  prepare,
  requestTransition,
  shot,
  state,
  who,
} from './support';

// CU-14 — Règlement vers Clôturé (à deux) : demande EVENT_CLOSE, validation par la seconde personne, lecture seule.
test('CU-14 Règlement vers Clôturé (à deux)', async ({ page, browser }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const org2 = who('ORGANIZER_ADMIN', 2, 'A');
  await login(page, org1);
  // Préalable du passage : les six étapes de clôture de la phase (aperçu, puis exécution), une par une.
  await openEvent(page, state().eventName ?? '');
  await manage(page, 'Clôture');
  await page.getByRole('heading', { name: 'Étapes de clôture' }).waitFor();
  await expectEventState(page, 'Règlement');
  let executed = 0;
  for (let i = 0; i < 8; i += 1) {
    const open = page.getByRole('button', { name: /^Ouvrir/ });
    if ((await open.count()) === 0) break;
    executed += 1;
    await open.first().click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: "Voir l'aperçu" }).click();
    await page.getByRole('button', { name: 'Exécuter', exact: true }).click();
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: "Confirmer l'exécution" }).click();
    await reauthIfAsked(page, org1);
    await expect(page.getByText(/Étape exécutée|Sans objet|Faite/).first()).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(800);
  }
  // Le passage exige que les six étapes aient été exécutées : la boucle échoue si aucune n'était à faire.
  expect(executed, 'étapes de clôture exécutées').toBe(6);
  await shot(page, 'CU-14', 'etapes-de-cloture');
  await requestTransition(page, org1, state().eventName ?? '', 'Clos');
  await expect(page.getByText(/en attente d'une seconde personne/i).first()).toBeVisible();
  await shot(page, 'CU-14', 'demande-creee');
  const p2 = await otherSession(browser, org2);
  await decideRequest(p2, org2, /Clôture d'un événement/, 'Approuver');
  await shot(p2, 'CU-14', 'validee');
  await p2.context().close();
  await expectEventStateFresh(browser, org1, state().eventName ?? '', 'Clos');
  const fresh = await otherSession(browser, org1);
  await openClosing(fresh, state().eventName ?? '');
  await expectReadOnlyClosing(fresh);
  await fresh.context().close();
  await shot(page, 'CU-14', 'clos-lecture-seule');
  finding(
    'CU-14',
    'scénario périmé ou écart : la clôture se fait sans aucun versement (la condition « versements confirmés » est remplie à vide) ; aucun versement réel au banc',
  );
});
