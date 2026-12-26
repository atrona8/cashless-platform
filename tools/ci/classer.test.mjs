// Limites du classement de la CI (ADR-329, OP-N296) : ce test échoue si la liste blanche s'élargit, si un push sur
// main peut échapper à la CI complète, ou si les suites qui lisent la doc ne sont plus choisies.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';
import { complet, estLeger, horsLigne, lecteursDoc, LEGER } from './classer.mjs';

test('liste blanche figée (élargir = décision du porteur, ADR et ce test)', () => {
  assert.deepEqual(
    [...LEGER],
    ['apps/back-office/', 'docs/', 'kitty-specs/', 'tools/demo-back-office/'],
  );
});

test('push sur main : toujours complète', () => {
  assert.equal(
    complet({ evenement: 'push', ref: 'refs/heads/main', fichiers: ['docs/a.md'] }),
    true,
  );
});

test('diff vide ou absent : complète', () => {
  assert.equal(complet({ evenement: 'pull_request', ref: '', fichiers: [] }), true);
  assert.equal(complet({ evenement: 'pull_request', ref: '', fichiers: undefined }), true);
});

test('back-office, doc et .md de la racine seuls : job court', () => {
  const fichiers = [
    'apps/back-office/src/x.tsx',
    'docs/POINTS_OUVERTS.md',
    'PRD.md',
    'kitty-specs/m/spec.md',
  ];
  assert.equal(complet({ evenement: 'pull_request', ref: '', fichiers }), false);
});

test('un seul fichier hors liste blanche : complète', () => {
  for (const f of [
    'apps/api/src/main.ts',
    'packages/ledger-sql/post-roles.sql',
    'packages/contracts/openapi.yaml',
    'apps/gateway/src/x.ts',
    'tools/contract-stability/contract-baseline.json',
    'tools/ci/classer.mjs',
    '.github/workflows/ledger-tests.yml',
    'package.json',
    'package-lock.json',
    'docs/../apps/api/x.ts',
    'apps/back-office-bis/x.ts',
    'sous/README.md',
  ])
    assert.equal(
      complet({ evenement: 'pull_request', ref: '', fichiers: ['docs/a.md', f] }),
      true,
      f,
    );
});

test('estLeger refuse un chemin qui ressemble à un préfixe', () => {
  assert.equal(estLeger('apps/back-office'), false);
  assert.equal(estLeger('docsx/a.md'), false);
});

test('suites qui lisent la doc : consignation de l’API et des outils de contrat choisies', () => {
  const api = lecteursDoc('api');
  assert.ok(
    api.includes('test/integration/invariants-cloture/consignation.spec.ts'),
    api.join('\n'),
  );
  assert.ok(api.length >= 10);
  const tools = lecteursDoc('tools');
  assert.ok(
    tools.includes('tools/contract-stability/check-baseline-decision.test.mjs'),
    tools.join('\n'),
  );
});

// Allègement du 10/12/2026 (ADR-344) : la mesure de capacité des instantanés (14 min) ne tourne plus sur toute PR.
test('mesure de capacité hors ligne : main, diff vide, chemins hors ligne ou instantanés, workflow', () => {
  assert.equal(
    horsLigne({ evenement: 'push', ref: 'refs/heads/main', fichiers: ['README.md'] }),
    true,
  );
  assert.equal(horsLigne({ evenement: 'pull_request', ref: '', fichiers: [] }), true);
  assert.equal(horsLigne({ evenement: 'pull_request', ref: '', fichiers: undefined }), true);
  for (const f of [
    'apps/api/src/offline/batches.service.ts',
    'apps/api/src/snapshots/snapshot-content.worker.ts',
    'packages/ledger-sql/tests/tests_offline_snapshot_source_no_stats.sql',
    '.github/workflows/ledger-tests.yml',
  ])
    assert.equal(horsLigne({ evenement: 'pull_request', ref: '', fichiers: [f] }), true, f);
});

test('mesure de capacité hors ligne : une migration compte si elle parle du hors ligne', () => {
  const pr = {
    evenement: 'pull_request',
    ref: '',
    fichiers: ['packages/ledger-sql/migrations/0999_x.sql'],
  };
  assert.equal(
    horsLigne(pr, () => 'CREATE OR REPLACE FUNCTION offline_snapshot_source_rows'),
    true,
  );
  assert.equal(
    horsLigne(pr, () => 'CREATE TABLE staff_notification (id uuid)'),
    false,
  );
});

test('mesure de capacité hors ligne : sautée sur une PR du back-office ou de l’API hors hors-ligne', () => {
  const fichiers = ['apps/back-office/app/page.tsx', 'apps/api/src/http/language.ts', 'docs/x.md'];
  assert.equal(
    horsLigne({ evenement: 'pull_request', ref: '', fichiers }, () => ''),
    false,
  );
});

test('failles connues des dépendances de production : contrôlées dans les deux jobs (ADR-395)', () => {
  const workflow = readFileSync(
    new URL('../../.github/workflows/ledger-tests.yml', import.meta.url),
    'utf8',
  );
  for (const nom of ['leger', 'ledger']) {
    const job = workflow.split(/^ {2}(?=[a-z-]+:$)/m).find((j) => j.startsWith(`${nom}:`));
    assert.match(job ?? '', /^ +run: npm audit --omit=dev --audit-level=high$/m, nom);
  }
});

// Schéma consolidé (ADR-400) : le fichier produit et ses sources déclenchent la CI complète,
// seule à le contrôler.
test('schéma consolidé : un changement du fichier ou d’une source lance son contrôle', () => {
  for (const f of [
    'packages/ledger-sql/schema_consolide.sql',
    'packages/ledger-sql/migrations/0999_x.sql',
    'packages/ledger-sql/roles.sql',
    'packages/ledger-sql/post-roles.sql',
    'packages/ledger-sql/scripts/check-schema.sh',
  ])
    assert.equal(complet({ evenement: 'pull_request', ref: '', fichiers: [f] }), true, f);
  const workflow = readFileSync(
    new URL('../../.github/workflows/ledger-tests.yml', import.meta.url),
    'utf8',
  );
  const job = workflow.split(/^ {2}(?=[a-z-]+:$)/m).find((j) => j.startsWith('ledger:'));
  // Après les migrations, sans condition ni tolérance d'échec ; jamais l'option qui réécrit.
  const etape = [
    '      - name: Schéma consolidé à jour',
    '        run: npm run check:schema -w @cashless/ledger-sql',
    '',
    '',
  ].join('\n');
  const migrations = (job ?? '').indexOf('- name: Base par les migrations');
  assert.ok(migrations >= 0 && (job ?? '').indexOf(etape) > migrations, job);
});
