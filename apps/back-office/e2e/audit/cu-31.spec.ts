import { expect, test } from '@playwright/test';
import { confirmDialog, env, prepare, who } from './support';
import { api } from './seed';
import { ids, openScreen, sessionOf, settled, snap } from './support-wp15';

// CU-31 — Bracelets : lots, codes, inventaire (WP19, de bout en bout). La clé dédiée à l'événement en cours a été
// demandée à deux (CU-30) puis créée par la commande d'administration des clés. L'organisateur crée un lot réservé à
// cet événement avec cette clé, commande les codes de rattachement (fichier téléchargé une seule fois, jamais lu ni
// gardé : A11), fait passer le lot à l'état suivant et lit l'inventaire.
test('CU-31 Bracelets : lots, codes, inventaire', async ({ browser }) => {
  await prepare('activite');
  const i = ids();
  const org1 = who('ORGANIZER_ADMIN', 1, 'A');
  const ope1 = who('OPERATOR_ADMIN', 1, 'A');
  const keys = await api<{
    data: Array<{ key_index: number; scope: string; dedicated_event_id: string | null }>;
  }>(env, ope1.login, 'GET', `/operators/${i.operatorA}/tag-keys`);
  const dedicated = keys.body.data.find(
    (k) => k.scope === 'DEDICATED' && k.dedicated_event_id === i.liveEvent,
  );
  expect(dedicated, 'clé dédiée à l’événement en cours (CU-30)').toBeTruthy();

  const org = await sessionOf(browser, 'ORGANIZER_ADMIN', 1, 'A');
  await openScreen(org, 'Bracelets : lots et inventaire', 'Lots de bracelets');
  await settled(org);
  await org.getByRole('button', { name: 'Créer un lot' }).click();
  const dialog = org.getByRole('dialog');
  await expect(dialog).toContainText('Créer un lot de bracelets');
  await dialog.getByLabel('Quantité').fill('20');
  await dialog.getByLabel('Indice de clé').fill(String(dedicated!.key_index));
  await dialog.getByRole('combobox', { name: 'Mode de clé' }).click();
  await org.getByRole('option', { name: 'Clé dédiée' }).click();
  await dialog.getByRole('combobox', { name: /Événement réservé/ }).click();
  await org
    .getByRole('option', { name: new RegExp(i.liveEventName) })
    .first()
    .click();
  await snap(org, 'CU-31', 'creer-un-lot');
  await confirmDialog(org, org1, 'Créer le lot');
  await expect(org.locator('main')).toContainText(/Lot créé|Commandé/);
  await settled(org);
  // Le lot créé s'ouvre depuis la liste (état « Commandé »).
  await org
    .getByRole('row')
    .filter({ hasText: 'Commandé' })
    .last()
    .getByRole('link')
    .first()
    .click();
  await settled(org);
  await snap(org, 'CU-31', 'lot');
  // Codes de rattachement : une seule commande, fichier téléchargé une fois (jamais lu).
  await org.getByRole('button', { name: 'Commander les codes de rattachement' }).click();
  const download = org.waitForEvent('download');
  await confirmDialog(org, org1, 'Commander et télécharger');
  await (await download).cancel().catch(() => undefined);
  await expect(org.locator('main')).toContainText(/Fichier téléchargé|Codes déjà commandés/);
  // Fichier de correspondance de l'imprimeur : une ligne inconnue est refusée avec son motif, sans annuler le reste.
  await org.getByRole('button', { name: 'Importer les associations (CSV)' }).click();
  await org
    .getByRole('dialog')
    .locator('input[type=file]')
    .setInputFiles({
      name: 'correspondance.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('CODE-INCONNU;04AABBCCDDEEFF\n'),
    });
  await confirmDialog(org, org1, 'Envoyer');
  await expect(org.locator('main')).toContainText(/refusée|refusé/);
  // Passage à l'état suivant, puis inventaire.
  await org.getByRole('button', { name: 'Marquer personnalisé' }).click();
  await confirmDialog(org, org1, /Confirmer|Marquer|Passer|Enregistrer/);
  await settled(org);
  await expect(org.locator('main')).toContainText('Personnalisé');
  await expect(org.locator('main')).toContainText('Inventaire');
  await expect(org.locator('main')).toContainText('Commandés');
  await snap(org, 'CU-31', 'inventaire');
  await org.context().close();
});
