import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page, Response } from '@playwright/test';

/** Identifiants fixes des données de démonstration (tools/export/files/DONNEES-DEMO.md). */
export const DEMO = {
  operatorA: 'ec04692a-229e-482b-8542-7492544766c8',
  eventA: '16f8cb90-4cfd-4052-89e6-e3f155d0b29d',
  eventB: '6ccda773-c3c4-493c-bfa8-895fc96c96b0',
  /** Code imprimé du bracelet de Moussa Ndiaye (prestataire A). */
  printedCode: 'ATZAX-A9K5N',
  /** Numéro de démonstration d'Awa Diop (prestataire A). */
  phone: '+221770000001',
} as const;

export type Staff =
  | 'orga.demo'
  | 'presta.demo'
  | 'superviseur.demo'
  | 'plateforme.demo'
  | 'sansrole.demo';
export type Locale = 'fr' | 'en';

/** Mot de passe lu de `BO_E2E_PASSWORD_<IDENTIFIANT>` (ex. `BO_E2E_PASSWORD_ORGA_DEMO`), jamais écrit ici. */
export function passwordFor(staff: Staff): string {
  const name = `BO_E2E_PASSWORD_${staff.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  const value = process.env[name];
  if (!value)
    throw new Error(`Variable d'environnement ${name} absente : mot de passe de démo requis.`);
  return value;
}

/** Connexion par le formulaire Keycloak ; attend le retour sur le back-office. */
export async function login(page: Page, staff: Staff, locale: Locale): Promise<void> {
  const password = passwordFor(staff);
  await page.goto(`/${locale}/login`);
  await page.locator('#username').fill(staff);
  await page.locator('#password').fill(password);
  await page.locator('#kc-login').click();
  await page.waitForURL((url) => !url.href.includes(':8180'), { timeout: 30_000 });
  await page.locator('main').waitFor({ state: 'visible' });
}

/** Déconnexion par le bouton du menu ; attend la page de connexion Keycloak. */
export async function logout(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: label }).click();
  await page.locator('#username').waitFor({ state: 'visible', timeout: 30_000 });
}

/** Capture de l'étape (si `BO_E2E_CAPTURES` est défini) ; hors du dépôt. */
export async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env.BO_E2E_CAPTURES;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const pass = process.env.BO_E2E_PASS ?? '1';
  await page.screenshot({ path: join(dir, `passage${pass}-${name}.png`), fullPage: true });
}

/** Une ligne de texte visible qui ressemble à une clé de traduction brute (`nav.events`). */
export async function rawKeys(page: Page): Promise<string[]> {
  const text = await page.locator('body').innerText();
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[a-z]+(\.[a-zA-Z]+)+$/.test(l));
}

const JWT = /eyJ[A-Za-z0-9_-]{5,}/;

/**
 * NFR-001 : surveille toutes les réponses reçues par le navigateur (hors pages Keycloak) et note toute
 * présence d'un jeton (`eyJ…`) dans les en-têtes ou le corps texte. Seule exception nommée : l'en-tête
 * `Location` de la réponse de `/auth/logout` (l'`id_token_hint` du contrat session.md, limite consignée
 * dans docs/POINTS_OUVERTS.md).
 */
export function watchTokens(page: Page) {
  const offenders: string[] = [];
  const requests: string[] = [];
  const pending: Array<Promise<void>> = [];
  let inspected = 0;
  page.on('request', (r) => requests.push(r.url()));
  page.on('response', (res: Response) => {
    pending.push(
      (async () => {
        const url = new URL(res.url());
        if (url.port === '8180') return;
        inspected += 1;
        const headers = await res.allHeaders();
        for (const [k, v] of Object.entries(headers)) {
          if (url.pathname === '/auth/logout' && k === 'location') continue;
          if (JWT.test(v)) offenders.push(`${res.url()} en-tête ${k}`);
        }
        const type = headers['content-type'] ?? '';
        if (res.status() >= 300 && res.status() < 400) return;
        if (!/json|html|text|csv|x-component/.test(type)) return;
        try {
          const body = await res.text();
          if (JWT.test(body)) offenders.push(`${res.url()} corps`);
        } catch {
          // Corps indisponible (réponse annulée par une navigation) : rien à lire.
        }
      })(),
    );
  });
  return {
    async settle() {
      await Promise.all(pending.splice(0));
      return { offenders: [...offenders], inspected, requests: [...requests] };
    },
  };
}

/** Mesures NFR-003 : délai entre la navigation et la première ligne du tableau. */
export interface Measure {
  screen: string;
  kind: 'clic' | 'chargement complet';
  ms: number;
}
export const measures: Measure[] = [];

export async function timeFirstRow(
  page: Page,
  screen: string,
  kind: Measure['kind'],
  navigate: () => Promise<unknown>,
  row: Locator = page.locator('tbody tr').first(),
): Promise<number> {
  const start = Date.now();
  await navigate();
  try {
    await row.waitFor({ state: 'visible', timeout: 20_000 });
  } catch (e) {
    await shot(page, `echec-${screen.replace(/[^a-z0-9]+/gi, '-')}`);
    throw e;
  }
  const ms = Date.now() - start;
  measures.push({ screen, kind, ms });
  return ms;
}

export function writeMeasures(): void {
  const dir = process.env.BO_E2E_CAPTURES;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const pass = process.env.BO_E2E_PASS ?? '1';
  writeFileSync(join(dir, `passage${pass}-mesures.json`), JSON.stringify(measures, null, 2));
}
