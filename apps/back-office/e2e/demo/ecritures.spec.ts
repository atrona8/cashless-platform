import { expect, test, type Browser, type Page } from '@playwright/test';
import { DEMO, login, passwordFor, rawKeys, shot, watchTokens, type Staff } from './support';
import {
  backdateSession,
  confirmWrite,
  countRelayWrites,
  lastSegment,
  relayPost,
  sessionRows,
  watchConsole,
  writeTimingsFile,
} from './ecritures-support';
import { join } from 'node:path';

/**
 * Parcours de démonstration des écritures (second lot) : Keycloak et API partagée RÉELS, aucune écriture
 * directe en base (sauf le recul d'auth_time de la base LOCALE des sessions, étape 8), aucune donnée créée hors
 * de l'interface. Lancer une fois, quand tout est fusionné (voir docs/passation-bo14b/note-equipes.md).
 * Les mots de passe viennent de `BO_E2E_PASSWORD_<IDENTIFIANT>`. Aucune étape n'est évitée.
 */
test.describe.configure({ mode: 'serial' });
test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

const REASON = 'Démonstration automatique du second lot';
const JWT = /eyJ[A-Za-z0-9_-]{5,}/;

/** Contexte neuf et connecté, avec la surveillance des jetons (NFR-001) et de la console. */
async function session(browser: Browser, staff: Staff) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const tokens = watchTokens(page);
  const consoleWatch = watchConsole(page);
  await login(page, staff, 'fr');
  return { context, page, tokens, consoleWatch };
}

async function expectClean(s: Awaited<ReturnType<typeof session>>, where: string) {
  const { offenders } = await s.tokens.settle();
  expect(offenders, `${where} : jeton lisible`).toEqual([]);
  const cookies = await s.context.cookies();
  for (const c of cookies.filter((k) => !/^(KEYCLOAK_|KC_|AUTH_SESSION_ID)/.test(k.name))) {
    expect(c.value, `cookie ${c.name}`).not.toMatch(JWT);
  }
  const storage = await s.page.evaluate(
    () => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }),
  );
  expect(storage).not.toMatch(JWT);
  expect(await rawKeys(s.page), 'clés de traduction brutes').toEqual([]);
  expect(
    s.consoleWatch.problems.filter((p) => /Content Security Policy|CSP/i.test(p)),
    `${where} : erreur CSP en console`,
  ).toEqual([]);
}

/** Première ligne d'un tableau portant ce texte : lien vers la fiche. */
function firstLinkIn(page: Page, rowText: string | RegExp) {
  return page.locator('tbody tr').filter({ hasText: rowText }).first().getByRole('link').first();
}

let reinstatementPath = '';

test('1. Bracelet (US2) : perdu puis récupéré ; liste noire puis demande de réintégration', async ({
  browser,
}) => {
  const s = await session(browser, 'superviseur.demo');
  const { page } = s;
  await page.goto('/fr/media');
  await firstLinkIn(page, 'Actif').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const mediaUrl = page.url();

  await page.getByRole('button', { name: 'Déclarer perdu' }).click();
  await confirmWrite(page, {
    family: 'bracelet',
    action: 'perdu',
    confirm: 'Confirmer',
    reason: REASON,
  });
  await expect(page.getByText('Suspendu').first()).toBeVisible();
  await shot(page, 'bracelet-perdu');

  await page.getByRole('button', { name: 'Marquer récupéré' }).click();
  await confirmWrite(page, {
    family: 'bracelet',
    action: 'récupéré',
    confirm: 'Confirmer',
    reason: REASON,
  });
  await expect(page.getByRole('button', { name: 'Mettre en liste noire' })).toBeVisible();

  await page.getByRole('button', { name: 'Mettre en liste noire' }).click();
  await confirmWrite(page, {
    family: 'bracelet',
    action: 'liste noire',
    confirm: 'Confirmer',
    reason: REASON,
  });
  await expect(page.getByText('En liste noire').first()).toBeVisible();

  await page.getByRole('button', { name: 'Demander la réintégration' }).click();
  await confirmWrite(page, {
    family: 'bracelet',
    action: 'réintégration',
    confirm: 'Confirmer',
    reason: REASON,
  });
  const link = page.getByRole('link', { name: 'Ouvrir la demande' });
  await expect(link).toBeVisible();
  reinstatementPath = new URL((await link.getAttribute('href'))!, mediaUrl).pathname;
  await shot(page, 'bracelet-reintegration');

  // NFR-002 : le conseiller sans droit (prestataire) ne voit aucun bouton ; le relais fait refuser l'API.
  const op = await session(browser, 'presta.demo');
  await op.page.goto(mediaUrl);
  await expect(op.page.getByRole('button', { name: 'Mettre en liste noire' })).toHaveCount(0);
  const idMatch = /\/media\/([0-9a-f-]{36})/.exec(mediaUrl);
  const operatorId = DEMO.operatorA;
  const refused = await relayPost(op.page, 'blacklistMedia', {
    operator_id: operatorId,
    media_id: idMatch![1]!,
  });
  expect(refused.status).toBe(403);
  await expectClean(op, 'bracelet (sans droit)');
  await expectClean(s, 'bracelet');
  await op.context.close();
  await s.context.close();
});

test('2. Décision (US1, SC-001/002) : A crée, B approuve en moins d’une minute ; A sans bouton', async ({
  browser,
}) => {
  expect(reinstatementPath, 'étape 1 requise').not.toBe('');
  const a = await session(browser, 'superviseur.demo');
  await a.page.goto(reinstatementPath);
  await expect(a.page.getByText('créée par vous').first()).toBeVisible();
  await expect(a.page.getByRole('button', { name: 'Approuver' })).toHaveCount(0);
  await expect(a.page.getByRole('button', { name: 'Refuser' })).toHaveCount(0);
  // Même un appel direct de l'auteur est refusé (l'API juge).
  const id = reinstatementPath.split('/').pop()!;
  const own = await relayPost(a.page, 'approveApprovalRequest', { approval_request_id: id });
  expect(own.status).toBeGreaterThanOrEqual(400);

  const b = await session(browser, 'orga.demo');
  const start = Date.now();
  await b.page.goto(reinstatementPath);
  await b.page.getByRole('button', { name: 'Approuver' }).first().click();
  await confirmWrite(b.page, {
    family: 'décision',
    action: 'approuver',
    confirm: 'Approuver',
    reason: REASON,
  });
  await expect(b.page.getByText(/Exécutée|Approuvée/).first()).toBeVisible();
  expect(Date.now() - start, 'SC-001 : décision en moins d’une minute').toBeLessThan(60_000);
  await shot(b.page, 'decision');
  await expectClean(a, 'décision (A)');
  await expectClean(b, 'décision (B)');
  await a.context.close();
  await b.context.close();
});

test('3. Terminal (US2) : suspendre, réactiver, révoquer avec avertissement et motif', async ({
  browser,
}) => {
  const s = await session(browser, 'presta.demo');
  const { page } = s;
  await page.goto('/fr/devices');
  await firstLinkIn(page, 'Actif').click();
  const deviceUrl = page.url();

  await page.getByRole('button', { name: 'Suspendre', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Suspendre' }).waitFor();
  await confirmWrite(page, {
    family: 'terminal',
    action: 'suspendre',
    confirm: 'Suspendre',
    reason: REASON,
  });
  await expect(page.getByText('Suspendu').first()).toBeVisible();

  await page.getByRole('button', { name: 'Réactiver', exact: true }).click();
  await confirmWrite(page, {
    family: 'terminal',
    action: 'réactiver',
    confirm: 'Réactiver',
    reason: REASON,
  });
  await expect(page.getByText('Actif').first()).toBeVisible();

  await page.getByRole('button', { name: 'Révoquer', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Cette action est définitive.')).toBeVisible();
  await dialog.getByRole('textbox').first().fill('court');
  await dialog.getByRole('button', { name: 'Révoquer définitivement' }).click();
  await expect(dialog.getByText('Le motif doit comporter au moins 10 caractères.')).toBeVisible();
  await confirmWrite(page, {
    family: 'terminal',
    action: 'révoquer',
    confirm: 'Révoquer définitivement',
    reason: REASON,
  });
  await expect(page.getByText('révocation définitive').first()).toBeVisible();
  await shot(page, 'terminal-revoque');

  // NFR-002 : le superviseur ne voit aucun bouton et l'API refuse le relais.
  const sup = await session(browser, 'superviseur.demo');
  await sup.page.goto(deviceUrl);
  await expect(sup.page.getByRole('button', { name: 'Suspendre', exact: true })).toHaveCount(0);
  const deviceId = new URL(deviceUrl).pathname.split('/').pop()!;
  const refused = await relayPost(sup.page, 'suspendDevice', { device_id: deviceId });
  expect(refused.status).toBe(403);
  await expectClean(sup, 'terminal (sans droit)');
  await expectClean(s, 'terminal');
  await sup.context.close();
  await s.context.close();
});

test('4. Identification (US3) : identifier depuis le portefeuille, demander la révocation', async ({
  browser,
}) => {
  const s = await session(browser, 'orga.demo');
  const { page } = s;
  await page.goto('/fr/search');
  await page.getByRole('tab', { name: 'Portefeuille' }).click();
  // Portefeuille de démonstration d'Awa Diop (tools/export/files/DONNEES-DEMO.md).
  await page.getByLabel('Identifiant du portefeuille').fill('44f1a187-a49c-4152-8f5d-8f4991cdb6c8');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Identifier' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Type de pièce').selectOption('NATIONAL_ID');
  await form.getByLabel('Pays de délivrance (2 lettres)').fill('SN');
  await form.getByLabel('4 derniers caractères du numéro seulement').fill('4321');
  await form.getByLabel("Date d'expiration (AAAA-MM-JJ)").fill('2030-12-31');
  const start = Date.now();
  await form.getByRole('button', { name: "Enregistrer l'identification" }).click();
  await expect(page.getByText('Identification enregistrée')).toBeVisible({ timeout: 20_000 });
  const ms = Date.now() - start;
  expect(ms).toBeLessThan(10_000);
  await page.getByRole('button', { name: 'Fermer' }).click();

  await page.getByRole('button', { name: "Révoquer l'identification" }).first().click();
  await confirmWrite(page, {
    family: 'identification',
    action: 'révoquer (demande à deux)',
    confirm: 'Demander la révocation',
    reason: REASON,
  });
  await expect(page.getByText('Demande créée').first()).toBeVisible();
  await shot(page, 'identification');

  // NFR-002 : le superviseur ne voit pas « Identifier » ; l'API refuse le relais.
  const sup = await session(browser, 'superviseur.demo');
  await sup.page.goto('/fr/search');
  await sup.page.getByRole('tab', { name: 'Portefeuille' }).click();
  await sup.page
    .getByLabel('Identifiant du portefeuille')
    .fill('44f1a187-a49c-4152-8f5d-8f4991cdb6c8');
  await sup.page.keyboard.press('Enter');
  await expect(sup.page.getByRole('button', { name: 'Identifier' })).toHaveCount(0);
  const refused = await relayPost(sup.page, 'createKycVerification', {
    wallet_id: '44f1a187-a49c-4152-8f5d-8f4991cdb6c8',
  });
  expect(refused.status).toBe(403);
  await expectClean(sup, 'identification (sans droit)');
  await expectClean(s, 'identification');
  await sup.context.close();
  await s.context.close();
});

test('5. Configuration et PSP (US4) : aperçu, publication, borne refusée ; brouillon PSP et activation', async ({
  browser,
}) => {
  const s = await session(browser, 'presta.demo');
  const { page } = s;
  await page.goto('/fr/config');
  await page.getByRole('link', { name: 'Prestataire' }).click();
  await expect(page.getByText(/Version en vigueur|Aucune version publiée/)).toBeVisible();

  // Borne : une valeur absurde sur le premier réglage numérique est refusée en face de sa clé.
  const numeric = page
    .locator('tbody tr')
    .filter({ has: page.getByLabel('Type').filter({ hasText: 'Nombre' }) })
    .first();
  await numeric.getByLabel('Valeur').fill('999999999999');
  await expect(page.getByText('Différences avec la version en vigueur')).toBeVisible();
  await page.getByRole('button', { name: 'Publier' }).click();
  await confirmWrite(page, {
    family: 'configuration',
    action: 'hors bornes',
    confirm: 'Confirmer',
  }).catch(() => undefined);
  await expect(page.getByText(/Refusé \(/).first()).toBeVisible();
  await shot(page, 'config-hors-bornes');

  // Brouillon PSP puis demande d'activation (demande à deux).
  await page.goto('/fr/psp');
  await page.getByRole('link').filter({ hasNotText: 'Retour' }).nth(0).waitFor();
  await page.locator('tbody tr').first().getByRole('link').first().click();
  await page.getByRole('button', { name: 'Créer un brouillon' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Moyen de paiement').selectOption('WAVE');
  await dialog.getByLabel('Fournisseur').selectOption('WAVE');
  await dialog.getByLabel('Titulaire des fonds (identifiant de partie)').fill(DEMO.operatorA);
  await dialog.getByLabel('Référence du secret').fill(`psp/${DEMO.operatorA}/e2e-demo`);
  await confirmWrite(page, { family: 'psp', action: 'brouillon', confirm: 'Créer le brouillon' });
  await page.getByRole('link', { name: 'Ouvrir la configuration' }).click();
  await page.getByRole('button', { name: "Demander l'activation" }).click();
  await page.getByRole('dialog').getByRole('textbox').first().fill('KYB-2026-E2E');
  await confirmWrite(page, {
    family: 'psp',
    action: 'activation (demande à deux)',
    confirm: "Envoyer la demande d'activation",
  });
  await expect(page.getByText('Demande créée').first()).toBeVisible();
  await shot(page, 'psp');

  // NFR-002 : le superviseur n'a pas l'entrée de menu PSP ; le relais fait refuser la création.
  const sup = await session(browser, 'superviseur.demo');
  await expect(sup.page.getByRole('link', { name: 'Paiements en ligne' })).toHaveCount(0);
  const refused = await relayPost(sup.page, 'createPspConfiguration', {
    organizer_id: DEMO.operatorA,
  });
  expect(refused.status).toBe(403);
  await expectClean(sup, 'configuration et PSP (sans droit)');
  await expectClean(s, 'configuration et PSP');
  await sup.context.close();
  await s.context.close();
});

test('6. Relevé (US5) : importer un CSV, rattacher une ligne à une transaction', async ({
  browser,
}) => {
  const s = await session(browser, 'orga.demo');
  const { page } = s;
  // Une transaction de l'événement (identifiant lu sur l'écran des ventes, jamais en base).
  await page.goto(`/fr/sales?eventId=${DEMO.eventA}`);
  const transactionId = await lastSegment(page.locator('tbody tr a').first());

  await page.goto(`/fr/finance/${DEMO.eventA}?tab=reconciliation`);
  await page.getByRole('button', { name: 'Importer un relevé' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel("Compte d'argent").selectOption({ index: 1 });
  await dialog.getByLabel('Source du relevé').fill('e2e-demo');
  await dialog.getByLabel('Date du relevé').fill('2026-12-01');
  await dialog.getByLabel(/Solde de clôture/).fill('15500');
  await dialog.getByLabel('Fichier CSV').setInputFiles(join(__dirname, 'files', 'releve-demo.csv'));
  const start = Date.now();
  await dialog.getByRole('button', { name: 'Importer' }).click();
  await expect(page.getByText(/Relevé importé : \d+ ligne/)).toBeVisible({ timeout: 20_000 });
  expect(Date.now() - start).toBeLessThan(10_000);

  await page.getByRole('button', { name: 'Rattacher' }).first().click();
  const match = page.getByRole('dialog');
  await match.getByLabel('Identifiant de la transaction').fill(transactionId);
  await match.getByRole('checkbox').check();
  await confirmWrite(page, {
    family: 'relevé',
    action: 'rattacher',
    confirm: 'Rattacher définitivement',
  });
  await expect(page.getByText(/est rapprochée \(cible/)).toBeVisible();
  await shot(page, 'releve');

  // NFR-002 : le superviseur ne voit aucun bouton d'écriture ; le relais fait refuser l'import.
  const sup = await session(browser, 'superviseur.demo');
  await sup.page.goto(`/fr/finance/${DEMO.eventA}?tab=reconciliation`);
  await expect(sup.page.getByRole('button', { name: 'Importer un relevé' })).toHaveCount(0);
  const refused = await relayPost(sup.page, 'importAccountStatement', { account_id: DEMO.eventA });
  expect(refused.status).toBeGreaterThanOrEqual(400);
  await expectClean(sup, 'relevé (sans droit)');
  await expectClean(s, 'relevé');
  await sup.context.close();
  await s.context.close();
});

test('7. Réauthentification (US6, SC-004) : après 5 min, la reprise garde les données et la clé', async ({
  browser,
}) => {
  const s = await session(browser, 'presta.demo');
  const { page } = s;
  await page.goto('/fr/devices');
  await firstLinkIn(page, 'Actif').click();
  const deviceId = new URL(page.url()).pathname.split('/').pop()!;

  const keys: string[] = [];
  const statuses: number[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith(`/api/bff/suspendDevice?device_id=${deviceId}`)) {
      keys.push(r.headers()['idempotency-key'] ?? '');
    }
  });
  page.on('response', (r) => {
    if (r.request().method() === 'POST' && r.url().includes('/api/bff/suspendDevice')) {
      statuses.push(r.status());
    }
  });
  const writes = countRelayWrites(page, 'suspendDevice');

  // Recul de 6 min dans la base LOCALE des sessions (jamais un réglage du serveur).
  await backdateSession(page, 'auth_time', 6);
  await page.getByRole('button', { name: 'Suspendre', exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox').first().fill(REASON);
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('dialog').getByRole('button', { name: 'Suspendre' }).click();
  const popup = await popupPromise;
  // Fenêtre de réauthentification : Keycloak redemande le mot de passe (prompt=login).
  await popup.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
  expect(popup.url()).toContain('prompt=login');
  await popup.locator('#username').fill('presta.demo');
  await popup.locator('#password').fill(passwordFor('presta.demo'));
  await popup.locator('#kc-login').click();
  await popup.waitForEvent('close', { timeout: 30_000 });
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 20_000 });
  await expect(page.getByText('Suspendu').first()).toBeVisible();

  expect(statuses, 'un refus 401 puis un seul succès').toEqual([401, 200]);
  expect(keys[0]).toBeTruthy();
  expect(new Set(keys).size, 'même clé d’idempotence avant et après').toBe(1);
  expect(writes()).toBe(2);
  await expectClean(s, 'réauthentification');

  // Un `sub` différent ferme la session.
  const other = await session(browser, 'presta.demo');
  await other.page.goto('/fr/devices');
  await firstLinkIn(other.page, 'Actif').click();
  await backdateSession(other.page, 'auth_time', 6);
  await other.page.getByRole('button', { name: 'Suspendre', exact: true }).click();
  await other.page.getByRole('dialog').getByRole('textbox').first().fill(REASON);
  const p2 = other.page.waitForEvent('popup');
  await other.page.getByRole('dialog').getByRole('button', { name: 'Suspendre' }).click();
  const popup2 = await p2;
  await popup2.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
  await popup2.locator('#username').fill('orga.demo');
  await popup2.locator('#password').fill(passwordFor('orga.demo'));
  await popup2.locator('#kc-login').click();
  await expect(popup2.getByText(/session fermée|Session closed/i)).toBeVisible({ timeout: 30_000 });
  expect(await sessionRows(other.page), 'session fermée en base').toBe(0);
  await other.context.close();

  // Plus de 12 h : session fermée, même technique (created_at).
  const old = await session(browser, 'presta.demo');
  await backdateSession(old.page, 'created_at', 12 * 60 + 1);
  await old.page.goto('/fr/devices');
  await old.page.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
  expect(await sessionRows(old.page), 'session de plus de 12 h supprimée').toBe(0);
  await old.context.close();
  await s.context.close();
});

test.afterAll(() => {
  const { count, p95 } = writeTimingsFile();
  // NFR-005 : 95 % des écritures sous 2 s. Relevé dans la note ; l'assertion échoue si dépassé.
  if (count > 0 && p95 !== undefined)
    expect(p95, `NFR-005 (${count} écritures)`).toBeLessThan(2000);
});
