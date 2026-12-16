import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * Navigateur : `AUDIT_CHROMIUM` s'il est posé ; sinon, si la révision attendue par Playwright manque au poste,
 * le `chrome-headless-shell` le plus récent déjà téléchargé (aucun téléchargement, aucune dépendance nouvelle).
 */
function chromiumPath(): string | undefined {
  if (process.env.AUDIT_CHROMIUM) return process.env.AUDIT_CHROMIUM;
  const cache = join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  const shells = readdirSync(cache)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse();
  for (const d of shells) {
    for (const arch of ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell-mac-x64']) {
      const exe = join(cache, d, arch, 'chrome-headless-shell');
      if (existsSync(exe)) return exe;
    }
  }
  return undefined;
}
const executablePath = chromiumPath();

/**
 * Banc d'audit UI/UX (mission AU, WP14 et WP15) : joué en LOCAL par `tools/audit-ui/run-scenarios.sh`, jamais en CI
 * GitHub (décision du plan DM-01M9XJWHGRDQXH1Z08E03Y2MN1). Les scénarios se suivent dans l'ordre, sur une seule
 * pile, avec un seul processus : ils partagent l'état du passage.
 */
const reportDir = process.env.AUDIT_REPORT_DIR ?? 'audit-report';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['audit/cu-*.spec.ts', 'audit/mch-*.spec.ts', 'a11y/ecrans-au.spec.ts'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 15_000 },
  outputDir: `${reportDir}/traces`,
  reporter: [
    ['list'],
    ['html', { outputFolder: `${reportDir}/html`, open: 'never' }],
    ['json', { outputFile: `${reportDir}/resultats.json` }],
  ],
  use: {
    baseURL: process.env.AUDIT_BO_URL ?? 'http://localhost:3190',
    locale: 'fr-FR',
    // A11 : aucun secret (PIN, code d'activation, code d'enrôlement) ne doit survivre dans une trace, une vidéo ou une
    // capture automatique, même en cas d'échec : le banc n'en produit aucune. Les captures sont nommées, prises
    // à la main (`shot`) et jamais sur un écran qui affiche un secret.
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: executablePath ? { executablePath } : {},
      },
    },
  ],
});
