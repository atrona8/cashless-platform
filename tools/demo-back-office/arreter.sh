#!/usr/bin/env bash
# Arrête l'API et le back-office de démonstration lancés par demarrer.sh, par leur PID seulement
# (jamais `pkill` : l'API partagée du port 80 tourne aussi `dist/main.js`). Laisse PostgreSQL et Keycloak.
set -uo pipefail
LOGS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/.logs"

arreter() {
  local nom="$1" fichier="$LOGS/$1.pid"
  [ -f "$fichier" ] || { echo "$nom : aucun PID enregistré."; return; }
  local pid; pid="$(cat "$fichier")"
  if kill -0 "$pid" 2>/dev/null; then
    # `npx next start` lance un enfant `next-server` : arrêter les enfants puis le parent.
    pkill -TERM -P "$pid" 2>/dev/null
    kill -TERM "$pid" 2>/dev/null
    echo "$nom : arrêté (PID $pid)."
  else
    echo "$nom : déjà arrêté."
  fi
  rm -f "$fichier"
}

arreter bo
arreter api
