import { expect, test, type Page } from '@playwright/test';
import {
  env,
  finding,
  forbidTypedUrls,
  invitationLink,
  mailCount,
  recall,
  shot,
  waitInvitation,
} from './support';
import { kcSendShortLivedInvitation } from './seed';

// CU-03 — Activer le compte (invitation 72 h) : le lien du courrier du banc, puis un lien altéré.
test('CU-03 Activer le compte par le lien d’invitation', async ({ browser }) => {
  const email = recall('operatorUiAdminEmail');
  test.skip(!email, 'CU-02 n’a pas laissé d’invitation');
  const link = await (async () => {
    const page = await browser.newPage();
    try {
      return await waitInvitation(page, email!);
    } finally {
      await page.close();
    }
  })();
  const ctx = await browser.newContext({ baseURL: env.bo });
  const page = await ctx.newPage();
  await page.goto(link);
  await shot(page, 'CU-03', 'lien');
  // Le lien d'action Keycloak peut demander de confirmer (« Cliquer ici pour continuer »).
  const proceed = page.getByRole('link', { name: /continuer|proceed|click here/i });
  if (await proceed.count()) await proceed.first().click();
  await page.locator('#password-new').fill(env.password);
  await page.locator('#password-confirm').fill(env.password);
  await shot(page, 'CU-03', 'mot-de-passe');
  await page.locator('input[type=submit], button[type=submit]').first().click();
  await expect(page).toHaveURL(/required-action|account|login-actions|3190/);
  await shot(page, 'CU-03', 'apres');
  await ctx.close();

  // Connexion de la personne activée : arrivée sur l'accueil de son profil (prestataire).
  const ctx2 = await browser.newContext({ baseURL: env.bo });
  const p2 = await ctx2.newPage();
  await p2.goto('/fr/login');
  await p2.locator('#username').fill(email!);
  await p2.locator('#password').fill(env.password);
  await p2.locator('#kc-login').click();
  await p2.waitForURL((u) => !u.href.startsWith(env.kc), { timeout: 30_000 });
  forbidTypedUrls(p2);
  await expect(p2.locator('main')).toBeVisible();
  await shot(p2, 'CU-03', 'accueil');
  await ctx2.close();

  // Lien altéré (jeton illisible) puis vrai lien expiré : le PANNEAU DU MESSAGE (à droite du panneau de marque, et
  // non les premiers caractères de la page) dit que le lien n'est plus valable et quoi faire (T080, décision du
  // porteur du 16/12/2026). Même texte exigé pour les deux ; aucune donnée du jeton ni de la personne (A11).
  const expectGuidance = async (page: Page, label: string): Promise<void> => {
    const panel = page.locator('.cl-pane');
    await expect(panel, `${label} : panneau du message`).toBeVisible();
    const text = (await panel.innerText()).replace(/\s+/g, ' ');
    expect(text, `${label} : dit que le lien a expiré ou n’est plus valable`).toMatch(
      /a expiré ou n’est plus valable/,
    );
    expect(text, `${label} : dit quoi faire`).toMatch(
      /demandez une nouvelle invitation à la personne/i,
    );
    expect(text, `${label} : aucune donnée du jeton ni de la personne`).not.toContain(email!);
    expect(text).not.toMatch(/key=|eyJ[A-Za-z0-9_-]{10,}/);
    finding('CU-03', `${label} : le message dit quoi faire (nouvelle invitation à demander)`);
  };
  const ctx3 = await browser.newContext({ baseURL: env.bo, locale: 'fr-FR' });
  const p3 = await ctx3.newPage();
  const bad = link.replace(/key=[^&]+/, 'key=expire.invalide');
  await p3.goto(bad === link ? `${link}x` : bad);
  await shot(p3, 'CU-03', 'lien-invalide');
  await expectGuidance(p3, 'lien altéré');
  await ctx3.close();

  // Vrai lien expiré : invitation d'une seconde de durée de vie (API d'administration du Keycloak du banc), puis
  // ouverture du lien après sa durée de vie.
  const before = mailCount(email!);
  await kcSendShortLivedInvitation(env, email!);
  const waiter = await browser.newPage();
  for (let i = 0; i < 30 && mailCount(email!) <= before; i += 1) await waiter.waitForTimeout(500);
  await waiter.waitForTimeout(3000);
  await waiter.close();
  expect(mailCount(email!), 'un nouveau courrier d’invitation est reçu').toBeGreaterThan(before);
  const expiredLink = invitationLink(email!)!;
  const ctx4 = await browser.newContext({ baseURL: env.bo, locale: 'fr-FR' });
  const p4 = await ctx4.newPage();
  await p4.goto(expiredLink);
  await shot(p4, 'CU-03', 'lien-expire');
  await expectGuidance(p4, 'lien réellement expiré');
  await ctx4.close();
});
