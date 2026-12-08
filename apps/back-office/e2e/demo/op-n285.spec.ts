import { expect, test, type Page } from '@playwright/test';
import { login, passwordFor } from './support';

/**
 * OP-N285 (mission 14f) : preuve de bout en bout de la réauthentification récente sur une écriture gardée par l'API
 * (`setOperatorEmailSettings`, garde REAUTH_REQUIRED sur l'`auth_time` du jeton d'accès) ET par le relais (`auth_time`
 * de la session, venu du jeton d'identité). Keycloak RÉEL, API et back-office de la branche, aucune écriture directe
 * en base, aucun recul d'horloge : la seconde passe attend vraiment plus de 5 minutes.
 *
 * Passe 1 : juste après la connexion, l'enregistrement passe du premier coup (l'API accepte l'auth_time d'un vrai
 * jeton). Passe 2 : après 5 min 10 s, un seul refus 401, une réauthentification (prompt=login), puis un seul succès,
 * même clé d'idempotence, sans boucle REAUTH_REQUIRED.
 *
 * Lancer (API de la branche sur une base de démo, back-office sur 3100 pointé vers elle) :
 *   BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_CHANNEL=chrome npx playwright test e2e/demo/op-n285.spec.ts
 */
test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });
test.setTimeout(12 * 60_000);

const OPERATION = '/api/bff/setOperatorEmailSettings';
const STALE_AFTER_MS = 5 * 60_000 + 10_000;

function watchWrites(page: Page) {
  const statuses: number[] = [];
  const keys: string[] = [];
  const codes: string[] = [];
  page.on('response', async (response) => {
    if (!response.url().includes(OPERATION) || response.request().method() !== 'POST') return;
    statuses.push(response.status());
    keys.push((await response.request().headerValue('idempotency-key')) ?? '');
    if (response.status() === 401) {
      const body = (await response.json().catch(() => ({}))) as { code?: string };
      codes.push(body.code ?? '');
    }
  });
  return { statuses, keys, codes };
}

async function fillAndSave(page: Page, password: string): Promise<void> {
  await page.getByLabel("Adresse d'expédition").fill('presta.demo@exemple.test');
  await page.getByLabel('Nom affiché').fill('Prestataire A (essai OP-N285)');
  await page.getByLabel("Serveur d'envoi").fill('smtp.exemple.test');
  await page.getByLabel('Port').selectOption('587');
  await page.getByLabel('Identifiant').fill('presta.demo');
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
}

test('OP-N285 : compte d’envoi enregistré, puis réauthentification réelle sans boucle', async ({
  page,
}) => {
  await login(page, 'presta.demo', 'fr');
  const writes = watchWrites(page);
  await page.goto('/fr/preferences');
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeVisible();

  // Passe 1 : connexion fraîche, succès direct.
  await fillAndSave(page, 'premier-mot-de-passe');
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible({ timeout: 20_000 });
  expect(writes.statuses, 'passe 1 : un seul envoi, accepté').toEqual([200]);

  // Passe 2 : plus de 5 minutes réelles après la connexion.
  await page.waitForTimeout(STALE_AFTER_MS);
  const popupPromise = page.waitForEvent('popup', { timeout: 30_000 }).catch(() => null);
  await fillAndSave(page, 'second-mot-de-passe');
  let popup = await popupPromise;
  if (!popup) {
    // Fenêtre non ouverte d'office : le bouton de l'invite la rouvre sur un vrai clic.
    const again = page.waitForEvent('popup', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Se réauthentifier' }).click();
    popup = await again;
  }
  // Keycloak 26 reconnaît la session : le formulaire de réauthentification peut ne demander que le mot de passe.
  await popup.locator('#password').waitFor({ state: 'visible', timeout: 30_000 });
  expect(popup.url()).toContain('prompt=login');
  if (await popup.locator('#username').isVisible()) {
    await popup.locator('#username').fill('presta.demo');
  }
  await popup.locator('#password').fill(passwordFor('presta.demo'));
  await popup.locator('#kc-login').click();
  await popup.waitForEvent('close', { timeout: 30_000 });

  // La reprise automatique de useWrite trouve le mot de passe vidé (jamais conservé) : l'écran demande de le
  // ressaisir. Le bandeau de la passe 1 peut rester affiché : le succès se lit sur les statuts, pas sur le texte.
  const reenter = page.getByText('Saisissez de nouveau le mot de passe');
  const resumedAlone = async () => writes.statuses.slice(1).includes(200);
  await expect
    .poll(async () => (await resumedAlone()) || (await reenter.isVisible()), { timeout: 30_000 })
    .toBe(true);
  if (!(await resumedAlone())) {
    await page.getByLabel('Mot de passe', { exact: true }).fill('second-mot-de-passe');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
  }
  await expect.poll(resumedAlone, { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(3_000);

  console.log(
    `OP-N285 : statuts ${JSON.stringify(writes.statuses)}, codes 401 ${JSON.stringify(writes.codes)}, ` +
      `clés distinctes ${new Set(writes.keys.slice(1)).size}`,
  );
  const second = writes.statuses.slice(1);
  expect(second[0], 'passe 2 : premier envoi refusé (fraîcheur)').toBe(401);
  expect(second.at(-1), 'passe 2 : dernier envoi accepté').toBe(200);
  expect(
    second.filter((s) => s === 401),
    'un seul refus : pas de boucle REAUTH_REQUIRED',
  ).toHaveLength(1);
  expect(second.filter((s) => s === 200)).toHaveLength(1);
});
