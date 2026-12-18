#!/usr/bin/env bash
# Arrête la démonstration publique lancée par demarrer-ngrok.sh : back-office, relais, tunnel ngrok (groupes de
# processus enregistrés dans .logs/*.pid), puis l'API partagée par son propre script (--api-seule : son tunnel
# n'existe plus). Jamais de pkill. PostgreSQL et Keycloak restent en marche, les données sont gardées.
#
#   bash tools/demo-back-office/arreter-ngrok.sh            # tout
#   bash tools/demo-back-office/arreter-ngrok.sh --garder-api  # l'API partagée reste joignable en local (port 80)
set -uo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
API_DIR="${API_DIR:-$RACINE/exports/cashless-api-main}"
LOGS="$ICI/.logs"

arreter() {
  local nom="$1" fichier="$LOGS/$1.pid"
  [ -f "$fichier" ] || { echo "$nom : aucun PID enregistré."; return; }
  local pid; pid="$(cat "$fichier")"
  if kill -0 "$pid" 2>/dev/null; then
    # Lancé par setsid : le PID est aussi celui du groupe (npx next start -> next-server compris).
    kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid"
    for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.3; done
    kill -0 "$pid" 2>/dev/null && kill -KILL -- "-$pid" 2>/dev/null
    echo "$nom : arrêté (PID $pid)."
  else
    echo "$nom : déjà arrêté."
  fi
  rm -f "$fichier"
}

arreter bo-ngrok
arreter relais
arreter ngrok
[ "${1:-}" = --garder-api ] || bash "$API_DIR/arreter-local.sh" --api-seule
