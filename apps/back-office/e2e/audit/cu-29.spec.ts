import { expect, test } from '@playwright/test';
import { clickNav, confirmDialog, decideRequest, otherSession, prepare, who } from './support';
import { openScreen, partial, sessionOf, settled, snap } from './support-wp15';

/** Date d'effet toujours postérieure à celle d'un passage précédent (base rejouée) : environ 13 mois, plus l'heure. */
const effectiveDate = (): string =>
  new Date(Date.now() + 400 * 86_400_000 + (Date.now() % 100_000_000)).toISOString().slice(0, 10);

// CU-29 — Législation et contrats : une nouvelle version d'un profil se publie par une demande à deux, validée par
// la seconde personne de la plateforme ; la fiche du prestataire propose le contrat plateforme–prestataire.
test('CU-29 Contrats, législation, versions à deux', async ({ browser }) => {
  await prepare('staff');
  const plt1 = who('PLATFORM_ADMIN', 1);
  const plt2 = who('PLATFORM_ADMIN', 2);
  const plt = await sessionOf(browser, 'PLATFORM_ADMIN', 1);
  await openScreen(plt, 'Profils de législation', 'Profils de législation');
  await settled(plt);
  await plt.getByRole('link', { name: 'SN' }).last().click();
  await expect(plt.getByRole('heading', { name: 'Profil de législation' })).toBeVisible();
  await plt.getByRole('button', { name: 'Nouvelle version' }).click();
  const dialog = plt.getByRole('dialog');
  await dialog.getByLabel(/Date d'effet/).fill(effectiveDate());
  // Un changement de plafond est l'action à deux JURISDICTION_LIMITS_CHANGE (202) ; sans lui la version est publiée seule.
  await dialog
    .getByLabel(/^Plafond de solde d'un client identifié/)
    .fill(String(5_000_000 + (Date.now() % 100_000)));
  await snap(plt, 'CU-29', 'nouvelle-version');
  await confirmDialog(plt, plt1, 'Publier la version');
  await expect(plt.locator('main')).toContainText(/en attente d'une seconde personne|demande/i);
  await snap(plt, 'CU-29', 'demande-creee');
  await plt.context().close();

  const p2 = await otherSession(browser, plt2);
  await decideRequest(p2, plt2, /limites|législation|juridiction/i, 'Approuver');
  await snap(p2, 'CU-29', 'validee');
  await p2.context().close();

  // Contrat plateforme–prestataire : la fiche du prestataire propose la création du contrat.
  const fiche = await sessionOf(browser, 'PLATFORM_ADMIN', 1);
  await clickNav(fiche, 'Prestataires');
  await fiche
    .getByRole('link', { name: /AUDIT-Prestataire-A/ })
    .first()
    .click();
  await settled(fiche);
  await expect(
    fiche.getByRole('button', { name: /Créer le contrat|Nouvelle version/ }).first(),
  ).toBeVisible();
  await snap(fiche, 'CU-29', 'contrat');
  partial(
    'CU-29',
    'la nouvelle version du contrat plateforme–prestataire est vue à l’écran (fiche du prestataire) mais n’est pas publiée : sa décision à deux suit le même mécanisme que la législation',
  );
  await fiche.context().close();
});
