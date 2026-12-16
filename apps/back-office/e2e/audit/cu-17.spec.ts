import { expect, test } from '@playwright/test';
import { clickNav, prepare, who } from './support';
import {
  expectDenied,
  expectNoNav,
  ids,
  mainText,
  openScreen,
  sessionOf,
  settled,
  snap,
} from './support-wp15';

// CU-17 — Supervision : poste, terminaux, appels des stands, personnel bloqué.
test('CU-17 Supervision : terminaux, appels, personnel bloqué', async ({ browser }) => {
  await prepare('staff');
  const i = ids();
  const sup = await sessionOf(browser, 'SUPERVISOR', 1, 'A');
  const main = sup.locator('main');
  await expect(main.getByRole('heading', { name: 'Poste de supervision' })).toBeVisible();
  for (const h of ['Appels des stands', 'Terminaux', 'Personnel bloqué', 'Demandes d’annulation']) {
    await expect(main.getByRole('heading', { name: h })).toBeVisible();
  }
  await snap(sup, 'CU-17', 'poste');
  await openScreen(sup, 'Terminaux de l’événement', "Terminaux de l'événement");
  await settled(sup);
  expect(await mainText(sup)).toMatch(/Événement : AUDIT-Festival-(Commercants|En-cours)/);
  await snap(sup, 'CU-17', 'terminaux');
  await openScreen(sup, 'Personnel bloqué', 'Personnel bloqué');
  await settled(sup);
  expect(await mainText(sup)).toMatch(/appelez le responsable du commerçant/);
  await snap(sup, 'CU-17', 'personnel-bloque');
  // Le superviseur n'a ni les écrans du prestataire ni ceux de l'organisateur (menu), ni leurs lectures (API).
  await expectNoNav(sup, 'Organisateurs');
  await expectNoNav(sup, 'Personnel de l’événement');
  await clickNav(sup, 'Poste de supervision');
  await expectDenied(who('SUPERVISOR', 1, 'A').login, `/operators/${i.operatorB}/organizers`);
  await expectDenied(
    who('SUPERVISOR', 1, 'A').login,
    `/operators/${i.operatorB}/events/${i.foreignEvent}`,
  );
  await sup.context().close();
});
