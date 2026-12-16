import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  decideRequest,
  otherSession,
  prepare,
  state,
  who,
} from './support';
import {
  expectDenied,
  expectNoNav,
  ids,
  invitePerson,
  mainText,
  openScreen,
  partial,
  sessionOf,
  settled,
  snap,
} from './support-wp15';
import { env } from './support';
import { api } from './seed';

// CU-16 — Versements (WP19, de bout en bout sur l'activité réelle du banc). Le grand livre du banc est en modèle
// « plateforme » : seul le prestataire (ou la plateforme) est payé, après le règlement ; les deux lots demandés par le
// prestataire 1 (activité du banc) sont validés par le prestataire 2, puis le résultat est enregistré : « Payé » par le
// demandeur, « Échoué » par une troisième personne (l'écran n'offre pas l'échec à qui a préparé ou validé le lot) ; le nouveau lot est demandé par l'écran puis validé.
// Le justificatif est ouvert ; l'organisateur, le commerçant et la plateforme lisent leurs écrans.
test('CU-16 Versements : prestataire, organisateur, commerçant, plateforme', async ({
  browser,
}) => {
  await prepare('activite');
  const i = ids();
  const facts = state().facts;
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const ope2 = who('OPERATOR_ADMIN', 2, 'A');
  expect(facts.payoutRequestId, 'lot de versements demandé par l’activité du banc').toBeTruthy();

  // Étape 1a : le prestataire 2 valide le lot demandé par le prestataire 1 (action à deux).
  const p2 = await otherSession(browser, ope2);
  await decideRequest(p2, ope2, /versement|Versement|lot|PAYOUT/i, 'Approuver');
  await settled(p2);
  await snap(p2, 'CU-16', 'lot-valide');
  await p2.context().close();

  // Étape 1b : le résultat s'enregistre au prestataire (« Versements du prestataire »). Le demandeur ne peut pas
  // enregistrer l'échec (il a préparé le lot) : l'écran ne l'offre pas ; une troisième personne l'enregistre.
  const ope = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  const openPayouts = async (page: typeof ope) => {
    await openScreen(page, 'Versements du prestataire', 'Versements du prestataire');
    const event = page.getByRole('combobox', { name: 'Événement', exact: true });
    await event.click();
    await page
      .getByRole('option', { name: new RegExp(i.liveEventName) })
      .first()
      .click();
    await settled(page);
  };
  await openPayouts(ope);
  const initiated = ope.getByRole('row').filter({ hasText: 'Initié' });
  await expect(initiated.first()).toBeVisible();
  await snap(ope, 'CU-16', 'versement-initie');
  await initiated.first().getByRole('button', { name: 'Confirmer le virement' }).click();
  await ope.getByRole('dialog').getByRole('combobox', { name: 'Résultat' }).click();
  await expect(ope.locator('[role=listbox]').getByRole('option', { name: 'Échoué' })).toHaveCount(
    0,
  );
  await ope.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click();
  const ope3 = await invitePerson(
    ope1.login,
    i.operatorA,
    'Prestataire 3',
    `prestataire3.${state().pass}@audit.example`,
    [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: i.operatorA }],
  );
  const asked = await api(env, ope1.login, 'GET', '/approval-requests?status=PENDING');
  for (const r of (
    (asked.body as { data?: Array<{ approval_request_id: string; action: string }> }).data ?? []
  ).filter((x) => /ROLE/.test(x.action)))
    await api(env, ope2.login, 'POST', `/approval-requests/${r.approval_request_id}/approve`, {});
  const p3 = await otherSession(browser, { login: ope3.login });
  await openPayouts(p3);
  await p3
    .getByRole('row')
    .filter({ hasText: 'Initié' })
    .first()
    .getByRole('button', { name: 'Confirmer le virement' })
    .click();
  await p3.getByRole('dialog').getByRole('combobox', { name: 'Résultat' }).click();
  await p3.locator('[role=listbox]').getByRole('option', { name: 'Échoué' }).click();
  await p3
    .getByRole('dialog')
    .getByRole('textbox')
    .first()
    .fill('Compte bancaire du bénéficiaire clos');
  await confirmDialog(p3, { login: ope3.login }, 'Enregistrer');
  await settled(p3);
  await expect(p3.getByRole('row').filter({ hasText: 'Échoué' }).first()).toBeVisible();
  await snap(p3, 'CU-16', 'versement-echoue');
  await p3.context().close();

  // L'échec rend le droit : le prestataire 1 demande un nouveau lot PAR L'ÉCRAN, le prestataire 2 le valide,
  // le prestataire 1 confirme « Payé » avec la référence du virement.
  await ope.reload();
  await openPayouts(ope);
  await ope.getByRole('button', { name: 'Demander un lot' }).click();
  const batch = ope.getByRole('dialog');
  await batch.getByRole('combobox', { name: 'Bénéficiaire' }).click();
  await ope
    .locator('[role=listbox]')
    .getByRole('option', { name: /\(Prestataire\)/ })
    .click();
  expect(
    Number(await batch.getByRole('textbox', { name: /Montant/ }).inputValue()),
  ).toBeGreaterThan(0);
  await batch.getByRole('combobox', { name: 'Moyen' }).click();
  await ope.locator('[role=listbox]').getByRole('option', { name: 'Virement' }).click();
  await batch.getByRole('textbox', { name: 'IBAN' }).fill('SN08SN0100152000048500003035');
  await snap(ope, 'CU-16', 'demander-un-lot');
  await confirmDialog(ope, ope1, 'Envoyer pour approbation');
  await expect(ope.locator('main')).toContainText(/en attente d'approbation/);
  const p2b = await otherSession(browser, ope2);
  await decideRequest(p2b, ope2, /versement|Versement|lot|PAYOUT/i, 'Approuver');
  await p2b.context().close();
  await ope.reload();
  await openPayouts(ope);
  await ope
    .getByRole('row')
    .filter({ hasText: 'Initié' })
    .first()
    .getByRole('button', { name: 'Confirmer le virement' })
    .click();
  await ope.getByRole('dialog').getByRole('textbox').first().fill('VIREMENT-REF-AUDIT-0001');
  await confirmDialog(ope, ope1, 'Enregistrer');
  await settled(ope);
  await expect(ope.getByRole('row').filter({ hasText: 'Confirmé' }).first()).toBeVisible();
  await snap(ope, 'CU-16', 'versement-confirme');
  // Justificatif du versement au prestataire.
  await ope.getByRole('button', { name: 'Justificatif' }).first().click();
  await expect(ope.locator('main')).toContainText(/Total \(somme des lignes\)/);
  await snap(ope, 'CU-16', 'justificatif');
  await ope.context().close();

  // Commerçant : « Mes versements », sans coordonnée bancaire ; aucun écran des versements d'un autre.
  const mch = await sessionOf(browser, 'MERCHANT_ADMIN', 1, 'A');
  await openScreen(mch, 'Versements', 'Mes versements');
  await settled(mch);
  expect(await mainText(mch)).toMatch(/Aucune coordonnée bancaire n'est affichée/);
  await snap(mch, 'CU-16', 'commercant');
  await expectNoNav(mch, 'Versements du prestataire');
  await mch.context().close();

  // Organisateur : les finances de l'événement (versements) depuis la fiche de l'événement.
  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await clickNav(org, 'Événements');
  await org.getByRole('link', { name: i.liveEventName }).first().click();
  await org.locator('main').getByRole('link', { name: 'Finances' }).first().click();
  await settled(org);
  await org.locator('main').getByRole('link', { name: 'Versements' }).first().click();
  await settled(org);
  await expect(org.getByRole('row').filter({ hasText: 'Échoué' }).first()).toBeVisible();
  await snap(org, 'CU-16', 'organisateur-finances');
  await org.context().close();

  // Plateforme : la redevance à valider (lecture et décision à part).
  const plt = await sessionOf(browser, 'PLATFORM_ADMIN', 1);
  await openScreen(plt, 'Redevance : versements à valider', 'Redevance');
  await snap(plt, 'CU-16', 'plateforme');
  await plt.context().close();

  // Refus croisé : un commerçant ne lit pas les versements d'un prestataire d'un autre prestataire.
  await expectDenied(who('MERCHANT_ADMIN', 1, 'A').login, `/operators/${i.operatorB}/organizers`);
  partial(
    'CU-16',
    'calendrier des versements, mission F (non livrée) ; lot de commerçants et contestation d’un versement : sans objet au banc (modèle plateforme : seul le prestataire est payé, droit né au règlement) ; texte du scénario périmé (« l’organisateur prépare un lot »)',
  );
});
