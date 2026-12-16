import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type Browser, type Locator, type Page, type Response } from '@playwright/test';
import {
  account,
  api,
  auditEnv,
  ensureBase,
  ensureEvent,
  ensureForeignEvent,
  ensureLiveEvent,
  ensureMerchants,
  ensureStaff,
  loadState,
  saveState,
  type Account,
  type AuditEnv,
  type AuditRole,
  type AuditState,
} from './seed';

/**
 * Aides communes des scénarios d'audit (hors production). Règles : navigation par clics seulement après la
 * connexion (`page.goto` interdit), mots de passe lus de `AUDIT_PASSWORD`, captures nommées par scénario et étape.
 */

export const env: AuditEnv = auditEnv();

/** État du passage, relu du fichier à chaque appel (les scénarios s'y passent des objets). */
export const state = (): AuditState => loadState(env);

/**
 * Activité du banc (WP19, T090) : ventes, caisses, liste noire, identification, par les vraies routes. Lancée une seule
 * fois par passage dans un processus à part (l'API de terminal exige les décorateurs de Nest, que Playwright ne
 * compile pas) : `seed-activite.ts`, qui se garde lui-même (`facts.activite`).
 */
function ensureActivite(): void {
  if (state().facts.activite === 'ok') return;
  const racine = resolve(process.cwd(), '../..');
  execFileSync(
    process.execPath,
    ['--require', './tools/demo-data/swc-register.cjs', 'tools/audit-ui/seed-activite.ts'],
    { cwd: racine, env: process.env, stdio: ['ignore', 'inherit', 'inherit'], timeout: 600_000 },
  );
}

export async function prepare(
  level: 'base' | 'event' | 'live' | 'foreign' | 'merchants' | 'staff' | 'activite',
): Promise<AuditState> {
  const s = state();
  if (level === 'activite') {
    await ensureStaff(env, s);
    ensureActivite();
  } else if (level === 'base') await ensureBase(env, s);
  else if (level === 'event') await ensureEvent(env, s);
  else if (level === 'live') await ensureLiveEvent(env, s);
  else if (level === 'foreign') await ensureForeignEvent(env, s);
  else if (level === 'merchants') await ensureMerchants(env, s);
  else await ensureStaff(env, s);
  return state();
}

export function who(role: AuditRole, n: 1 | 2, operator?: 'A' | 'B'): Account {
  return account(state(), role, n, operator);
}

export function remember(key: string, value: string): void {
  const s = state();
  s.facts[key] = value;
  saveState(env, s);
}

export const recall = (key: string): string | undefined => state().facts[key];

// --- Connexion ---------------------------------------------------------------------------------------------------

/** Connexion par le formulaire Keycloak ; ensuite `page.goto` est interdit (navigation par clics seulement). */
export async function login(page: Page, a: Pick<Account, 'login'>, locale = 'fr'): Promise<void> {
  await page.goto(`/${locale}/login`);
  await fillKeycloak(page, a.login);
  await page.locator('main').waitFor({ state: 'visible', timeout: 30_000 });
  forbidTypedUrls(page);
}

async function fillKeycloak(page: Page, loginName: string): Promise<void> {
  await page.locator('#username').fill(loginName);
  await page.locator('#password').fill(env.password);
  await page.locator('#kc-login').click();
  await page.waitForURL((url) => !url.href.startsWith(env.kc), { timeout: 30_000 });
}

/** Vrai tant que la page est sur le formulaire Keycloak (réauthentification demandée). */
export async function reauthIfAsked(page: Page, a: Pick<Account, 'login'>): Promise<boolean> {
  if (!page.url().startsWith(env.kc)) return false;
  await fillKeycloak(page, a.login);
  return true;
}

/** « Aucun appel par URL tapée » : après la connexion, toute navigation directe lève une erreur. */
export function forbidTypedUrls(page: Page): void {
  page.goto = () => {
    throw new Error('URL tapée interdite : naviguer par clics (banc d’audit)');
  };
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: /déconnexion|se déconnecter/i }).click();
  await page.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
}

// --- Captures et attentes ----------------------------------------------------------------------------------------

export async function shot(page: Page, cu: string, step: string): Promise<void> {
  const dir = join(process.env.AUDIT_REPORT_DIR ?? 'audit-report', 'captures');
  mkdirSync(dir, { recursive: true });
  const name = `${cu}-${step}`.replace(/[^a-zA-Z0-9-]+/g, '-');
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true });
}

/** Attend la réponse du relais pour une opération (`/api/bff/<operation>`). */
export function waitBff(page: Page, operation: string, method = 'POST'): Promise<Response> {
  return page.waitForResponse(
    (r) => new URL(r.url()).pathname === `/api/bff/${operation}` && r.request().method() === method,
  );
}

/** Clique un lien du menu (barre latérale) par son libellé. */
export async function clickNav(page: Page, name: string | RegExp): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name }).first().click();
}

/** Confirme le dialogue d'écriture ouvert (motif facultatif), puis rejoue la réauthentification si Keycloak la demande. */
export async function confirmDialog(
  page: Page,
  a: Pick<Account, 'login'>,
  confirm: string | RegExp,
  reason?: string,
): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  // Le dialogue ouvert est suivi par son élément : un dialogue suivant (invitation puis attribution du rôle)
  // ne doit pas être pris pour le même.
  const element = await dialog.elementHandle();
  if (reason !== undefined) await dialog.getByRole('textbox').first().fill(reason);
  await dialog.getByRole('button', { name: confirm }).click();
  await Promise.race([
    page.waitForFunction(
      (el) => !el || !el.isConnected || el.getBoundingClientRect().width === 0,
      element,
      { timeout: 20_000 },
    ),
    page.waitForURL((u) => u.href.startsWith(env.kc), { timeout: 20_000 }).catch(() => undefined),
  ]);
  await reauthIfAsked(page, a);
}

// --- Courrier du banc (invitations envoyées par Keycloak) -------------------------------------------------------

interface Mail {
  to: string[];
  raw: string;
}

function decodeBody(raw: string): string {
  const qp = /quoted-printable/i.test(raw);
  let text = raw;
  if (qp) {
    text = text
      .replace(/=\r?\n/g, '')
      .replace(/=([0-9A-F]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)));
  }
  return text;
}

/** Dernier lien d'action (`login-actions/action-token`) reçu par l'adresse, ou `undefined`. */
export function invitationLink(address: string): string | undefined {
  let files: string[] = [];
  try {
    files = readdirSync(env.mailDir).sort();
  } catch {
    return undefined;
  }
  for (const f of files.reverse()) {
    const m = JSON.parse(readFileSync(join(env.mailDir, f), 'utf8')) as Mail;
    if (!m.to.some((t) => t.toLowerCase() === address.toLowerCase())) continue;
    const link = /https?:\/\/[^\s"'<>]*action-token[^\s"'<>]*/.exec(decodeBody(m.raw));
    if (link) return link[0].replace(/&amp;/g, '&');
  }
  return undefined;
}

/** Nombre de courriers reçus par l'adresse (pour attendre le NOUVEAU courrier, pas un ancien). */
export function mailCount(address: string): number {
  let n = 0;
  try {
    for (const f of readdirSync(env.mailDir)) {
      const m = JSON.parse(readFileSync(join(env.mailDir, f), 'utf8')) as Mail;
      if (m.to.some((t) => t.toLowerCase() === address.toLowerCase())) n += 1;
    }
  } catch {
    return 0;
  }
  return n;
}

/** Attente bornée d'un courrier (aucune boucle libre : 15 s au plus). */
export async function waitInvitation(page: Page, address: string): Promise<string> {
  for (let i = 0; i < 30; i += 1) {
    const l = invitationLink(address);
    if (l) return l;
    await page.waitForTimeout(500);
  }
  throw new Error(`Aucune invitation reçue pour ${address}`);
}

export async function visible(l: Locator): Promise<boolean> {
  return l.first().isVisible();
}

/** Découverte d'un écran (journal de diagnostic des scénarios en échec) : titres, boutons, champs. */
export async function dump(page: Page, label: string): Promise<void> {
  const h = await page.locator('h1,h2,h3').allInnerTexts();
  const b = await page.getByRole('button').allInnerTexts();
  const i = await page
    .locator('input:visible,select:visible,textarea:visible')
    .evaluateAll((els) =>
      els.map((el) => `${el.tagName.toLowerCase()}#${el.id}[${el.getAttribute('name') ?? ''}]`),
    );
  console.log(
    `[${label}] ${page.url()}\n  titres=${JSON.stringify(h)}\n  boutons=${JSON.stringify(b)}\n  champs=${JSON.stringify(i)}`,
  );
}

/** Choix dans une liste déroulante à recherche (Combobox du back-office) : saisie, puis option. */
export async function pickCombo(
  page: Page,
  scope: Locator | Page,
  label: string,
  text: string,
): Promise<void> {
  const field = scope.getByRole('combobox', { name: label, exact: true }).first();
  await field.click();
  if (await field.isEditable()) await field.fill(text);
  const options = page.getByRole('option');
  const match = options.filter({ hasText: new RegExp(text, 'i') });
  // La liste peut se charger après l'ouverture : attente bornée de l'option cherchée (jamais de pause aveugle).
  await match
    .first()
    .waitFor({ timeout: 5000 })
    .catch(() => undefined);
  await ((await match.count()) > 0 ? match : options).first().click();
}

/** Constat noté pendant un scénario (défaut ou écart d'écran), repris par le rapport de WP15. */
export function finding(cu: string, text: string): void {
  const file = join(process.env.AUDIT_REPORT_DIR ?? 'audit-report', 'constats.jsonl');
  mkdirSync(join(process.env.AUDIT_REPORT_DIR ?? 'audit-report'), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ cu, text })}\n`);
  console.log(`CONSTAT ${cu} : ${text}`);
}

/** Invite un administrateur depuis la fiche ouverte (bouton « Inviter un administrateur »), puis fixe son rôle. */
export async function inviteAdmin(
  page: Page,
  by: Pick<Account, 'login'>,
  displayName: string,
  email: string,
): Promise<void> {
  await page.getByRole('button', { name: 'Inviter un administrateur' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel("Nom d'affichage").fill(displayName);
  await dialog.getByLabel('E-mail').fill(email);
  await confirmDialog(page, by, 'Créer le compte');
  await expect(page.getByRole('dialog').getByText(/Attribuer un rôle à/)).toBeVisible();
  await confirmDialog(page, by, /^Attribuer$/);
  await expect(page.getByRole('row', { name: new RegExp(displayName) })).toBeVisible();
}

/** Active un compte invité : lien du courrier du banc, choix du mot de passe du banc. */
export async function activateFromMail(browser: Browser, email: string): Promise<void> {
  const ctx = await browser.newContext({ baseURL: env.bo });
  const page = await ctx.newPage();
  try {
    const link = await waitInvitation(page, email);
    await page.goto(link);
    const proceed = page.getByRole('link', { name: /continuer|proceed|click here/i });
    if (await proceed.count()) await proceed.first().click();
    await page.locator('#password-new').fill(env.password);
    await page.locator('#password-confirm').fill(env.password);
    await page.locator('input[type=submit], button[type=submit]').first().click();
    await page.waitForLoadState('networkidle');
  } finally {
    await ctx.close();
  }
}

/** Nouvelle session : connexion d'une autre personne dans un contexte neuf (autre navigateur). */
export async function otherSession(browser: Browser, a: Pick<Account, 'login'>): Promise<Page> {
  const ctx = await browser.newContext({ baseURL: env.bo, locale: 'fr-FR' });
  const page = await ctx.newPage();
  await login(page, a);
  return page;
}

/** Ouvre la page Clôture d'un événement par le menu et les liens (clics seulement). */
export async function openClosing(page: Page, eventName: string): Promise<void> {
  await openEvent(page, eventName);
  await manage(page, 'Clôture');
  // Navigation côté client : sans cette attente, un `reload` immédiat recharge encore la fiche de l'événement.
  await page.waitForURL(/\/closing(\?|$)/);
  await expect(page.getByRole('heading', { name: "Clôture de l'événement" })).toBeVisible();
}

/** Ouvre la fiche d'un événement depuis le menu « Événements » (clics seulement). */
export async function openEvent(page: Page, name: string): Promise<void> {
  await clickNav(page, 'Événements');
  await page.getByRole('link', { name }).first().click();
  await expect(page.getByRole('heading', { name }).first()).toBeVisible();
}

/** Lien de la barre « Gérer l'événement » (Réglages, Politique hors ligne, Clôture). */
export async function manage(page: Page, label: string): Promise<void> {
  await page
    .getByRole('navigation', { name: "Gérer l'événement" })
    .getByRole('link', { name: label })
    .click();
}

/** Décision d'une demande à deux : menu « Demandes », ligne de l'action, puis Approuver ou Refuser. */
export async function decideRequest(
  page: Page,
  by: Pick<Account, 'login'>,
  action: string | RegExp,
  decision: 'Approuver' | 'Refuser',
  note?: string,
): Promise<void> {
  await clickNav(page, 'Demandes');
  await page.getByRole('row', { name: action }).first().getByRole('link').first().click();
  await page.getByRole('button', { name: decision, exact: true }).click();
  await confirmDialog(
    page,
    by,
    decision === 'Approuver' ? 'Approuver' : 'Refuser la demande',
    note,
  );
}

/** Crée une personne par « Nouveau membre » puis lui attribue un rôle sur l'événement (écran Personnel). */
export async function newMemberWithRole(
  page: Page,
  by: Pick<Account, 'login'>,
  displayName: string,
  email: string,
  role: string,
  scopeLabel: string,
  pick?: string,
): Promise<void> {
  await page.getByRole('button', { name: 'Nouveau membre' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel("Nom d'affichage").fill(displayName);
  await dialog.getByLabel('E-mail').fill(email);
  await confirmDialog(page, by, 'Créer le compte');
  const grant = page.getByRole('dialog');
  await expect(grant.getByText(/Attribuer un rôle à/)).toBeVisible();
  await pickCombo(page, grant, 'Rôle', role);
  await pickCombo(page, grant, 'Portée', scopeLabel);
  await pickCombo(page, grant, scopeLabel, pick ?? '');
  await confirmDialog(page, by, /^Attribuer$/);
}

/** Ouvre la page Clôture de l'événement (depuis sa fiche) et déclenche le changement d'état proposé. */
export async function requestTransition(
  page: Page,
  by: Pick<Account, 'login'>,
  eventName: string,
  toLabel: string,
): Promise<void> {
  await openEvent(page, eventName);
  await manage(page, 'Clôture');
  await page.getByRole('button', { name: new RegExp(`Passer à « ${toLabel} »`) }).click();
  await expect(
    page.getByText(/On ne peut pas revenir|seconde personne|irréversible/).first(),
  ).toBeVisible();
  await page
    .getByRole('button', { name: new RegExp(`Confirmer le passage à « ${toLabel} »`) })
    .click();
  await reauthIfAsked(page, by);
}

/** Bases que le banc a le droit de recréer ou de modifier : liste d'autorisation, identique à `tools/audit-ui/guards.sh`. */
export const BENCH_DB_ALLOWED =
  /^(cashless_auwp14|cashless_auwp15|cashless_auwp19|cashless_aurv[a-z0-9_]*|cashless_audit[a-z0-9_]*)$/;

/**
 * Vieillit UNE demande en attente, désignée par son identifiant, de plus de 24 h (échéance dépassée) dans la base
 * LOCALE du banc. Refuse tout hôte non local et tout nom de base hors liste d'autorisation ; sert à jouer
 * l'expiration (CU-15) sans attendre 24 h. Rend le nombre de lignes changées (1 attendu).
 */
export async function expirePendingRequest(requestId: string): Promise<number> {
  const url = new URL(env.ownerUrl);
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error('vieillissement refusé : la base du banc doit être locale');
  }
  if (!BENCH_DB_ALLOWED.test(url.pathname.replace(/^\//, ''))) {
    throw new Error('vieillissement refusé : base hors liste d’autorisation du banc');
  }
  if (!/^[0-9a-f-]{36}$/.test(requestId)) throw new Error('identifiant de demande invalide');
  if (process.env.NODE_ENV === 'production') throw new Error('vieillissement refusé en production');
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: env.ownerUrl });
  await client.connect();
  try {
    // La garde d'immutabilité des demandes refuse toute modification : le banc la suspend pour CETTE seule
    // instruction, dans sa propre base locale (propriétaire, session_replication_role local à la transaction).
    await client.query('BEGIN');
    await client.query('SET LOCAL session_replication_role = replica');
    const res = await client.query(
      `UPDATE approval_request
          SET expires_at = now() - interval '1 hour', requested_at = now() - interval '25 hours'
        WHERE id = $1 AND status = 'PENDING'`,
      [requestId],
    );
    await client.query('COMMIT');
    return res.rowCount ?? 0;
  } finally {
    await client.end();
  }
}

/** Identifiant de la demande dont la fiche est ouverte (dernier segment de `/approvals/<id>`). */
export function openedRequestId(page: Page): string {
  return /\/approvals\/([0-9a-f-]{36})/.exec(page.url())?.[1] ?? '';
}

/**
 * Preuve d'un CHANGEMENT d'état : relit la page Clôture et exige « État de l'événement : <attendu> ». Appelée avant
 * l'action avec l'état de départ, puis après avec l'état d'arrivée : un état déjà affiché ne peut pas passer.
 */
/** Libellé tolérant à la forme Unicode des accents (composée ou décomposée). */
const loose = (label: string): string => label.replace(/[^ -~]/g, '.{1,2}');

export async function expectEventState(page: Page, label: string): Promise<void> {
  // L'exécution d'une demande approuvée peut suivre l'approbation de quelques instants : relectures bornées.
  try {
    await expect(async () => {
      await page.reload();
      await expect(
        page.getByText(new RegExp(`tat de l.{1,2}v.{1,3}nement : ${loose(label)}(?!\\S)`)).first(),
      ).toBeVisible({ timeout: 4000 });
    }).toPass({ timeout: 30_000 });
  } catch (error) {
    // Diagnostic : ce que la page affiche réellement (état lu, adresse), pour distinguer lecture périmée et défaut.
    const seen = (
      await page
        .locator('main')
        .innerText()
        .catch(() => '(page illisible)')
    )
      .replace(/\s+/g, ' ')
      .slice(0, 400);
    throw new Error(
      `état attendu « ${label} » introuvable ; page ${page.url()} : ${seen}\n${String(error)}`,
    );
  }
}

/**
 * Même preuve d'un changement d'état, lue par une SESSION NEUVE : la page de l'auteur de la demande peut garder
 * quelques instants l'état d'avant (constaté au banc : plus de 30 s après l'approbation) ; la vérité est lue à
 * la source par une personne qui se connecte.
 */
export async function expectEventStateFresh(
  browser: Browser,
  by: Pick<Account, 'login'>,
  eventName: string,
  label: string,
): Promise<void> {
  const fresh = await otherSession(browser, by);
  try {
    await openClosing(fresh, eventName);
    await expectEventState(fresh, label);
  } finally {
    await fresh.context().close();
  }
}

/**
 * Lecture seule d'un événement clos : plus aucun bouton de passage ni d'ouverture d'étape sur la page Clôture.
 */
export async function expectReadOnlyClosing(page: Page): Promise<void> {
  await expect(page.getByText(/L'événement est clos : aucun état suivant/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Passer à/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Ouvrir/ })).toHaveCount(0);
}

/** Bascule de la sortie « Page quelconque » : 404 d'écran sans oracle (même texte pour inconnu et hors périmètre). */
export async function foreignScreen(browser: Browser, a: Pick<Account, 'login'>, path: string) {
  // Exception nommée à « aucune URL tapée » : une ressource hors périmètre n'a aucun lien à cliquer (NFR-005).
  const ctx = await browser.newContext({ baseURL: env.bo, locale: 'fr-FR' });
  const page = await ctx.newPage();
  await login(page, a);
  delete (page as unknown as { goto?: unknown }).goto;
  await page.goto(path);
  await page.locator('main').waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => {
      const t = document.querySelector('main')?.textContent ?? '';
      return t.trim().length > 0 && !/Chargement/.test(t);
    },
    undefined,
    { timeout: 20_000 },
  );
  const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ').trim();
  await ctx.close();
  return text;
}

/**
 * Refus croisé (NFR-005, sans oracle) : une ressource d'un autre prestataire ou d'un autre organisateur rend le
 * même 404, avec le même corps, qu'une ressource inconnue. `foreign` et `unknown` sont des chemins de l'API.
 */
export async function expectSameApi404(
  login: string,
  foreign: string,
  unknown: string,
): Promise<void> {
  const a = await api<Record<string, unknown>>(env, login, 'GET', foreign);
  const b = await api<Record<string, unknown>>(env, login, 'GET', unknown);
  expect(a.status, `API ${foreign}`).toBe(404);
  expect(b.status, `API ${unknown}`).toBe(404);
  const pick = (x: Record<string, unknown>) => ({ code: x.code, title: x.title, detail: x.detail });
  expect(pick(a.body)).toEqual(pick(b.body));
}

/** Même refus à l'écran : la page d'une ressource hors périmètre dit exactement ce que dit celle d'une inconnue. */
export async function expectSameScreen404(
  browser: Browser,
  a: Pick<Account, 'login'>,
  foreignPath: string,
  unknownPath: string,
): Promise<void> {
  const foreign = await foreignScreen(browser, a, foreignPath);
  const unknown = await foreignScreen(browser, a, unknownPath);
  expect(foreign).toBe(unknown);
  expect(foreign).toMatch(/introuvable|n'existe pas|404/i);
}
