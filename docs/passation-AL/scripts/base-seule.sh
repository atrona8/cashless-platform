#!/bin/bash
# Lance une commande quand aucun autre agent ne touche aux rôles du serveur de test partagé (communs à toutes les
# bases) : reset-db.sh, rejeu de roles.sql ou post-roles.sql, batterie pgtap-par.sh (qui prend ce verrou elle-même).
# Usage : bash base-seule.sh <commande…>. Attend 540 s au plus, puis rend 75 (relancer). Verrou d'un processus mort : repris.
set -u
# Garde (26/12/2026) : trois lancements partis par oubli sur cashless_test. Seules les bases de la mission sont admises.
case "${PGDATABASE:-}" in
  cashless_al?*) ;;
  *) echo "refusé : PGDATABASE doit être une base cashless_al… (reçu : « ${PGDATABASE:-vide} »)" >&2; exit 2 ;;
esac
V=/tmp/cashless-roles.verrou
if [ "${CASHLESS_ROLES_VERROU:-}" = 1 ]; then exec "$@"; fi
fin=$((SECONDS + ${ATTENTE:-540}))
until ln -s "$$" "$V" 2>/dev/null; do
  p=$(readlink "$V" 2>/dev/null) || continue
  if ! kill -0 "$p" 2>/dev/null; then
    # Reprise : seul celui qui déplace ce verrou précis le retire.
    mv "$V" "$V.mort.$$" 2>/dev/null && rm -f "$V.mort.$$"
    continue
  fi
  [ $SECONDS -ge $fin ] && { echo "serveur de test occupé (processus $p) : relancer"; exit 75; }
  sleep 2
done
trap '[ "$(readlink "$V" 2>/dev/null)" = "$$" ] && rm -f "$V"' EXIT
export CASHLESS_ROLES_VERROU=1
"$@"
