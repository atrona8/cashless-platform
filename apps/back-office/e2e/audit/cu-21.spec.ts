import { expect, test } from '@playwright/test';
import { prepare, reauthIfAsked, who } from './support';
import { ids, mainText, openScreen, partial, sessionOf, settled, snap } from './support-wp15';

// CU-21 — App festivalier : le prestataire règle le mode (écriture à deux), l'organisateur ferme un usage.
test('CU-21 App festivalier : mode, paiement, interrupteurs', async ({ browser }) => {
  await prepare('staff');
  const i = ids();
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const ope = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(ope, /App festivalier/, 'App festivalier');
  await settled(ope);
  // Le mode se pose en un enregistrement (version suivante) ; on choisit un mode différent du mode courant.
  const topup = ope.getByRole('radio', { name: /Achat sur bracelet(?! et QR)/ });
  await (
    (await topup.isChecked()) ? ope.getByRole('radio', { name: /Achat sur bracelet et QR/ }) : topup
  ).check();
  await ope.getByRole('button', { name: 'Enregistrer le mode' }).click();
  await reauthIfAsked(ope, ope1);
  await expect(ope.getByRole('status').filter({ hasText: /Mode enregistré/ })).toBeVisible();
  await snap(ope, 'CU-21', 'mode-demande');
  await ope.context().close();

  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await org.getByRole('navigation').getByRole('link', { name: 'Événements' }).first().click();
  await org.getByRole('link', { name: i.liveEventName }).first().click();
  await org
    .getByRole('navigation', { name: "Gérer l'événement" })
    .getByRole('link', { name: 'Réglages' })
    .click();
  await settled(org);
  await org.getByRole('tab', { name: 'App festivalier' }).click();
  await snap(org, 'CU-21', 'reglages-app');
  expect(await mainText(org)).toMatch(/App festivalier/);
  partial(
    'CU-21',
    'le grand livre de l’app est en lecture seule (actions : mission H) ; l’effet du mode sur les achats n’est pas joué faute d’application cliente',
  );
  await org.context().close();
});
