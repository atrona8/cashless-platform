import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import pg from 'pg';

/**
 * Aides propres au parcours des écritures (second lot). Rien ici ne s'exécute en production : le recul
 * d'`auth_time` refuse de tourner si `BO_ENV=production` ou si la base n'est pas locale.
 */

// --- Durées des écritures (NFR-005 : 95 % sous 2 s, hors réauthentification) -------------------------------

export interface WriteTiming {
  family: string;
  action: string;
  ms: number;
}
export const writeTimings: WriteTiming[] = [];

export function percentile95(values: readonly number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

/** Écrit les durées hors du dépôt (`BO_E2E_CAPTURES`), avec le 95e centile. */
export function writeTimingsFile(): { count: number; p95?: number } {
  const p95 = percentile95(writeTimings.map((t) => t.ms));
  const dir = process.env.BO_E2E_CAPTURES;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    const pass = process.env.BO_E2E_PASS ?? '1';
    writeFileSync(
      join(dir, `passage${pass}-ecritures-mesures.json`),
      JSON.stringify({ count: writeTimings.length, p95, timings: writeTimings }, null, 2),
    );
  }
  return { count: writeTimings.length, p95 };
}

/**
 * Confirme le dialogue d'écriture ouvert : saisit le motif (si demandé), clique la confirmation et attend la
 * fermeture du dialogue. Mesure la durée du clic à la fermeture (l'écriture complète, côté personne).
 */
export async function confirmWrite(
  page: Page,
  opts: { family: string; action: string; confirm: string | RegExp; reason?: string },
): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  if (opts.reason !== undefined) await dialog.getByRole('textbox').first().fill(opts.reason);
  const start = Date.now();
  await dialog.getByRole('button', { name: opts.confirm }).click();
  await expect(dialog).toBeHidden({ timeout: 20_000 });
  writeTimings.push({ family: opts.family, action: opts.action, ms: Date.now() - start });
}

// --- NFR-002 : refus de l'API prouvé par le relais ----------------------------------------------------------

/** Appelle une écriture du relais depuis le navigateur (cookie de session, en-têtes du client réel). */
export async function relayPost(
  page: Page,
  operation: string,
  params: Record<string, string>,
): Promise<{ status: number; code: string }> {
  return page.evaluate(
    async ({ operation, params, key }) => {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch(`/api/bff/${operation}${qs ? `?${qs}` : ''}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'bo',
          'Idempotency-Key': key,
        },
        body: '{}',
      });
      const body = (await res.json().catch(() => ({}))) as { code?: string };
      return { status: res.status, code: body.code ?? '' };
    },
    { operation, params, key: randomUUID() },
  );
}

// --- Réauthentification : recul d'auth_time / created_at dans la base LOCALE de test -----------------------

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** Refuse tout autre contexte que : pas de production, base locale. Renvoie l'URL propriétaire. */
export function localOwnerUrl(env: Record<string, string | undefined> = process.env): string {
  if (env.BO_ENV === 'production') throw new Error('recul d’auth_time refusé : BO_ENV=production');
  const raw = env.BO_SESSION_DATABASE_OWNER_URL;
  if (!raw) throw new Error('BO_SESSION_DATABASE_OWNER_URL absente : recul d’auth_time impossible');
  const url = new URL(raw);
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error('recul d’auth_time refusé : la base des sessions n’est pas locale');
  }
  // cashless_bo (local), cashless_bo_test (CI, ledger-tests.yml) ou cashless_bo_test_<lane> ; rien d'autre.
  if (!/^\/cashless_bo(?:_test(?:_[a-z]+)?)?$/.test(url.pathname)) {
    throw new Error(
      'recul d’auth_time refusé : base attendue cashless_bo, cashless_bo_test ou cashless_bo_test_<lane>',
    );
  }
  return raw;
}

/** SHA-256 de l'identifiant du cookie `__Host-bo_sid` : clé de la ligne `staff_session`. */
export function sessionHash(cookieValue: string): Buffer {
  return createHash('sha256').update(cookieValue, 'utf8').digest();
}

export type SessionColumn = 'auth_time' | 'created_at';

/** Recule `auth_time` (ou `created_at`, pour le plafond de 12 h) de la session du cookie ; 1 ligne attendue. */
export async function backdateSession(
  page: Page,
  column: SessionColumn,
  minutes: number,
): Promise<void> {
  const ownerUrl = localOwnerUrl();
  const sid = (await page.context().cookies()).find((c) => c.name === '__Host-bo_sid');
  expect(sid, 'cookie de session présent').toBeDefined();
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    // `column` vient d'une liste fermée (type SessionColumn), jamais d'une saisie.
    const col = column === 'auth_time' ? 'auth_time' : 'created_at';
    const res = await client.query(
      `UPDATE staff_session SET ${col} = ${col} - ($2::int * interval '1 minute') WHERE id_hash = $1`,
      [sessionHash(sid!.value), minutes],
    );
    expect(res.rowCount, 'une seule session reculée').toBe(1);
  } finally {
    await client.end();
  }
}

/** Nombre de lignes `staff_session` pour la session du cookie (0 après fermeture). */
export async function sessionRows(page: Page): Promise<number> {
  const sid = (await page.context().cookies()).find((c) => c.name === '__Host-bo_sid');
  if (!sid) return 0;
  const client = new pg.Client({ connectionString: localOwnerUrl() });
  await client.connect();
  try {
    const res = await client.query('SELECT 1 FROM staff_session WHERE id_hash = $1', [
      sessionHash(sid.value),
    ]);
    return res.rowCount ?? 0;
  } finally {
    await client.end();
  }
}

// --- Aides d'écran ----------------------------------------------------------------------------------------

/** Dernier segment d'un lien (identifiant d'une demande, d'une configuration…). */
export async function lastSegment(link: Locator): Promise<string> {
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  return href!.split('?')[0]!.split('/').filter(Boolean).pop()!;
}

/** Compte les écritures POST (hors lecture) vues par le navigateur vers le relais, pour une opération. */
export function countRelayWrites(page: Page, operation: string): () => number {
  let n = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname === `/api/bff/${operation}`) n += 1;
  });
  return () => n;
}

/** Surveille la console : aucune erreur de politique de sécurité (CSP), aucune erreur de page. */
export function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
  return { problems };
}
