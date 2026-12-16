// Test des garde-fous du banc d'audit : ne lance QUE la section de garde (guards.sh), jamais la pile.
// Usage : node --test tools/audit-ui/guards.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ici = dirname(fileURLToPath(import.meta.url));
const BASE = {
  DB: 'cashless_auwp14',
  KC_CONTAINER: 'cashless-audit-keycloak',
  KC_PORT: '8280',
  API_PORT: '3090',
  PIN_PORT: '3093',
  BO_PORT: '3190',
  MAIL_PORT: '2525',
};

function garde(surcharge) {
  const env = { PATH: process.env.PATH, ...BASE, ...surcharge };
  for (const k of Object.keys(env)) if (env[k] === undefined) delete env[k];
  const r = spawnSync('bash', ['-c', `source "${join(ici, 'guards.sh')}"; audit_guards`], {
    env,
    encoding: 'utf8',
  });
  return { code: r.status, err: r.stderr };
}

test('accepte la configuration normale et les bases autorisées', () => {
  assert.equal(garde({}).code, 0);
  assert.equal(garde({ DB: 'cashless_aurv14' }).code, 0);
  assert.equal(garde({ DB: 'cashless_audit_ui' }).code, 0);
  assert.equal(garde({ DB: 'cashless_auwp15' }).code, 0);
  assert.equal(garde({ DB: 'cashless_auwp19' }).code, 0);
});

test('refuse les bases hors liste d’autorisation', () => {
  for (const DB of [
    'cashless_test',
    'cashless_test2',
    'cashless_demo',
    'cashless_au_reprise',
    'cashless_auorch02',
    'cashless_auwp02',
    'cashless',
    'cashless_aurv14; drop database x',
    '',
  ]) {
    const r = garde({ DB });
    assert.equal(r.code, 1, `base ${JSON.stringify(DB)} doit être refusée`);
  }
});

test('refuse le conteneur Keycloak du porteur', () => {
  const r = garde({ KC_CONTAINER: 'cashless-keycloak' });
  assert.equal(r.code, 1);
  assert.match(r.err, /Keycloak du porteur/);
});

test('refuse les ports du porteur', () => {
  for (const port of ['KC_PORT', 'API_PORT', 'PIN_PORT', 'BO_PORT', 'MAIL_PORT']) {
    for (const v of ['8180', '3100', '3000', '80', '5433']) {
      assert.equal(garde({ [port]: v }).code, 1, `${port}=${v} doit être refusé`);
    }
  }
});

test('refuse la production', () => {
  assert.equal(garde({ NODE_ENV: 'production' }).code, 1);
  assert.equal(garde({ BO_ENV: 'production' }).code, 1);
  assert.equal(garde({ NODE_ENV: 'development' }).code, 0);
});

test('run-scenarios.sh appelle la garde avant toute action', () => {
  const texte = readFileSync(join(ici, 'run-scenarios.sh'), 'utf8');
  const garde = texte.indexOf('audit_guards ||');
  assert.ok(garde > 0, 'appel de audit_guards absent');
  for (const action of ['docker ', 'reset-db.sh', 'mkdir -p', 'nohup', 'npm run']) {
    const i = texte.indexOf(action, texte.indexOf('source "$ICI/guards.sh"'));
    assert.ok(i < 0 || i > garde, `« ${action} » avant la garde`);
  }
});

// WP15 : la liste d'autorisation des bases existe en deux exemplaires (guards.sh et BENCH_DB_ALLOWED de support.ts) ;
// ce test échoue si l'une est touchée sans l'autre.
test('BENCH_DB_ALLOWED (support.ts) accepte exactement les bases que guards.sh accepte', () => {
  const src = readFileSync(join(ici, '../../apps/back-office/e2e/audit/support.ts'), 'utf8');
  const m = /BENCH_DB_ALLOWED\s*=\s*\n?\s*(\/.+\/);/.exec(src);
  assert.ok(m, 'BENCH_DB_ALLOWED introuvable dans support.ts');
  const re = new RegExp(m[1].slice(1, -1));
  for (const DB of [
    'cashless_auwp14',
    'cashless_auwp15',
    'cashless_auwp19',
    'cashless_auwp20',
    'cashless_aurv14',
    'cashless_audit_ui',
    'cashless_auwp02',
    'cashless_auwp16',
    'cashless_au_reprise',
    'cashless_test',
    'cashless_demo',
    'cashless',
  ]) {
    assert.equal(re.test(DB), garde({ DB }).code === 0, `listes divergentes pour ${DB}`);
  }
});
