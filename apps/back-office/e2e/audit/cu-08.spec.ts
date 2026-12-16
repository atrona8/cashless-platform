import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  login,
  newMemberWithRole,
  openEvent,
  prepare,
  remember,
  shot,
  state,
  who,
} from './support';

// CU-08 — Créer superviseurs et caissiers (ORGANIZER_ADMIN) : le superviseur est invité ; le code d'activation du
// caissier s'affiche une seule fois.
test('CU-08 Créer superviseurs et caissiers', async ({ page }) => {
  await prepare('event');
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  await login(page, org1);
  await openEvent(page, state().eventName ?? '');
  await clickNav(page, /^Personnel/);
  const stamp = Date.now().toString(36);
  const supEmail = `sup-ui.${state().pass}.${stamp}@audit.example`;
  await newMemberWithRole(
    page,
    org1,
    `Superviseur UI ${stamp}`,
    supEmail,
    'Superviseur',
    'Événement',
  );
  const supRow = page.getByRole('row', { name: new RegExp(`Superviseur UI ${stamp}`) });
  await expect(supRow).toBeVisible();
  await expect(supRow.getByRole('button', { name: /Renvoyer l'invitation/ })).toBeVisible();
  await shot(page, 'CU-08', 'superviseur-invite');
  remember('supervisorUiEmail', supEmail);

  const cashEmail = `cais-ui.${state().pass}.${stamp}@audit.example`;
  await newMemberWithRole(page, org1, `Caissier UI ${stamp}`, cashEmail, 'Caissier', 'Événement');
  const row = page.getByRole('row', { name: new RegExp(`Caissier UI ${stamp}`) });
  await expect(row).toBeVisible();
  // Le dialogue d'émission du code s'ouvre seul après l'attribution du rôle de caissier.
  const emit = page.getByRole('dialog');
  await expect(emit.getByText(/affiché une seule fois/)).toBeVisible();
  await shot(page, 'CU-08', 'code-activation-demande');
  await confirmDialog(page, org1, 'Émettre le code');
  const shown = page.getByRole('dialog');
  await expect(shown).toBeVisible();
  // Le code est un secret : ni capture, ni journal (A11). On vérifie seulement sa forme et sa mention « une fois ».
  await expect(shown.getByText(/ne sera plus jamais affiché/)).toBeVisible();
  await expect(shown.getByText(/^\d{8}$/)).toBeVisible();
  await shown.getByRole('button').last().click();
  await expect(page.getByRole('dialog')).toBeHidden();
});
