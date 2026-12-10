// NFR-005 de la 14m : ouverture des écrans nouveaux (liste ou page alimentée par une lecture), p95 sous 1 s.
// Temps = de la navigation à l'apparition du contenu attendu (première ligne du tableau, ou texte du titre quand
// l'écran n'a pas de tableau). 20 ouvertures par écran après une ouverture de chauffe ; p95 par la méthode du rang
// supérieur. Ligne `LATENCE-14M` écrite dans la sortie. Données : `tools/demo-data/seed-14m-demo.ts`.
// Lancer (démo compilée, jamais le serveur de développement) :
//   BO_E2E_PASSWORD_PRESTA_DEMO=… BO_E2E_PASSWORD_SUPERVISEUR_DEMO=… BO_E2E_PASSWORD_PLATEFORME_DEMO=… \
//   BO_E2E_CHANNEL=chrome npx playwright test e2e/demo/nfr-005-14m.spec.ts
import { expect, test, type Page } from '@playwright/test';
import { DEMO, login, type Staff } from './support';

test.use({ channel: process.env.BO_E2E_CHANNEL || undefined });

const PASSES = 20;
interface Opening {
  staff: Staff;
  name: string;
  path: string;
  /** Élément dont l'apparition marque la fin de l'ouverture. */
  ready: (page: Page) => ReturnType<Page['locator']>;
}
const firstRow = (page: Page) => page.locator('tbody tr').first();

const OPENINGS: Opening[] = [
  {
    staff: 'superviseur.demo',
    name: 'demandes d’annulation (SUP-08)',
    path: `/fr/events/${DEMO.eventA}/sale-reversal-requests`,
    ready: firstRow,
  },
  {
    staff: 'presta.demo',
    name: 'portefeuilles bloqués (OPE-14)',
    path: '/fr/operator/blocked-wallets',
    ready: firstRow,
  },
  {
    // Les rappels de clôture vont aux administrateurs de l'organisateur (seed-14m-demo) : pas au superviseur.
    staff: 'orga.demo',
    name: 'notifications (COM-08)',
    path: '/fr/notifications',
    ready: (page) => page.locator('main li').first(),
  },
  {
    staff: 'plateforme.demo',
    name: 'identité et compte SMS (PLT-09)',
    path: '/fr/platform/identity',
    ready: (page) => page.getByText('Compte SMS par prestataire').first(),
  },
];

const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(0.95 * xs.length) - 1]!;

async function open(page: Page, o: Opening): Promise<number> {
  await page.goto('about:blank');
  const t0 = Date.now();
  await page.goto(o.path);
  await o.ready(page).waitFor({ state: 'visible', timeout: 20_000 });
  return Date.now() - t0;
}

for (const o of OPENINGS) {
  test(`NFR-005 : ${o.name} en moins de 1 s au p95`, async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await login(page, o.staff, 'fr');
    await open(page, o); // chauffe
    const times: number[] = [];
    for (let i = 0; i < PASSES; i += 1) times.push(await open(page, o));
    const sorted = [...times].sort((a, b) => a - b);
    console.log(
      `LATENCE-14M ${o.name} : p50 ${sorted[Math.floor(sorted.length / 2)]} ms, p95 ${p95(times)} ms, max ${sorted.at(-1)} ms (${PASSES} ouvertures)`,
    );
    expect(p95(times)).toBeLessThan(1000);
  });
}
