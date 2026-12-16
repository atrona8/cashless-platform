import { expect, test } from '@playwright/test';
import { prepare, login, who } from './support';
import { ids, invitePerson, snap } from './support-wp15';

// CU-23 — Plusieurs rôles : le sélecteur d'espace change la barre et l'accueil ; l'événement choisi est gardé.
test('CU-23 Plusieurs rôles : changer d’espace', async ({ page }) => {
  await prepare('staff');
  const i = ids();
  const stamp = Date.now().toString(36);
  const email = `deuxroles.${stamp}@audit.example`;
  const p = await invitePerson(
    who('OPERATOR_ADMIN', 1, 'A').login,
    i.operatorA,
    `AUDIT-DeuxRoles ${stamp}`,
    email,
    [
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: i.operatorA },
      { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: i.organizerA },
    ],
  );
  await login(page, { login: p.login });
  const switcher = page.getByRole('button', { name: "Changer d'espace" });
  await expect(switcher).toBeVisible();
  const before = await page.getByRole('navigation').first().innerText();
  await switcher.click();
  const options = page.getByRole('option');
  await expect(options).toHaveCount(2);
  const names = await options.allInnerTexts();
  await snap(page, 'CU-23', 'choix-espace');
  const other = names.find((n) => !/Prestataire/.test(n))!;
  await page.getByRole('option', { name: other }).click();
  await page.waitForLoadState('networkidle');
  const after = await page.getByRole('navigation').first().innerText();
  expect(after, 'la barre change avec l’espace').not.toBe(before);
  await snap(page, 'CU-23', 'autre-espace');
});
