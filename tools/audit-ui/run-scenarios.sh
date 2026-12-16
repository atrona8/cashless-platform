#!/usr/bin/env bash
# Banc d'audit UI/UX (mission AU, WP14) : monte une pile LOCALE DÉDIÉE, sème deux comptes par rôle et joue les
# scénarios Playwright (apps/back-office/e2e/audit). Développement seulement, jamais en CI GitHub (décision du plan).
#
#   bash tools/audit-ui/run-scenarios.sh                  # tous les scénarios
#   bash tools/audit-ui/run-scenarios.sh --only CU-07     # un scénario (ou MCH-08), motif de nom de fichier
#   bash tools/audit-ui/run-scenarios.sh --keep           # laisse la pile en marche (arrêt : --stop)
#   bash tools/audit-ui/run-scenarios.sh --a11y           # ajoute e2e/a11y/ecrans-au.spec.ts (WP15)
#   bash tools/audit-ui/run-scenarios.sh --report <dossier>   # rapport HTML + JSON + captures (défaut : .run/rapport)
#   bash tools/audit-ui/run-scenarios.sh --no-build       # réutilise apps/api/dist et apps/back-office/.next
#
# Ce que le script monte (tout est à lui, rien n'est partagé) :
#   - base PostgreSQL `cashless_audit_ui` (AUDIT_DB) recréée, dans le conteneur cashless-platform-pg17 existant ;
#   - Keycloak DÉDIÉ : conteneur `cashless-audit-keycloak`, port 8280, royaume copié de tools/keycloak (port du
#     back-office réécrit, courrier du banc ajouté) ;
#   - récepteur de courrier du banc (port 2525) : les invitations de Keycloak y arrivent, aucune ne sort ;
#   - API (port 3090), processus vendor-pin (3093), back-office compilé (3190).
# Il ne touche JAMAIS au Keycloak du porteur (exports/keycloak, port 8180), à l'API partagée (ngrok, port 80), au
# back-office du porteur (3100) ni à une autre base ; il n'utilise AUCUN `pkill` : chaque processus lancé est arrêté
# par son PID (ou par le PID qui écoute SON port), le conteneur par son nom.
# Faux de banc (comptes d'identité, courrier) : refusés hors développement (NODE_ENV), le script refuse la production.
set -euo pipefail

ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
RUN="$ICI/.run"

KC_PORT="${AUDIT_KC_PORT:-8280}"
API_PORT="${AUDIT_API_PORT:-3090}"
PIN_PORT="${AUDIT_PIN_PORT:-3093}"
BO_PORT="${AUDIT_BO_PORT:-3190}"
MAIL_PORT="${AUDIT_MAIL_PORT:-2525}"
KC_CONTAINER="${AUDIT_KC_CONTAINER:-cashless-audit-keycloak}"
DB="${AUDIT_DB:-cashless_audit_ui}"
PG_CONTAINER="${AUDIT_PG_CONTAINER:-cashless-platform-pg17}"

# Garde-fous AVANT toute action : liste d'autorisation des bases, conteneur, ports du porteur, production.
# shellcheck source=/dev/null
source "$ICI/guards.sh"
audit_guards || exit 1
mkdir -p "$RUN/mail"
printf '*\n' >"$RUN/.gitignore"

ONLY=""; KEEP=0; STOP=0; A11Y=0; BUILD=1
REPORT="${AUDIT_REPORT_DIR:-$RUN/rapport}"
while [ $# -gt 0 ]; do
  case "$1" in
    --only) ONLY="$2"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --stop) STOP=1; shift ;;
    --a11y) A11Y=1; shift ;;
    --no-build) BUILD=0; shift ;;
    --report) REPORT="$2"; shift 2 ;;
    *) echo "Option inconnue : $1" >&2; exit 2 ;;
  esac
done

pid_du_port() { lsof -ti "tcp:$1" -sTCP:LISTEN 2>/dev/null | head -1 || true; }
arreter_pile() {
  # Arrêt de CE QUE LE SCRIPT A LANCÉ : PID gardés, puis PID qui écoute nos ports ; aucun pkill.
  for f in api vendor-pin bo mail; do
    [ -f "$RUN/$f.pid" ] && kill "$(cat "$RUN/$f.pid")" 2>/dev/null || true
    rm -f "$RUN/$f.pid"
  done
  for p in "$BO_PORT" "$API_PORT" "$PIN_PORT" "$MAIL_PORT"; do
    pid="$(pid_du_port "$p")"; [ -n "$pid" ] && kill "$pid" 2>/dev/null || true
  done
  docker rm -f "$KC_CONTAINER" >/dev/null 2>&1 || true
}
if [ "$STOP" = 1 ]; then arreter_pile; echo "Pile du banc arrêtée."; exit 0; fi
if [ "$KEEP" = 0 ]; then trap arreter_pile EXIT; fi

for p in "$KC_PORT" "$API_PORT" "$PIN_PORT" "$BO_PORT" "$MAIL_PORT"; do
  if [ -n "$(pid_du_port "$p")" ]; then
    echo "Le port $p est occupé : pile précédente (bash tools/audit-ui/run-scenarios.sh --stop) ou autre programme." >&2
    exit 1
  fi
done

# 1. Docker et PostgreSQL.
docker info >/dev/null 2>&1 || { echo "Docker arrêté (colima start)." >&2; exit 1; }
docker ps --format '{{.Names}}' | grep -qx "$PG_CONTAINER" || { echo "Conteneur $PG_CONTAINER absent : arrêt." >&2; exit 1; }
docker rm -f "$KC_CONTAINER" >/dev/null 2>&1 || true

# 2. Secrets du passage : variables du script, jamais écrits dans le dépôt.
: "${AUDIT_PASSWORD:=$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)Aa1}"
: "${AUDIT_KC_ADMIN_PASSWORD:=$(openssl rand -base64 18 | tr -d '/+=' | cut -c1-20)}"
KC_BO_SECRET="$(openssl rand -hex 16)"
KC_STAFF_SECRET="$(openssl rand -hex 16)"
export AUDIT_PASSWORD AUDIT_KC_ADMIN_PASSWORD
export AUDIT_PASS="${AUDIT_PASS:-p$(date +%m%d%H%M | tr -d '\n')}"
export AUDIT_RUN_DIR="$RUN" AUDIT_REPORT_DIR="$REPORT"
export AUDIT_BO_URL="http://localhost:$BO_PORT" AUDIT_API_URL="http://localhost:$API_PORT/v1"
export AUDIT_KC_URL="http://localhost:$KC_PORT" AUDIT_MAIL_DIR="$RUN/mail"
export AUDIT_DB_OWNER_URL="postgres://postgres@127.0.0.1:5433/$DB"
rm -f "$RUN/state.json"; rm -rf "$RUN/mail"; mkdir -p "$RUN/mail" "$REPORT"
cd "$RACINE"

# 3. Base dédiée, recréée.
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE="$DB"
echo "Base $DB recréée…"
bash packages/ledger-sql/scripts/reset-db.sh >"$RUN/reset-db.log" 2>&1 || { echo "reset-db en échec : $RUN/reset-db.log" >&2; exit 1; }
# shellcheck source=/dev/null
source tools/dev-db/env.sh
export NODE_ENV=development

# 4. Keycloak dédié (royaume copié, hors dépôt) et récepteur de courrier.
node tools/audit-ui/prepare-realm.mjs tools/keycloak/realm-cashless.json "$RUN/realm.json" "$BO_PORT" host.docker.internal "$MAIL_PORT"
(nohup node tools/audit-ui/mail-sink.mjs "$RUN/mail" "$MAIL_PORT" >"$RUN/mail.log" 2>&1 & echo $! >"$RUN/mail.pid")
docker run -d --name "$KC_CONTAINER" -p "127.0.0.1:$KC_PORT:$KC_PORT" --add-host host.docker.internal:host-gateway \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD="$AUDIT_KC_ADMIN_PASSWORD" \
  -e KC_HOSTNAME="http://localhost:$KC_PORT" -e KC_HEALTH_ENABLED=true \
  -e CASHLESS_BO_CLIENT_SECRET="$KC_BO_SECRET" -e CASHLESS_DEMO_PASSWORD="$AUDIT_PASSWORD" \
  -e CASHLESS_STAFF_ADMIN_CLIENT_SECRET="$KC_STAFF_SECRET" \
  -v "$RUN/realm.json:/opt/keycloak/data/import/realm-cashless.json:ro" \
  -v "$RACINE/tools/keycloak/themes/cashless:/opt/keycloak/themes/cashless:ro" \
  quay.io/keycloak/keycloak:26.8.2 start-dev --import-realm --http-port="$KC_PORT" >/dev/null
ISSUER="http://localhost:$KC_PORT/realms/cashless"
# Sonde bornée (curl rejoue jusqu'à 90 s ; pas de sleep aveugle).
curl -fsS -o /dev/null --retry 45 --retry-all-errors --retry-delay 2 --max-time 5 "$ISSUER/.well-known/openid-configuration" \
  || { echo "Keycloak du banc ne répond pas : docker logs $KC_CONTAINER" >&2; exit 1; }

# 5. API et processus vendor-pin (code du checkout courant).
if [ "$BUILD" = 1 ]; then
  echo "Compilation de l'API…"
  npm run build -w @cashless/api >"$RUN/api-build.log" 2>&1 || { echo "Compilation API en échec : $RUN/api-build.log" >&2; exit 1; }
fi
export OIDC_ISSUER="$ISSUER" OIDC_AUDIENCE=cashless-api OIDC_JWKS_URI="$ISSUER/protocol/openid-connect/certs"
export IDENTITY_ADMIN=real IDENTITY_ADMIN_CLIENT_ID=cashless-staff-admin IDENTITY_ADMIN_CLIENT_SECRET="$KC_STAFF_SECRET"
export VENDOR_PIN_URL="http://127.0.0.1:$PIN_PORT" VENDOR_PIN_PORT="$PIN_PORT"
(cd apps/api && PORT="$API_PORT" TRUST_PROXY_HOPS=0 nohup node --require tsx/cjs dist/main.js >"$RUN/api.log" 2>&1 & echo $! >"$RUN/api.pid")
(cd apps/api && nohup node --require tsx/cjs dist/main.vendor-pin.js >"$RUN/vendor-pin.log" 2>&1 & echo $! >"$RUN/vendor-pin.pid")
curl -fsS -o /dev/null --retry 30 --retry-all-errors --retry-delay 2 --max-time 3 "http://127.0.0.1:$API_PORT/v1/health" \
  || { echo "L'API du banc ne répond pas : $RUN/api.log" >&2; exit 1; }

# 6. Back-office compilé (BO_ENV=development, sessions en mémoire : refusé en production).
(
  cd apps/back-office
  unset NODE_ENV
  export BO_ENV=development BO_PUBLIC_URL="http://localhost:$BO_PORT" BO_API_BASE_URL="http://localhost:$API_PORT/v1"
  export BO_OIDC_ISSUER="$ISSUER" BO_OIDC_CLIENT_ID=cashless-back-office BO_OIDC_CLIENT_SECRET="$KC_BO_SECRET"
  export BO_SESSION_IDLE_MINUTES=60 BO_SESSION_STORE=memory
  if [ "$BUILD" = 1 ]; then
    echo "Compilation du back-office…"
    rm -rf .next
    npx next build >"$RUN/bo-build.log" 2>&1 || { echo "Compilation BO en échec : $RUN/bo-build.log" >&2; exit 1; }
  fi
  nohup npx next start -p "$BO_PORT" >"$RUN/bo.log" 2>&1 &
  echo $! >"$RUN/bo.pid"
)
curl -s -o /dev/null --retry 30 --retry-all-errors --retry-delay 2 --max-time 5 "http://localhost:$BO_PORT/fr/login" \
  || { echo "Le back-office du banc ne répond pas : $RUN/bo.log" >&2; exit 1; }

# 7. Semis (par l'API ; seul amorçage direct : la première personne de la plateforme) puis scénarios.
cd apps/back-office
echo "Semis (passage $AUDIT_PASS)…"
npx tsx e2e/audit/seed.ts base

ARGS=(-c playwright.audit.config.ts)
if [ -n "$ONLY" ]; then
  ARGS+=("$(printf '%s' "$ONLY" | tr 'A-Z' 'a-z')")
elif [ "$A11Y" = 0 ]; then
  ARGS+=(audit/)
fi
echo "Scénarios… (rapport : $REPORT)"
set +e
npx playwright test "${ARGS[@]}"
CODE=$?
set -e
echo "Rapport HTML : $REPORT/html/index.html ; JSON : $REPORT/resultats.json ; captures : $REPORT/captures"
if [ "$KEEP" = 1 ]; then
  echo "Pile laissée en marche (BO http://localhost:$BO_PORT). Arrêt : bash tools/audit-ui/run-scenarios.sh --stop"
fi
exit "$CODE"
