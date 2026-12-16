import { expect, test } from '@playwright/test';
import { prepare } from './support';
import { mainText, openScreen, partial, sessionOf, settled, snap } from './support-wp15';

// CU-28 — Anomalies : liste filtrable ; la résolution d'ISSUANCE_COVERAGE_GAP libère la condition de la clôture.
test('CU-28 Anomalies et ISSUANCE_COVERAGE_GAP', async ({ browser }) => {
  await prepare('staff');
  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await openScreen(org, 'Anomalies', 'Anomalies');
  await settled(org);
  expect(await mainText(org)).toMatch(/Statut.*Type/);
  await org.getByRole('button', { name: 'Appliquer' }).click();
  await settled(org);
  await expect(org.locator('main')).not.toContainText(/erreur/i);
  await snap(org, 'CU-28', 'anomalies');
  partial(
    'CU-28',
    'NON JOUÉ DE BOUT EN BOUT, PARTIEL ACCEPTÉ PAR LE PORTEUR LE 16/12/2026 (WP19) : ISSUANCE_COVERAGE_GAP ne naît par aucun chemin légitime du banc. Il est écrit par le refus du passage en Règlement quand les UV créditées dépassent l’argent converti ; le seul moyen de l’obtenir, celui du test `desk-debt.spec.ts`, est de DÉSACTIVER les gardes du grand livre et de réécrire une ligne d’écriture (`ALTER TABLE posting DISABLE TRIGGER USER` puis UPDATE), ce que le banc ne fait pas (grand livre immuable). La liste des anomalies porte l’écart de caisse et les trous de séquence réels ; la résolution de ISSUANCE_COVERAGE_GAP et la libération de la condition d’ORG-17 restent non jouées',
  );
  await org.context().close();
});
