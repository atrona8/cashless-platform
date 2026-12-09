// NFR-002 de la 14k : ouverture d'une liste alimentée par une lecture (personnes, événements), p95 sous 1 s.
// Temps = de la navigation à la première ligne du tableau visible. 20 ouvertures par liste après une ouverture de
// chauffe ; p95 par la méthode du rang supérieur. Ligne `LATENCE-LISTE` écrite dans la sortie.
// Lancer : BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_PASSWORD_ORGA_DEMO=… BO_E2E_CHANNEL=chrome \
//   npx playwright test e2e/demo/nfr-002-14k.spec.ts
import { expect, test, type Page } from '@playwright/test';
import { login, type Staff } from './support';

test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

const PASSES = 20;
const LISTS: Array<{ staff: Staff; name: string; path: string }> = [
  { staff: 'presta.demo', name: 'personnes (OPE-13)', path: '/fr/operator/admins' },
  { staff: 'orga.demo', name: 'événements (ORG-01)', path: '/fr/events' },
];

const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(0.95 * xs.length) - 1]!;

async function open(page: Page, path: string): Promise<number> {
  await page.goto('about:blank');
  const t0 = Date.now();
  await page.goto(path);
  await page.locator('tbody tr').first().waitFor({ state: 'visible', timeout: 20_000 });
  return Date.now() - t0;
}

for (const l of LISTS) {
  test(`NFR-002 : liste ${l.name} en moins de 1 s au p95`, async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await login(page, l.staff, 'fr');
    await open(page, l.path); // chauffe
    const times: number[] = [];
    for (let i = 0; i < PASSES; i += 1) times.push(await open(page, l.path));
    const sorted = [...times].sort((a, b) => a - b);
    console.log(
      `LATENCE-LISTE ${l.name} : p50 ${sorted[Math.floor(sorted.length / 2)]} ms, p95 ${p95(times)} ms, max ${sorted.at(-1)} ms (${PASSES} ouvertures)`,
    );
    expect(p95(times)).toBeLessThan(1000);
  });
}
