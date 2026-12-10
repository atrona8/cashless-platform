#!/usr/bin/env bash
# Démarre le back-office de démonstration sur le code du checkout courant (développement seulement).
#
#   bash tools/demo-back-office/demarrer.sh            # base gardée si elle existe déjà
#   REINIT_DB=1 bash tools/demo-back-office/demarrer.sh  # base de démo effacée, recréée et remplie
#   bash tools/demo-back-office/arreter.sh             # arrêt de l'API et du back-office (par PID)
#
# Ce que le script monte :
#   - PostgreSQL de test (conteneur cashless-platform-pg17, 127.0.0.1:5433), base `cashless_demo` ;
#   - Keycloak (conteneur cashless-keycloak, http://localhost:8180, royaume `cashless`) ;
#   - API du checkout sur http://localhost:3000 (compilée, `dist/main.js`) ;
#   - back-office compilé sur http://localhost:3100 (`next build` puis `next start`, sessions en mémoire).
#
# Il ne touche JAMAIS à l'API partagée (exports/cashless-api-main, port 80, base 5434, ngrok) ni à `cashless_test`.
# Les données de démonstration sont celles de tools/demo-data (gardes `seed-guard.ts`, `seed-14i-guard.ts` et `seed-14m-guard.ts` :
# refus en production). Comptes : voir exports/keycloak/README.md.
set -euo pipefail

ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
LOGS="$ICI/.logs"
API_PORT="${API_PORT:-3000}"
BO_PORT="${BO_PORT:-3100}"
mkdir -p "$LOGS"
cd "$RACINE"

if [ "${NODE_ENV:-}" = production ]; then
  echo "Refusé : démonstration seulement, jamais avec NODE_ENV=production." >&2
  exit 1
fi

port_occupe() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
for p in "$API_PORT" "$BO_PORT"; do
  if port_occupe "$p"; then
    echo "Le port $p est déjà occupé : lancer d'abord bash tools/demo-back-office/arreter.sh (ou libérer le port)." >&2
    exit 1
  fi
done

# 1. Docker (colima) et conteneurs.
if ! docker info >/dev/null 2>&1; then
  echo "Docker arrêté : colima start --memory 3"
  colima start --memory 3
fi
docker start cashless-platform-pg17 cashless-keycloak >/dev/null
for _ in $(seq 1 60); do
  docker exec cashless-platform-pg17 pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 2
done
docker exec cashless-platform-pg17 pg_isready -U postgres >/dev/null || { echo "PostgreSQL ne répond pas." >&2; exit 1; }

export OIDC_ISSUER=http://localhost:8180/realms/cashless
export OIDC_AUDIENCE=cashless-api
export OIDC_JWKS_URI="$OIDC_ISSUER/protocol/openid-connect/certs"
for _ in $(seq 1 60); do
  curl -fsS --max-time 3 "$OIDC_ISSUER/.well-known/openid-configuration" >/dev/null 2>&1 && break
  sleep 2
done
curl -fsS --max-time 3 "$OIDC_ISSUER/.well-known/openid-configuration" >/dev/null \
  || { echo "Keycloak ne répond pas ($OIDC_ISSUER) : docker logs cashless-keycloak" >&2; exit 1; }

# 2. Base de démo : toutes les URL de base visent cashless_demo (tools/dev-db/env.sh les déduit de PGDATABASE).
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=cashless_demo
# shellcheck source=/dev/null
source tools/dev-db/env.sh
export NODE_ENV=development

base_existe() {
  docker exec cashless-platform-pg17 psql -U postgres -Atc \
    "SELECT 1 FROM pg_database WHERE datname = 'cashless_demo'" | grep -q 1
}
SEMER=0
if [ "${REINIT_DB:-0}" = 1 ]; then
  echo "REINIT_DB=1 : base cashless_demo effacée puis recréée."
  docker exec cashless-platform-pg17 dropdb -U postgres --if-exists cashless_demo
fi
if ! base_existe; then
  docker exec cashless-platform-pg17 createdb -U postgres cashless_demo
  SEMER=1
fi
echo "Migrations…"
npm run --silent migrate -w @cashless/ledger-sql >"$LOGS/migrate.log" 2>&1 \
  || { echo "Migrations en échec : $LOGS/migrate.log" >&2; exit 1; }
if [ "$SEMER" = 1 ]; then
  echo "Données de démonstration…"
  {
    npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-demo.ts
    npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts
    node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-backoffice-demo.ts
    node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-platform-demo.ts
    node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-14i-demo.ts
    node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-14m-demo.ts
  } >"$LOGS/seed.log" 2>&1 || { echo "Semis en échec : $LOGS/seed.log" >&2; exit 1; }
fi

# 3. API du checkout.
echo "Compilation de l'API…"
npm run build -w @cashless/api >"$LOGS/api-build.log" 2>&1 \
  || { echo "Compilation de l'API en échec : $LOGS/api-build.log" >&2; exit 1; }
(cd apps/api && PORT="$API_PORT" TRUST_PROXY_HOPS=0 nohup node --require tsx/cjs dist/main.js \
  >"$LOGS/api.log" 2>&1 & echo $! >"$LOGS/api.pid")
for _ in $(seq 1 45); do
  curl -fsS --max-time 2 "http://127.0.0.1:$API_PORT/v1/health" >/dev/null 2>&1 && break
  sleep 2
done
curl -fsS --max-time 2 "http://127.0.0.1:$API_PORT/v1/health" >/dev/null \
  || { echo "L'API ne répond pas : $LOGS/api.log" >&2; exit 1; }

# 4. Back-office compilé (un build pendant un `next dev` du même dossier échoue : l'arrêter avant).
# `next build` échoue avec NODE_ENV=development (erreur « /_error: /404 ») : Next pose lui-même NODE_ENV pour
# build et start ; le mode du back-office vient de BO_ENV (.env.local).
unset NODE_ENV
echo "Compilation du back-office…"
export BO_API_BASE_URL="http://localhost:$API_PORT/v1"
(cd apps/back-office && rm -rf .next && npx next build >"$LOGS/bo-build.log" 2>&1) \
  || { echo "Compilation du back-office en échec : $LOGS/bo-build.log" >&2; exit 1; }
(cd apps/back-office && BO_SESSION_STORE=memory nohup npx next start -p "$BO_PORT" \
  >"$LOGS/bo.log" 2>&1 & echo $! >"$LOGS/bo.pid")
for _ in $(seq 1 30); do
  curl -s -o /dev/null --max-time 2 "http://localhost:$BO_PORT/" && break
  sleep 1
done

echo
echo "Back-office : http://localhost:$BO_PORT   (API : http://localhost:$API_PORT, base cashless_demo)"
echo "Comptes de démonstration : exports/keycloak/README.md ; journaux : $LOGS"
echo "Arrêt : bash tools/demo-back-office/arreter.sh"
