// Limites du classement de la CI (ADR-329, OP-N296) : ce test échoue si la liste blanche s'élargit, si un push sur
// main peut échapper à la CI complète, ou si les suites qui lisent la doc ne sont plus choisies.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { complet, estLeger, lecteursDoc, LEGER } from './classer.mjs';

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
