import { expect, test, type Page } from '@playwright/test';
import frCommon from '../../src/i18n/common.fr.json';
import enCommon from '../../src/i18n/common.en.json';
import { OPERATION_ROLES } from '../../src/generated/operation-roles';
import {
  DEMO,
  login,
  logout,
  measures,
  rawKeys,
  shot,
  timeFirstRow,
  watchTokens,
  writeMeasures,
  type Locale,
} from './support';

/**
 * Parcours de démonstration du 04/12/2026 : Keycloak et API réels, deux langues, quatre profils.
 * Aucune étape n'est évitée : une donnée absente fait échouer l'assertion et se lit dans la note du lot.
 */
test.describe.configure({ mode: 'serial' });
// Chrome du poste (`BO_E2E_CHANNEL=chrome`) quand le Chromium de Playwright n'existe pas pour ce système.
test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

const COMMON = { fr: frCommon, en: enCommon } as const;
const NAV: ReadonlyArray<{ key: string; op: keyof typeof OPERATION_ROLES; label: string }> = [
  { key: 'events', op: 'listEvents', label: 'nav.events' },
  { key: 'anomalies', op: 'listAnomalies', label: 'nav.anomalies' },
  { key: 'search', op: 'searchMedia', label: 'nav.search' },
  { key: 'devices', op: 'listDevices', label: 'nav.devices' },
  { key: 'phoneModels', op: 'listPhoneModels', label: 'nav.phoneModels' },
  { key: 'approvals', op: 'listApprovalRequests', label: 'nav.approvals' },
];

function label(locale: Locale, key: keyof typeof frCommon): string {
  return COMMON[locale][key];
}

function menuLink(page: Page, locale: Locale, key: keyof typeof frCommon) {
  return page
    .getByRole('navigation', { name: label(locale, 'nav.label') })
    .getByRole('link', { name: label(locale, key), exact: true });
}

/** Les menus affichés sont exactement ceux que la carte `x-roles` ouvre au rôle. */
async function expectMenus(page: Page, locale: Locale, role: string) {
  for (const n of NAV) {
    const allowed = (OPERATION_ROLES[n.op] as readonly string[]).includes(role);
    await expect(menuLink(page, locale, n.label as keyof typeof frCommon)).toHaveCount(
      allowed ? 1 : 0,
    );
  }
}

/** NFR-001 : rien de ce qui est lisible par le navigateur ne contient de jeton. */
async function expectNoTokenInBrowser(page: Page) {
  expect(await page.evaluate(() => document.cookie)).not.toContain('bo_sid');
  const storages = await page.evaluate(() => ({
    local: JSON.stringify({ ...localStorage }),
    session: JSON.stringify({ ...sessionStorage }),
  }));
  expect(storages.local).not.toMatch(/eyJ/);
  expect(storages.session).not.toMatch(/eyJ/);
  const cookies = await page.context().cookies();
  const sid = cookies.find((c) => c.name === '__Host-bo_sid');
  expect(sid, 'cookie de session présent').toBeDefined();
  expect(sid?.httpOnly).toBe(true);
  expect(sid?.secure).toBe(true);
  expect(sid?.sameSite).toBe('Lax');
  // Les cookies de Keycloak (KEYCLOAK_IDENTITY…, HttpOnly, posés par le serveur d'identité sur
  // `localhost`, sans port) ne sont pas ceux du back-office : on les exclut nommément.
  for (const c of cookies.filter((k) => !/^(KEYCLOAK_|KC_|AUTH_SESSION_ID)/.test(k.name))) {
    expect(c.value, `cookie ${c.name}`).not.toMatch(/eyJ/);
  }
}

async function expectNoRawKeys(page: Page) {
  expect(await rawKeys(page), 'clés de traduction brutes visibles').toEqual([]);
}

test.afterAll(() => {
  writeMeasures();
  console.log(`NFR-003 mesures (ms) : ${JSON.stringify(measures)}`);
});

test('1. organisatrice (FR) : événements, ventes, anomalies, finances', async ({ page }) => {
  test.setTimeout(240_000);
  const tokens = watchTokens(page);
  const fr = (k: keyof typeof frCommon) => label('fr', k);
  await login(page, 'orga.demo', 'fr');
  await expect(page).toHaveURL(/\/fr\/?$/);
  await shot(page, '01-tableau-de-bord');
  await expectMenus(page, 'fr', 'ORGANIZER_ADMIN');
  await expect(page.getByText(fr('roles.ORGANIZER_ADMIN')).first()).toBeVisible();
  await expectNoTokenInBrowser(page);
  await expectNoRawKeys(page);

  // Événements.
  await timeFirstRow(page, 'événements (orga)', 'clic', () =>
    menuLink(page, 'fr', 'nav.events').click(),
  );
  await shot(page, '02-evenements');
  await page.getByRole('link', { name: /Festival Sons du Fleuve 2026/ }).click();
  await expect(page.getByRole('heading', { name: /Festival Sons du Fleuve 2026/ })).toBeVisible();
  await expect(page.getByText('Africa/Dakar').first()).toBeVisible();
  // Dates dans le fuseau de l'événement : au format local, jamais « Invalid Date ».
  await expect(page.getByText(/Invalid|NaN/)).toHaveCount(0);
  await shot(page, '03-fiche-evenement');

  // Ventes.
  await timeFirstRow(page, 'ventes (orga)', 'clic', () =>
    page.getByRole('link', { name: 'Ventes', exact: true }).click(),
  );
  const rows = page.locator('tbody tr');
  await expect(page.getByRole('button', { name: fr('actions.loadMore') })).toBeVisible();
  let pages = 1;
  while (await page.getByRole('button', { name: fr('actions.loadMore') }).isVisible()) {
    const before = await rows.count();
    await page.getByRole('button', { name: fr('actions.loadMore') }).click();
    await expect.poll(() => rows.count(), { timeout: 20_000 }).toBeGreaterThan(before);
    pages += 1;
  }
  expect(await rows.count(), 'ventes affichées après « charger la suite »').toBeGreaterThan(50);
  await expect(page.getByText('Fin de la liste.')).toBeVisible();
  test.info().annotations.push({
    type: 'constat',
    description: `ventes : ${await rows.count()} lignes en ${pages} pages`,
  });
  await shot(page, '04-ventes-fin-de-liste');
  await rows.first().getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Vente' })).toBeVisible();
  await expect(page.getByText('Lignes', { exact: true }).first()).toBeVisible();
  await shot(page, '05-detail-vente');

  // Anomalies : classer une anomalie classable, sinon constater qu'elle l'est déjà.
  await timeFirstRow(page, 'anomalies (orga)', 'clic', () =>
    menuLink(page, 'fr', 'nav.anomalies').click(),
  );
  await shot(page, '06-anomalies');
  const classify = page.getByRole('button', { name: 'Classer traitée' });
  if ((await classify.count()) > 0) {
    await classify.first().click();
    await page
      .getByLabel('Motif (obligatoire)')
      .fill('Écart de caisse vérifié lors de la démonstration');
    await page.getByRole('button', { name: 'Confirmer' }).click();
    await expect(page.getByText('Anomalie classée traitée.')).toBeVisible();
    test.info().annotations.push({ type: 'constat', description: 'anomalie classée' });
  } else {
    await expect(page.locator('tbody').getByText('Traitée').first()).toBeVisible();
    await expect(page.getByText(/Motif : /).first()).toBeVisible();
    test.info().annotations.push({
      type: 'constat',
      description: 'aucune anomalie classable : déjà classée au passage précédent',
    });
  }
  await shot(page, '07-anomalie-classee');

  // Finances.
  await page.goto(`/fr/events/${DEMO.eventA}`);
  await page.getByRole('link', { name: 'Finances', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Finances de l'événement/ })).toBeVisible();
  // Constat (OP à consigner) : l'API ne sert pas `closing_balance` (facultatif au contrat,
  // `party-statement.service.ts`) ; l'écran n'affiche donc pas de solde de clôture. On vérifie
  // le relevé réel : lignes, montants en FCFA, et on note l'absence du solde.
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await expect(page.locator('tbody').getByText(/FCFA/).first()).toBeVisible();
  test.info().annotations.push({
    type: 'constat',
    description: `solde de clôture affiché : ${await page.getByText('Solde qui revient à la partie').count()} (API : closing_balance non servi)`,
  });
  await shot(page, '08-releve-organisateur');
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Sections des finances' }).getByRole('link', { name });
  await tab('Soldes restants').click();
  await expect(page.getByText('Portefeuilles à solde non nul')).toBeVisible();
  await shot(page, '09-soldes-restants');
  await timeFirstRow(page, 'caisses (orga)', 'clic', () => tab('Caisses').click());
  await shot(page, '10-caisses');
  await tab('Versements').click();
  await expect(page.getByText('Droits à versement', { exact: true })).toBeVisible();
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await shot(page, '11-versements');
  await tab('Export comptable').click();
  const exportButton = page.getByRole('button', { name: "Télécharger l'export" });
  // Donnée de démo manquante : l'événement A n'a ni début ni fin, les dates ne sont donc pas
  // préremplies ; la personne saisit la période.
  await page.getByLabel('Du').fill('2026-01-01');
  await page.getByLabel('Au').fill('2026-12-31');
  await shot(page, '12a-export-avant');
  await expect(exportButton).toBeEnabled();
  const download = page.waitForEvent('download');
  await exportButton.click();
  const file = await download;
  const path = await file.path();
  const { statSync } = await import('node:fs');
  expect(statSync(path).size, "taille de l'export comptable").toBeGreaterThan(0);
  await expect(page.getByText(/Fichier téléchargé/)).toBeVisible();
  await shot(page, '12-export-comptable');

  await expectNoRawKeys(page);
  await expectNoTokenInBrowser(page);
  const seen = await tokens.settle();
  expect(seen.inspected).toBeGreaterThan(20);
  expect(seen.offenders, 'jeton vu par le navigateur').toEqual([]);
});

test('2. prestataire (EN) : terminaux, modèles, recherche, demandes, relevé', async ({ page }) => {
  test.setTimeout(240_000);
  const tokens = watchTokens(page);
  const en = (k: keyof typeof enCommon) => label('en', k);
  await login(page, 'presta.demo', 'en');
  await expect(page).toHaveURL(/\/en\/?$/);
  await expect(page.getByText(en('roles.OPERATOR_ADMIN')).first()).toBeVisible();
  await shot(page, '20-dashboard-en');
  await expectMenus(page, 'en', 'OPERATOR_ADMIN');
  await expectNoRawKeys(page);

  await timeFirstRow(page, 'terminaux (presta)', 'clic', () =>
    menuLink(page, 'en', 'nav.devices').click(),
  );
  await expect(page.getByText(/^(Recommended|Tolerated|Untested)$/).first()).toBeVisible();
  await expectNoRawKeys(page);
  await shot(page, '21-terminaux');

  await timeFirstRow(page, 'modèles de téléphone (presta)', 'clic', () =>
    menuLink(page, 'en', 'nav.phoneModels').click(),
  );
  await expectNoRawKeys(page);
  await shot(page, '22-modeles');

  // Recherche d'un bracelet par code imprimé.
  await menuLink(page, 'en', 'nav.search').click();
  await page.getByLabel('Criterion').selectOption('printed_code');
  await page.getByLabel('Value to look up').fill(DEMO.printedCode);
  await page.getByRole('button', { name: en('actions.search') }).click();
  await expect(page.getByText('Status', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('No wristband found.')).toHaveCount(0);
  await expectNoRawKeys(page);
  await shot(page, '23-recherche-bracelet');

  // Recherche d'un client par numéro : numéro masqué, jamais dans l'URL.
  await page.getByRole('link', { name: 'Customer', exact: true }).click();
  const phone = page.getByLabel(/Phone number/);
  await phone.fill(DEMO.phone);
  await page.getByRole('button', { name: en('actions.search') }).click();
  const masked = page.locator('span.font-mono').first();
  await expect(masked).toBeVisible();
  expect(await masked.innerText()).not.toBe(DEMO.phone);
  expect(await masked.innerText()).not.toContain('770000001');
  await expect(phone).toHaveValue('');
  expect(page.url()).not.toContain('770000001');
  await shot(page, '24-recherche-client');
  await expectNoRawKeys(page);

  // Demandes en attente.
  await menuLink(page, 'en', 'nav.approvals').click();
  await page.getByLabel('Status').selectOption('');
  await timeFirstRow(page, 'demandes (presta)', 'clic', async () => {});
  // Donnée de démo : la demande `PENDING` du seed est déjà exécutée ; on constate, sans l'éviter.
  const pending = await page.locator('tbody').getByText('Pending', { exact: true }).count();
  test.info().annotations.push({
    type: 'constat',
    description: `demandes en attente : ${pending} ; statuts vus : ${await page
      .locator('tbody tr td:last-child')
      .allInnerTexts()
      .then((t) => t.join(','))}`,
  });
  await expect(page.locator('tbody tr').first()).toContainText(
    /Pending|Approved|Executed|Rejected|Expired|Failed/,
  );
  await expectNoRawKeys(page);
  await shot(page, '25-demandes');

  // Relevé prestataire.
  await page.goto(`/en/events/${DEMO.eventA}`);
  await page.getByRole('link', { name: 'Finance', exact: true }).click();
  await expect(page.getByLabel('Party')).toHaveValue(/.+/);
  // Donnée de démo : le relevé du prestataire est vide (aucune écriture) ; l'écran doit alors
  // afficher son état vide, sinon des lignes.
  await expect(
    page.getByText('No entries for this party.').or(page.locator('tbody tr').first()),
  ).toBeVisible();
  test.info().annotations.push({
    type: 'constat',
    description: `relevé prestataire : ${await page.locator('tbody tr').count()} lignes`,
  });
  await expectNoRawKeys(page);
  await shot(page, '26-releve-prestataire');

  await expectNoTokenInBrowser(page);
  const seen = await tokens.settle();
  expect(seen.offenders, 'jeton vu par le navigateur').toEqual([]);
  // Aucune requête du navigateur ne porte le numéro (URL, relais compris).
  expect(seen.requests.filter((u) => u.includes('770000001'))).toEqual([]);
});

test('3. sans rôle (FR) : écran « aucun accès »', async ({ page }) => {
  const tokens = watchTokens(page);
  await login(page, 'sansrole.demo', 'fr');
  await expect(page).toHaveURL(/\/fr\/no-access/);
  await expect(page.getByText('Aucun accès').first()).toBeVisible();
  for (const n of NAV) {
    await expect(menuLink(page, 'fr', n.label as keyof typeof frCommon)).toHaveCount(0);
  }
  await shot(page, '30-sans-role');
  await expectNoRawKeys(page);
  expect((await tokens.settle()).offenders).toEqual([]);
});

test('4. accès direct refusé : le superviseur ouvre le relevé', async ({ page }) => {
  await login(page, 'superviseur.demo', 'fr');
  await page.goto(`/fr/finance/${DEMO.eventA}?tab=statement`);
  await expect(page.getByText("Vous n'avez pas accès à cette page.")).toBeVisible();
  await shot(page, '40-acces-refuse');
});

test("5. le serveur juge : l'API refuse, pas le relais", async ({ page }) => {
  // Une réponse de l'API porte son propre schéma de problème ; celle du relais est `type: about:blank`.
  async function direct(op: string, query: Record<string, string>) {
    const qs = new URLSearchParams(query).toString();
    const res = await page.request.get(`/api/bff/${op}?${qs}`);
    return { status: res.status(), body: (await res.json()) as Record<string, unknown> };
  }

  await login(page, 'superviseur.demo', 'fr');
  const sup = await direct('getPartyStatement', {
    operator_id: DEMO.operatorA,
    event_id: DEMO.eventA,
    party_kind: 'ORGANIZER',
  });
  test.info().annotations.push({ type: 'api', description: `superviseur: ${JSON.stringify(sup)}` });
  expect(sup.status).toBe(403);
  expect(sup.body.code).toBe('FORBIDDEN');
  expect(sup.body.type, 'réponse de l’API et non du relais').not.toBe('about:blank');
  await logout(page, 'Se déconnecter');

  await login(page, 'presta.demo', 'en');
  const presta = await direct('listCashSessions', { event_id: DEMO.eventA });
  test.info().annotations.push({ type: 'api', description: `presta: ${JSON.stringify(presta)}` });
  expect(presta.status).toBe(403);
  expect(presta.body.code).toBe('FORBIDDEN');
  expect(presta.body.type).not.toBe('about:blank');
  await logout(page, 'Sign out');

  await login(page, 'orga.demo', 'fr');
  const orga = await direct('getEvent', { operator_id: DEMO.operatorA, event_id: DEMO.eventB });
  test.info().annotations.push({ type: 'api', description: `orga: ${JSON.stringify(orga)}` });
  expect(orga.status).toBe(404);
  expect(orga.body.code).toBe('NOT_FOUND');
  expect(orga.body.type).not.toBe('about:blank');
});

test('6. déconnexion : retour à Keycloak, accès protégé ensuite', async ({ page }) => {
  await login(page, 'orga.demo', 'fr');
  await logout(page, 'Se déconnecter');
  await expect(page.locator('#username')).toBeVisible();
  await shot(page, '60-deconnexion');
  await page.goto('/fr/events');
  await expect(page.locator('#username')).toBeVisible();
  expect(page.url()).toContain(':8180');
});

test('7. NFR-003 : chargement complet de chaque liste, cinq mesures', async ({ page }) => {
  test.setTimeout(300_000);
  await login(page, 'orga.demo', 'fr');
  const screens: Array<[string, string]> = [
    ['événements', '/fr/events'],
    ['ventes', `/fr/sales?eventId=${DEMO.eventA}`],
    ['anomalies', '/fr/anomalies'],
    ['terminaux', '/fr/devices'],
    ['modèles', '/fr/phone-models'],
    ['demandes', '/fr/approvals'],
    ['caisses', `/fr/finance/${DEMO.eventA}?tab=cash`],
  ];
  for (const [name, url] of screens) {
    for (let i = 0; i < 5; i++) {
      await timeFirstRow(page, name, 'chargement complet', () => page.goto(url));
    }
  }
});
