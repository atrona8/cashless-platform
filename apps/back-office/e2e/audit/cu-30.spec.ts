import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { confirmDialog, decideRequest, otherSession, prepare, who } from './support';
import { ids, openScreen, sessionOf, settled, snap } from './support-wp15';

// CU-30 — Clés des bracelets (à deux) : le premier administrateur demande, le second valide.
test('CU-30 Clés des bracelets (à deux)', async ({ browser }) => {
  await prepare('staff');
  await prepare('live');
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const ope2 = who('OPERATOR_ADMIN', 2, 'A');
  const p1 = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(p1, 'Clés des bracelets', 'Clés des bracelets');
  await settled(p1);
  await expect(p1.locator('main')).toContainText(/Aucune valeur de clé n'est affichée/);
  await p1.getByRole('button', { name: 'Demander une clé' }).click();
  const dialog = p1.getByRole('dialog');
  await expect(dialog.getByRole('combobox', { name: 'Portée' })).toBeVisible();
  // Clé DÉDIÉE à l'événement en cours : celle qu'exige un lot de bracelets réservé à un événement (CU-31).
  await dialog.getByRole('combobox', { name: 'Portée' }).click();
  await p1.getByRole('option', { name: 'Dédiée à un événement' }).click();
  await dialog.getByRole('combobox', { name: "Identifiant de l'événement dédié" }).click();
  await p1
    .getByRole('option', { name: new RegExp(ids().liveEventName) })
    .first()
    .click();
  await confirmDialog(p1, ope1, 'Envoyer la demande');
  await expect(p1.locator('main')).toContainText(/seconde personne|en attente/i);
  await snap(p1, 'CU-30', 'demande');
  await p1.context().close();
  const p2 = await otherSession(browser, ope2);
  await decideRequest(p2, ope2, /clé/i, 'Approuver');
  await snap(p2, 'CU-30', 'validee');
  await p2.context().close();
  // La clé n'est créée que par la commande d'administration des clés, lancée par l'exploitant (aucun service
  // permanent ne crée une clé) : `main.key-admin --once`, sous son rôle de base, avec le service de clés de test du banc.
  // Attente bornée : le travail est inscrit un instant après l'approbation (6 essais d'une seconde au plus).
  let done = 0;
  for (let essai = 0; essai < 6 && done === 0; essai += 1) {
    const sortie = execFileSync(
      process.execPath,
      ['--require', 'tsx/cjs', 'dist/main.key-admin.js', '--once'],
      {
        cwd: resolve(process.cwd(), '../api'),
        env: process.env,
        encoding: 'utf8',
        timeout: 120_000,
      },
    );
    done = Number(/(\d+) unité\(s\) traitée/.exec(sortie)?.[1] ?? 0);
    if (done === 0) await new Promise((r) => setTimeout(r, 1000));
  }
  expect(done, 'la commande d’administration des clés a créé la clé').toBeGreaterThan(0);
  const check = await sessionOf(browser, 'OPERATOR_ADMIN', 1, 'A');
  await openScreen(check, 'Clés des bracelets', 'Clés des bracelets');
  await settled(check);
  await expect(check.getByRole('row', { name: /Dédiée à un événement/ }).first()).toBeVisible();
  await snap(check, 'CU-30', 'cle-creee');
  await check.context().close();
});
