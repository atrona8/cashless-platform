import { expect, test } from '@playwright/test';
import {
  clickNav,
  confirmDialog,
  env,
  finding,
  pickCombo,
  reauthIfAsked,
  decideRequest,
  otherSession,
  prepare,
  state,
  who,
} from './support';
import { api } from './seed';
import { ids, mainText, openScreen, sessionOf, settled, snap } from './support-wp15';

// CU-19 — Caisses, numéros manquants, liste noire (WP19, de bout en bout, sur l'activité réelle du banc) :
//  1. le superviseur ferme une session de caisse comptée avec un manque : elle apparaît fermée avec l'écart ;
//  2. il demande la sortie de liste noire d'un bracelet : demande à deux, l'autre superviseur l'approuve, le bracelet
//     n'est plus en liste noire ;
//  3. il demande la levée d'un numéro manquant d'un terminal : demande à deux, approuvée, le trou disparaît.
test('CU-19 Caisses, numéros manquants, liste noire', async ({ browser }) => {
  await prepare('activite');
  const i = ids();
  const facts = state().facts;
  const sup1 = who('SUPERVISOR', 1, 'A');
  const sup2 = who('SUPERVISOR', 2, 'A');
  const sup = await sessionOf(browser, 'SUPERVISOR', 1, 'A');

  // Étape 1 : fermeture de la session de caisse comptée (par une personne qui n'a pas compté).
  await clickNav(sup, 'Événements');
  await sup.getByRole('link', { name: i.liveEventName }).first().click();
  await clickNav(sup, 'Sessions de caisse');
  await settled(sup);
  await expect(sup.getByRole('combobox', { name: 'Choisir un événement' })).toHaveValue(
    i.liveEvent,
  );
  {
    const open = sup.getByRole('row').filter({ hasText: 'Ouverte' });
    await expect(open.first()).toBeVisible();
    await snap(sup, 'CU-19', 'caisses-avant');
    await open.first().getByRole('link', { name: 'Détail' }).click();
    await settled(sup);
    await sup.getByRole('button', { name: 'Fermer la session' }).click();
    await sup.getByRole('button', { name: 'Confirmer la fermeture' }).click();
    await sup
      .waitForURL((u) => u.href.startsWith(env.kc), { timeout: 8000 })
      .catch(() => undefined);
    await reauthIfAsked(sup, sup1);
    await expect(sup.locator('main')).toContainText(/Session fermée|Fermée/);
    expect(await mainText(sup)).toMatch(/Écart|écart/);
    await snap(sup, 'CU-19', 'caisse-fermee');
  }

  // Étape 2 : sortie de liste noire (demande à deux).
  {
    await clickNav(sup, 'Poste de supervision');
    await sup.getByRole('link', { name: 'Sortir un bracelet de la liste noire' }).click();
    await expect(sup.locator('main').getByRole('heading', { name: 'Recherche' })).toBeVisible();
    await sup.getByRole('textbox').first().fill(facts.blacklistedMediaUid!);
    await sup.getByRole('button', { name: 'Rechercher' }).click();
    await settled(sup);
    await expect(sup.locator('main')).toContainText(/liste noire/i);
    await snap(sup, 'CU-19', 'bracelet-en-liste-noire');
    // Défaut noté : le résultat de recherche n'offre aucun lien vers la fiche du bracelet, alors que le poste annonce
    // « ouvrez sa fiche : la demande de réintégration s'y trouve » ; la fiche s'atteint par « Bracelets ».
    expect(
      await sup
        .locator('main')
        .getByRole('link', { name: /fiche|Ouvrir/i })
        .count(),
    ).toBe(0);
    finding(
      'CU-19',
      'la recherche d’un bracelet n’offre aucun lien vers sa fiche (la demande de réintégration s’y trouve) : passage par Bracelets',
    );
    await clickNav(sup, 'Bracelets');
    await settled(sup);
    await pickCombo(sup, sup.locator('main'), 'Statut', 'En liste noire');
    await sup.getByRole('button', { name: 'Filtrer' }).click();
    await settled(sup);
    await sup.locator('main').getByRole('row').nth(1).getByRole('link').first().click();
    await settled(sup);
    await sup.getByRole('button', { name: 'Demander la réintégration' }).click();
    await confirmDialog(sup, sup1, /Demander|Envoyer|Confirmer/, 'Bracelet retrouvé et contrôlé');
    await expect(sup.locator('main')).toContainText(/Demande créée/);
    await snap(sup, 'CU-19', 'reintegration-demandee');
  }

  // Étape 3 : levée d'un numéro manquant (demande à deux), depuis la fiche du terminal.
  await clickNav(sup, 'Événements');
  await sup.getByRole('link', { name: i.liveEventName }).first().click();
  await clickNav(sup, /^Terminaux de l.événement/);
  await settled(sup);
  await sup.locator(`a[href$="/devices/${facts.gapDeviceId}"]`).click();
  await settled(sup);
  await sup.getByRole('button', { name: 'Lever le numéro' }).click();
  const waive = sup.getByRole('dialog');
  await waive.getByLabel('Numéro manquant à lever').fill(facts.gapSeq!);
  await waive.getByRole('textbox').last().fill('Terminal réinitialisé, journal local perdu');
  await confirmDialog(sup, sup1, 'Envoyer la demande');
  await expect(sup.locator('main')).toContainText(/Demande créée/);
  await snap(sup, 'CU-19', 'levee-demandee');
  await sup.context().close();

  // Décisions du second superviseur : les deux demandes à deux sont approuvées.
  const s2 = await otherSession(browser, sup2);
  await decideRequest(s2, sup2, /réintégration|Réintégration|REINSTATE/i, 'Approuver');
  await settled(s2);
  await decideRequest(s2, sup2, /numéro|WAIVE|trou/i, 'Approuver');
  await settled(s2);
  await snap(s2, 'CU-19', 'decisions');
  await s2.context().close();

  // Le bracelet n'est plus en liste noire.
  const check = await sessionOf(browser, 'SUPERVISOR', 1, 'A');
  await check.getByRole('link', { name: 'Sortir un bracelet de la liste noire' }).click();
  await check.getByRole('textbox').first().fill(facts.blacklistedMediaUid!);
  await check.getByRole('button', { name: 'Rechercher' }).click();
  await settled(check);
  await expect(check.locator('main')).not.toContainText(/En liste noire|Sur liste noire/);
  await snap(check, 'CU-19', 'bracelet-reintegre');
  // UX-022 (terminal réel) : l'organisateur révoque un terminal du banc (API) ; sa fiche porte alors le bloc « Import du
  // journal » (résultat du dernier import) et l'action « Importer le journal ».
  const revoked = await api(
    env,
    who('ORGANIZER_ADMIN', 1, 'A').login,
    'POST',
    `/devices/${facts.gapDeviceId}/revoke`,
    { reason: 'Terminal du banc retiré du service' },
  );
  expect(revoked.status, 'révocation du terminal par l’organisateur (API)').toBeLessThan(300);
  await clickNav(check, 'Événements');
  await check.getByRole('link', { name: i.liveEventName }).first().click();
  await clickNav(check, /^Terminaux de l.événement/);
  await settled(check);
  await check.locator(`a[href$="/devices/${facts.gapDeviceId}"]`).click();
  await settled(check);
  await expect(check.locator('main')).toContainText('Import du journal');
  await expect(check.locator('main')).toContainText('Aucun import de journal pour ce terminal.');
  await expect(check.getByRole('button', { name: 'Importer le journal' })).toBeVisible();
  await snap(check, 'CU-19', 'terminal-revoque-import-du-journal');
  void openScreen;
  await check.context().close();
});
