#!/usr/bin/env bash
# Démarre TOUTE la démonstration publique par ngrok (développement seulement), en une commande :
#
#   bash tools/demo-back-office/demarrer-ngrok.sh               # PSP Stripe et Wave réels (ADR-345), base cashless_demo
#   PSP=simules bash tools/demo-back-office/demarrer-ngrok.sh   # tous les PSP simulés
#   BO_REF=origin/main bash tools/demo-back-office/demarrer-ngrok.sh  # back-office repositionné et recompilé
#   BO_REBUILD=1 bash tools/demo-back-office/demarrer-ngrok.sh  # back-office recompilé sans changer de version
#   bash tools/demo-back-office/arreter-ngrok.sh                # arrêt (par PID, jamais de pkill)
#
# Montage (un seul domaine ngrok, compte gratuit) :
#   Internet -> ngrok -> relais 127.0.0.1:8088 (exports/cashless-api-main/relais-public.mjs)
#     /v1, /docs                  -> API partagée, port 80 (exports/cashless-api-main, base cashless_demo sur 5435)
#     /realms/cashless, /resources -> Keycloak permanent (conteneur cashless-keycloak, 8180)
#     le reste                    -> back-office compilé, port 3100 (worktree .worktrees/bo-demo)
#
# Prérequis du poste (hors dépôt) : exports/cashless-api-main (API partagée et relais), exports/keycloak,
# .worktrees/bo-demo (node_modules en liens vers le checkout principal), ngrok avec son jeton, et pour les PSP réels
# ~/.cashless-secrets/{coffre-psp,keycloak-staff-admin-secret}. Le client Keycloak `cashless-back-office` doit
# accepter <domaine ngrok>/auth/callback et <domaine ngrok>/<langue>/login (déjà fait pour le domaine fixe du poste).
# Les données ne sont jamais effacées ni réécrites (DEMO_DATA=0). Le conteneur Keycloak n'est jamais recréé.
set -euo pipefail

ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
API_DIR="${API_DIR:-$RACINE/exports/cashless-api-main}"
BO_DIR="${BO_DIR:-$RACINE/.worktrees/bo-demo}"
LOGS="$ICI/.logs"
RELAIS_PORT=8088
BO_PORT=3100
API_PORT=80
mkdir -p "$LOGS"

if [ "${NODE_ENV:-}" = production ]; then
  echo "Refusé : démonstration seulement, jamais avec NODE_ENV=production." >&2
  exit 1
fi
for f in "$API_DIR/demarrer-local.sh" "$API_DIR/relais-public.mjs" "$BO_DIR/apps/back-office/package.json"; do
  [ -e "$f" ] || { echo "Introuvable : $f (prérequis du poste, voir l'en-tête du script)." >&2; exit 1; }
done
command -v ngrok >/dev/null 2>&1 || { echo "ngrok est introuvable." >&2; exit 1; }

port_occupe() { lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; }
for p in "$RELAIS_PORT" "$BO_PORT"; do
  if port_occupe "$p"; then
    echo "Le port $p est déjà occupé : bash tools/demo-back-office/arreter-ngrok.sh (ou arreter.sh), puis relancer." >&2
    exit 1
  fi
done

# Lance une commande détachée (nouvelle session : survit au terminal et au garde de durée des agents ; groupe de
# processus = PID, arrêté en bloc par arreter-ngrok.sh).
detacher() {
  local nom="$1"
  shift
  nohup perl -MPOSIX -e 'POSIX::setsid(); exec @ARGV or die "exec: $!"' "$@" >>"$LOGS/$nom.log" 2>&1 &
  echo $! >"$LOGS/$nom.pid"
}
tunnels() { curl -fsS --max-time 3 http://127.0.0.1:4040/api/tunnels 2>/dev/null || true; }
url_tunnel() { tunnels | grep -o '"public_url":"https[^"]*"' | head -n1 | cut -d'"' -f4 || true; }

# 1. Docker (colima) et conteneurs : base de démo réaliste (5435) et Keycloak permanent.
if ! docker info >/dev/null 2>&1; then
  echo "Docker arrêté : colima start --memory 3"
  colima start --memory 3
fi
docker start cashless-activite-pg cashless-keycloak >/dev/null
for _ in $(seq 1 60); do
  docker exec cashless-activite-pg pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 2
done
docker exec cashless-activite-pg pg_isready -U postgres >/dev/null \
  || { echo "La base cashless_demo (cashless-activite-pg) ne répond pas." >&2; exit 1; }

# 2. Tunnel ngrok vers le relais (8088). Un tunnel laissé sur le port 80 par demarrer-local.sh est arrêté par son PID.
if [ -n "$(url_tunnel)" ] && ! tunnels | grep -q "localhost:$RELAIS_PORT\|127.0.0.1:$RELAIS_PORT"; then
  ANCIEN="$(cat "$API_DIR/.logs/ngrok.pid" 2>/dev/null || true)"
  if [ -n "$ANCIEN" ] && ps -o command= -p "$ANCIEN" 2>/dev/null | grep -q 'ngrok http'; then
    echo "Tunnel ngrok de l'API (port $API_PORT) arrêté pour le repointer sur le relais."
    kill "$ANCIEN"
    rm -f "$API_DIR/.logs/ngrok.pid"
    for _ in $(seq 1 20); do [ -z "$(url_tunnel)" ] && break; sleep 0.5; done
  else
    echo "Un tunnel ngrok d'origine inconnue est ouvert (http://127.0.0.1:4040) : l'arrêter puis relancer." >&2
    exit 1
  fi
fi
if [ -z "$(url_tunnel)" ]; then
  detacher ngrok ngrok http "$RELAIS_PORT" --log=stdout
  for _ in $(seq 1 20); do [ -n "$(url_tunnel)" ] && break; sleep 1; done
fi
PUBLIC="$(url_tunnel)"
[ -n "$PUBLIC" ] || { echo "ngrok n'a pas ouvert de tunnel : $LOGS/ngrok.log" >&2; exit 1; }
echo "Tunnel : $PUBLIC -> 127.0.0.1:$RELAIS_PORT"

# 3. API partagée sur cashless_demo (le tunnel déjà ouvert est réutilisé par demarrer-local.sh).
echo "API partagée (compilation et migrations, 1 à 2 min)…"
export API_DB_PORT=5435 PGDATABASE=cashless_demo DEMO_DATA=0
if [ "${PSP:-reels}" = simules ]; then
  bash "$API_DIR/demarrer-local.sh" --redemarrer >"$LOGS/api-partagee.log" 2>&1
else
  bash "$API_DIR/demarrer-psp-reels.sh" >"$LOGS/api-partagee.log" 2>&1
fi || { echo "Démarrage de l'API en échec : $LOGS/api-partagee.log" >&2; exit 1; }
unset API_DB_PORT PGDATABASE DEMO_DATA

# 4. Relais public.
(cd "$API_DIR" && export PUBLIC_ORIGIN="$PUBLIC" RELAIS_PORT && detacher relais node relais-public.mjs)
for _ in $(seq 1 20); do port_occupe "$RELAIS_PORT" && break; sleep 0.5; done
port_occupe "$RELAIS_PORT" || { echo "Le relais ne démarre pas : $LOGS/relais.log" >&2; exit 1; }

# 5. Back-office compilé (BO_ENV et l'adresse de l'API viennent de .env.local du worktree).
BO="$BO_DIR/apps/back-office"
RECOMPILER="${BO_REBUILD:-0}"
if [ -n "${BO_REF:-}" ]; then
  git -C "$BO_DIR" fetch --quiet origin
  git -C "$BO_DIR" checkout --quiet --detach "$BO_REF"
  RECOMPILER=1
fi
[ -f "$BO/.next/BUILD_ID" ] || RECOMPILER=1
if [ "$RECOMPILER" = 1 ]; then
  echo "Compilation du back-office ($(git -C "$BO_DIR" log --oneline -1))…"
  (cd "$BO" && unset NODE_ENV && rm -rf .next && npx next build >"$LOGS/bo-build.log" 2>&1) \
    || { echo "Compilation du back-office en échec : $LOGS/bo-build.log" >&2; exit 1; }
fi
(cd "$BO" && unset NODE_ENV && export BO_PUBLIC_URL="$PUBLIC" BO_TRUSTED_PROXY_HOPS=1 BO_SESSION_STORE=memory \
  && detacher bo-ngrok npx next start -p "$BO_PORT")
# Une seule sonde par essai sur `/` (jamais /fr/login en boucle : 429 pending_limit pendant 10 min).
for _ in $(seq 1 30); do
  curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$BO_PORT/" && break
  sleep 1
done

# 6. Contrôles de bout en bout, à travers ngrok.
etat() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H 'ngrok-skip-browser-warning: 1' "$PUBLIC$1"; }
API_ETAT="$(etat /v1/health)"
KC_ETAT="$(etat /realms/cashless/.well-known/openid-configuration)"
BO_ETAT="$(etat /)"
echo
echo "API      $PUBLIC/v1/health  -> $API_ETAT"
echo "Keycloak $PUBLIC/realms/cashless -> $KC_ETAT"
echo "Back-office $PUBLIC/  -> $BO_ETAT (version $(git -C "$BO_DIR" log --oneline -1 --format=%h))"
echo "Comptes : exports/keycloak/README.md ; journaux : $LOGS ; arrêt : bash tools/demo-back-office/arreter-ngrok.sh"
[ "$API_ETAT" = 200 ] && [ "$KC_ETAT" = 200 ] && [[ "$BO_ETAT" =~ ^(200|302|307)$ ]] \
  || { echo "Un service ne répond pas comme attendu : voir les journaux ci-dessus." >&2; exit 1; }
