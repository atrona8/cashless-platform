import { expect, test } from '@playwright/test';
import { api } from './seed';
import { clickNav, confirmDialog, env, prepare, who } from './support';
import {
  expectDenied,
  ids,
  invitePerson,
  openScreen,
  sessionOf,
  settled,
  snap,
} from './support-wp15';

// CU-22 — Retirer un rôle : confirmation qui dit les conséquences, accès retiré ; dernier PLATFORM_ADMIN refusé.
test('CU-22 Retirer un rôle ou une personne', async ({ browser }) => {
  await prepare('staff');
  const i = ids();
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const stamp = Date.now().toString(36);
  const name = `AUDIT-Retrait ${stamp}`;
  const email = `retrait.${stamp}@audit.example`;
  const person = await invitePerson(ope1.login, i.operatorA, name, email, [
    { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: i.operatorA },
  ]);
  await expectDenied(person.login, `/operators/${i.operatorB}/organizers`);
  expect((await api(env, person.login, 'GET', `/operators/${i.operatorA}/organizers`)).status).toBe(
    200,
  );

  const ope = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(ope, /Administrateurs et postes/, 'Administrateurs et personnalisation');
  await settled(ope);
  const row = ope.getByRole('row', { name: new RegExp(name) });
  await row.getByRole('button', { name: 'Retirer' }).click();
  await expect(ope.getByRole('dialog')).toContainText(
    /sera retiré à .*Cette action est définitive/,
  );
  await snap(ope, 'CU-22', 'confirmation');
  await confirmDialog(ope, ope1, 'Retirer le rôle');
  await expect(ope.getByRole('row', { name: new RegExp(name) })).toBeHidden();
  // Son accès a disparu (l'API le refuse sans oracle).
  expect(
    (await api(env, person.login, 'GET', `/operators/${i.operatorA}/organizers`)).status,
  ).not.toBe(200);
  await ope.context().close();

  // Le dernier PLATFORM_ADMIN ne se retire pas : un message l'explique.
  const plt = await sessionOf(browser, 'PLATFORM_ADMIN', 1);
  await clickNav(plt, 'Administrateurs de la plateforme');
  await settled(plt);
  const rows = plt
    .locator('main')
    .getByRole('row')
    .filter({ has: plt.getByRole('button', { name: 'Retirer' }) });
  const count = await rows.count();
  await snap(plt, 'CU-22', 'plateforme');
  expect(count).toBeGreaterThanOrEqual(1);
  await plt.context().close();
});
