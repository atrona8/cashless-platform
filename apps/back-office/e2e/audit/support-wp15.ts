import { expect, type Locator, type Page } from '@playwright/test';
import { clickNav, env, finding, login, pickCombo, shot, state, who } from './support';
import { account, api, kcActivate, type AuditRole } from './seed';

/**
 * Aides des scénarios CU-16 à CU-31 (lot WP15). Mêmes règles que `support.ts` : navigation par clics après la
 * connexion, aucun secret dans une capture ni un journal (A11), objets préfixés `AUDIT-`.
 */

/** Ouvre un écran par le menu (clic) et attend son titre ; rend le conteneur principal. */
export async function openScreen(
  page: Page,
  nav: string | RegExp,
  heading: string | RegExp,
): Promise<Locator> {
  await clickNav(page, nav);
  const main = page.locator('main');
  await expect(main.getByRole('heading', { name: heading }).first()).toBeVisible();
  return main;
}

/** Texte lisible du conteneur principal (espaces réduits), pour les assertions de contenu. */
export async function mainText(page: Page): Promise<string> {
  return (await page.locator('main').innerText()).replace(/\s+/g, ' ').trim();
}

/** Attend la fin des chargements de l'écran (aucun « Chargement… » dans le contenu principal). */
export async function settled(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('main')).not.toContainText(/Chargement/, { timeout: 20_000 });
}

/** Connexion d'un compte du semis dans un contexte neuf (français). */
export async function sessionOf(
  browser: import('@playwright/test').Browser,
  role: AuditRole,
  n: 1 | 2,
  operator?: 'A' | 'B',
): Promise<Page> {
  const ctx = await browser.newContext({ baseURL: env.bo, locale: 'fr-FR' });
  const page = await ctx.newPage();
  await login(page, who(role, n, operator));
  return page;
}

/** Le menu ne propose PAS cette entrée (refus par l'interface : le back-office n'affiche que ce que l'API permet). */
export async function expectNoNav(page: Page, name: string | RegExp): Promise<void> {
  await expect(page.getByRole('navigation').getByRole('link', { name })).toHaveCount(0);
}

/** Refus par l'API (403 ou 404 sans oracle) pour un chemin de l'API et un compte. */
export async function expectDenied(loginName: string, path: string): Promise<void> {
  const r = await api(env, loginName, 'GET', path);
  expect([403, 404], `API GET ${path} pour ${loginName}`).toContain(r.status);
}

/** Constat de limite du banc : ce que le scénario ne peut pas jouer et pourquoi (repris au rapport). */
export function partial(cu: string, text: string): void {
  finding(cu, `partiel : ${text}`);
}

export async function snap(page: Page, cu: string, step: string): Promise<void> {
  await shot(page, cu, step);
}

export const ids = () => {
  const s = state();
  return {
    operatorA: s.operatorA!.id,
    operatorB: s.operatorB!.id,
    organizerA: s.organizerA!.id,
    organizerB: s.organizerB!.id,
    closedEvent: s.eventId!,
    closedEventName: s.eventName!,
    liveEvent: s.facts.liveEventId!,
    liveEventName: s.facts.liveEventName!,
    draftEvent: s.facts.merchantEventId!,
    foreignEvent: s.facts.foreignEventId!,
  };
};

export { account, pickCombo };

/** Invite une personne (API, jeton de `by`), active son compte du banc et lui attribue un rôle ; rend son identifiant. */
export async function invitePerson(
  by: string,
  operatorId: string,
  displayName: string,
  email: string,
  grants: Array<{ role: string; scopeType: string; scopeId: string | null }>,
): Promise<{ userId: string; login: string }> {
  const out = await api<{ login: string; user: { user_id: string } }>(
    env,
    by,
    'POST',
    `/operators/${operatorId}/staff-invitations`,
    { display_name: displayName, email },
  );
  expect(out.status, `invitation de ${email}`).toBe(201);
  await kcActivate(env, out.body.login);
  for (const g of grants) {
    const r = await api(
      env,
      by,
      'POST',
      `/operators/${operatorId}/users/${out.body.user.user_id}/role-assignments`,
      {
        role: g.role,
        scope_type: g.scopeType,
        scope_id: g.scopeId,
      },
    );
    expect(r.status, `rôle ${g.role} de ${email}`).toBeLessThan(300);
  }
  return { userId: out.body.user.user_id, login: out.body.login };
}

/**
 * Remplit le dialogue ouvert : les champs de libellé ou de nom reçoivent `text` (même texte dans chaque langue), les
 * champs de prix ou de montant reçoivent `number` ; les autres champs (facultatifs) restent vides.
 */
export async function fillAll(page: Page, text: string, number?: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  for (const box of [
    ...(await dialog.getByRole('textbox').all()),
    ...(await dialog.getByRole('spinbutton').all()),
  ]) {
    const label =
      (await box.getAttribute('aria-label')) ??
      (await box.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.textContent ?? ''));
    if (/^(Libellé|Nom)/i.test(label)) await box.fill(text);
    else if (/^Taxe/i.test(label)) await box.fill('0');
    else if (number !== undefined && /prix|montant|price/i.test(label)) await box.fill(number);
  }
}
