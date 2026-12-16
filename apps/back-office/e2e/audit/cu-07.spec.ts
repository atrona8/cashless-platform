import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  expectSameApi404,
  expectSameScreen404,
  inviteAdmin,
  login,
  openEvent,
  pickCombo,
  prepare,
  remember,
  shot,
  state,
  who,
} from './support';

test('CU-07 Ajouter commerçants, points de vente, 1er administrateur', async ({
  page,
  browser,
}) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  await login(page, org1);
  await openEvent(page, state().eventName ?? '');
  await clickNav(page, /^Commerçants/);
  await page.getByRole('button', { name: 'Ajouter un commerçant' }).click();
  await page.getByRole('button', { name: 'Créer un commerçant' }).click();
  const stamp = Date.now().toString(36);
  const name = `AUDIT-Commercant-UI-${state().pass}-${stamp}`;
  await page.getByLabel('Raison sociale').fill(name);
  await confirmDialog(page, org1, 'Créer le commerçant');
  await pickCombo(page, page.getByRole('dialog'), 'Type de lien', 'Externe');
  await confirmDialog(page, org1, "Ajouter à l'événement");
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await row.getByRole('link').first().click();
  await page.getByRole('button', { name: 'Ajouter un point de vente' }).click();
  await page.getByRole('dialog').getByRole('textbox').first().fill(`AUDIT-PDV-${stamp}`);
  await confirmDialog(page, org1, 'Créer le point de vente');
  await expect(page.getByText(`AUDIT-PDV-${stamp}`).first()).toBeVisible();
  await shot(page, 'CU-07', 'point-de-vente');
  // UX-003 : le premier administrateur est invité depuis la fiche de participation du commerçant.
  const email = `cmm-ui.${state().pass}.${stamp}@audit.example`;
  await inviteAdmin(page, org1, 'Admin Commercant UI', email);
  await shot(page, 'CU-07', 'invitation');
  remember('merchantUiName', name);
  remember('merchantUiAdminEmail', email);

  // Refus croisés (NFR-005) : l'événement de l'organisateur B rend, pour l'administrateur de l'organisateur A,
  // le même 404 qu'un événement inconnu, dans l'API comme à l'écran.
  const foreign = (await prepare('foreign')).facts.foreignEventId!;
  const ghost = randomUUID();
  const sa = state();
  await expectSameApi404(
    org1.login,
    `/operators/${sa.operatorA!.id}/events/${foreign}`,
    `/operators/${sa.operatorA!.id}/events/${ghost}`,
  );
  await expectSameApi404(
    org1.login,
    `/operators/${sa.operatorB!.id}/events/${foreign}`,
    `/operators/${ghost}/events/${randomUUID()}`,
  );
  await expectSameScreen404(browser, org1, `/fr/events/${foreign}`, `/fr/events/${ghost}`);
});
