import { expect, test } from '@playwright/test';
import { confirmDialog, decideRequest, otherSession, prepare, who } from './support';
import { mainText, openScreen, sessionOf, settled, snap } from './support-wp15';

// CU-27 — Portefeuilles de l'app bloqués, de bout en bout (WP19) : le portefeuille a été bloqué par une contestation de
// paiement réelle (notification signée du prestataire de paiement de test, activité du banc). Le prestataire 1 demande
// le déblocage ; le prestataire 2 l'approuve ; le portefeuille n'est plus dans la liste des bloqués.
test('CU-27 Débloquer un portefeuille de l’app', async ({ browser }) => {
  await prepare('activite');
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const ope2 = who('OPERATOR_ADMIN', 2, 'A');
  const p1 = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(p1, /Portefeuilles de l/, 'Portefeuilles bloqués');
  await settled(p1);
  expect(await mainText(p1)).toMatch(/Le déblocage demande deux administrateurs du prestataire/);
  const row = p1.getByRole('row').filter({ hasText: 'Contestation de paiement' }).first();
  await expect(row).toBeVisible();
  await snap(p1, 'CU-27', 'portefeuilles-bloques');
  await row.getByRole('button', { name: 'Demander le déblocage' }).click();
  await confirmDialog(p1, ope1, 'Envoyer la demande');
  await expect(p1.locator('main')).toContainText(/Demande de déblocage envoyée/);
  await snap(p1, 'CU-27', 'demande-envoyee');
  await p1.context().close();

  const p2 = await otherSession(browser, ope2);
  await decideRequest(p2, ope2, /déblocage|Déblocage|WALLET_UNBLOCK/i, 'Approuver');
  await settled(p2);
  await openScreen(p2, /Portefeuilles de l/, 'Portefeuilles bloqués');
  await settled(p2);
  await expect(p2.locator('main')).toContainText('Aucun portefeuille bloqué pour ces filtres.');
  await snap(p2, 'CU-27', 'debloque');
  await p2.context().close();
});
