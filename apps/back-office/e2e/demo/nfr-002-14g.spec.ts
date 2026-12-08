// NFR-002 de la 14g : temps d'affichage des écrans complétés, mesuré contre l'API partagée et Keycloak.
// Temps = de la navigation jusqu'au repos du réseau (toutes les lectures des cartes rendues) et à l'élément témoin
// visible. 20 passages par écran après un passage de chauffe ; p95 par la méthode du rang supérieur.
// Lancer : BO_E2E_PASSWORD_ORGA_DEMO=… BO_E2E_CHANNEL=chrome npx playwright test e2e/demo/nfr-002-14g.spec.ts
import { expect, test } from '@playwright/test';
import { DEMO, login } from './support';

test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

const PASSES = 20;
const SCREENS: Array<{ name: string; path: string; witness: string }> = [
  { name: 'ORG-03 vue d’ensemble', path: `/fr/events/${DEMO.eventA}`, witness: 'Ventes par heure' },
  { name: 'ORG-01 événements', path: '/fr/events', witness: 'Étape suivante' },
  { name: 'MCH-02 ventes', path: `/fr/sales?eventId=${DEMO.eventA}`, witness: 'Point de vente' },
  { name: 'ORG-15 anomalies', path: `/fr/anomalies?eventId=${DEMO.eventA}`, witness: 'Ouvertes' },
];

const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(0.95 * xs.length) - 1]!;

test('NFR-002 : contenu principal en moins de 2 s au p95', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await login(page, 'orga.demo', 'fr');
  const results: Record<string, { p50: number; p95: number; max: number }> = {};
  for (const s of SCREENS) {
    await page.goto(s.path, { waitUntil: 'networkidle' });
    await expect(page.getByText(s.witness).first()).toBeVisible();
    const times: number[] = [];
    for (let i = 0; i < PASSES; i += 1) {
      await page.goto('about:blank');
      const t0 = Date.now();
      await page.goto(s.path, { waitUntil: 'networkidle' });
      await expect(page.getByText(s.witness).first()).toBeVisible();
      times.push(Date.now() - t0);
    }
    const sorted = [...times].sort((a, b) => a - b);
    results[s.name] = {
      p50: sorted[Math.floor(sorted.length / 2)]!,
      p95: p95(times),
      max: sorted.at(-1)!,
    };
  }
  console.log(`NFR-002 (ms) : ${JSON.stringify(results)}`);
  for (const r of Object.values(results)) expect(r.p95).toBeLessThan(2000);
});
