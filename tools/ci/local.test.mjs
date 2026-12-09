// Adaptations de la CI locale (tools/ci/local.mjs) : chacune vient d'une erreur réelle du 09/12/2026.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  basesCreees,
  dossierPsql,
  environnement,
  estMesureDeCapacite,
  propreAuRunner,
  versPoste,
} from './local.mjs';

test('les adresses du service visent le conteneur de la CI locale, jamais la base de développement (5433)', () => {
  const v = versPoste('postgres://u:p@localhost:5432/cashless_test');
  assert.match(v, /127\.0\.0\.1:55433\/cashless_test$/);
  assert.doesNotMatch(v, /:5433\//);
});

test('chaque étape reçoit le port, l’hôte et le nom du conteneur (journal lu par le canari de la passerelle)', () => {
  const env = environnement(
    { env: { DATABASE_URL_APP: 'postgres://a:b@localhost:5432/x' } },
    { env: { GATEWAY_DATABASE_URL: 'postgres://e:f@localhost:5432/g' } },
    {},
  );
  assert.equal(env.PGPORT, '55433');
  assert.equal(env.PGHOST, '127.0.0.1');
  assert.equal(env.M8_PG_CONTAINER, 'cashless-ci-local');
  // Jest borné (proche du runner à 2 cœurs) : sans limite, 19 échecs de charge le 09/12/2026.
  assert.equal(env.JEST_MAX_WORKERS, '2');
  assert.match(env.DATABASE_URL_APP, /:55433\//);
  assert.match(env.GATEWAY_DATABASE_URL, /:55433\//);
});

test('seules les étapes qui nomment le conteneur du runner sont sautées', () => {
  assert.equal(propreAuRunner({ run: 'docker exec ${{ job.services.postgres.id }} x' }), true);
  assert.equal(propreAuRunner({ run: 'npm run lint' }), false);
});

test('psql est trouvé, ou désigné par CI_LOCAL_PG_BIN', () => {
  const trouve = dossierPsql();
  assert.ok(trouve, 'aucun psql sur ce poste');
  assert.equal(dossierPsql({ CI_LOCAL_PG_BIN: trouve, PATH: '' }), trouve);
});

test('une étape rejouée repart de bases neuves : les bases qu’elle crée sont repérées', () => {
  assert.deepEqual(
    basesCreees('npm run reset-db\ncreatedb cashless_bo_test\nSKIP_LATENCY=1 npm test'),
    ['cashless_bo_test'],
  );
  assert.deepEqual(basesCreees('createdb -O edge_app cashless_gateway_ci'), [
    'cashless_gateway_ci',
  ]);
  assert.deepEqual(basesCreees('npm run lint'), []);
});

test('seule la mesure de capacité des instantanés est signalée comme dépendante de la machine', () => {
  assert.equal(
    estMesureDeCapacite({
      name: 'Latence des lots et des snapshots hors ligne, NFR-003 à NFR-005',
    }),
    true,
  );
  assert.equal(estMesureDeCapacite({ name: 'Latence du paiement, NFR-001' }), false);
  assert.equal(estMesureDeCapacite({ name: 'Lint et vérification des types' }), false);
});
