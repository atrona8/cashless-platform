import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  activateFromMail,
  clickNav,
  confirmDialog,
  expectSameApi404,
  expectSameScreen404,
  finding,
  inviteAdmin,
  login,
  otherSession,
  remember,
  shot,
  state,
  who,
} from './support';

// CU-04 — Inviter deux administrateurs d'organisateur (OPERATOR_ADMIN) ; le second active son invitation.
test('CU-04 Inviter deux administrateurs d’organisateur', async ({ page, browser }) => {
  const op = who('OPERATOR_ADMIN', 1, 'A');
  const name = `AUDIT-Organisateur-${state().pass}`;
  await login(page, op);
  await clickNav(page, 'Organisateurs');
  await page.getByRole('button', { name: 'Nouvel organisateur' }).click();
  await page.getByRole('dialog').getByLabel('Raison sociale').fill(name);
  await confirmDialog(page, op, "Créer l'organisateur");
  await page.getByText(name).first().click();
  await expect(page.getByRole('heading', { name: 'Administrateurs' })).toBeVisible();
  await shot(page, 'CU-04', 'fiche-organisateur');

  const stamp = Date.now().toString(36);
  const first = `orga-ui1.${state().pass}.${stamp}@audit.example`;
  const second = `orga-ui2.${state().pass}.${stamp}@audit.example`;
  await inviteAdmin(page, op, 'Admin UI Organisateur 1', first);
  // UX-002 : avec un seul administrateur, un bandeau l'indique.
  await expect(page.getByText(/au moins deux administrateurs actifs/)).toBeVisible();
  await shot(page, 'CU-04', 'bandeau-un-seul');
  await inviteAdmin(page, op, 'Admin UI Organisateur 2', second);
  await expect(page.getByText(/au moins deux administrateurs actifs/)).toBeHidden();
  await shot(page, 'CU-04', 'deux-invitations');
  remember('organizerUiName', name);
  remember('organizerUiAdmin1', first);
  remember('organizerUiAdmin2', second);

  // Étape 2 : la seconde personne active son invitation et arrive dans l'espace organisateur.
  await activateFromMail(browser, second);
  const p2 = await otherSession(browser, { login: second });
  await expect(p2.getByRole('navigation').getByRole('link', { name: 'Événements' })).toBeVisible();
  await shot(p2, 'CU-04', 'espace-organisateur');
  if (
    !(await p2
      .getByText(/Organisateur|organisateur/)
      .first()
      .isVisible())
  ) {
    finding('CU-04', 'l’espace organisateur n’indique pas le profil actif');
  }
  await p2.context().close();

  // Refus croisés (NFR-005) : le prestataire B et son organisateur B existent ; pour l'administrateur du
  // prestataire A, ils rendent le même 404 qu'une ressource inconnue, dans l'API comme à l'écran.
  const st = state();
  const ghost = randomUUID();
  await expectSameApi404(
    op.login,
    `/operators/${st.operatorB!.id}/organizers/${st.organizerB!.id}`,
    `/operators/${ghost}/organizers/${randomUUID()}`,
  );
  await expectSameApi404(
    op.login,
    `/operators/${st.operatorA!.id}/organizers/${st.organizerB!.id}`,
    `/operators/${st.operatorA!.id}/organizers/${ghost}`,
  );
  await expectSameScreen404(
    browser,
    op,
    `/fr/organizers/${st.organizerB!.id}`,
    `/fr/organizers/${ghost}`,
  );
  await expectSameScreen404(
    browser,
    op,
    `/fr/operators/${st.operatorB!.id}`,
    `/fr/operators/${ghost}`,
  );
});
