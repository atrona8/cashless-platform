#!/usr/bin/env bash
# Garde-fous du banc d'audit, AVANT toute action (aucun conteneur, aucune base, aucun processus). Lue par
# run-scenarios.sh (`source`) et par guards.test.mjs, qui ne lance que cette fonction.
# Variables lues : DB, KC_CONTAINER, KC_PORT, API_PORT, PIN_PORT, BO_PORT, MAIL_PORT, NODE_ENV, BO_ENV.
# Rend 0 si tout est permis, 1 (avec un message sur la sortie d'erreur) sinon.
audit_guards() {
  if [ "${NODE_ENV:-}" = production ] || [ "${BO_ENV:-}" = production ]; then
    echo "Refusé : banc de développement, jamais avec une configuration de production." >&2
    return 1
  fi
  # Liste d'AUTORISATION : seules les bases des lots WP14 et WP15, les bases de relecture et les bases `cashless_audit*`
  # peuvent être recréées. Tout le reste est refusé (cashless_au_*, cashless_test*, cashless_demo, autres lots).
  case "${DB:-}" in
    *[!a-z0-9_]* | "") echo "Nom de base invalide : ${DB:-}" >&2; return 1 ;;
    cashless_auwp14 | cashless_auwp15 | cashless_auwp19 | cashless_aurv* | cashless_audit*) ;;
    *) echo "Base refusée (hors liste d'autorisation) : $DB" >&2; return 1 ;;
  esac
  if [ "${KC_CONTAINER:-}" = cashless-keycloak ]; then
    echo "Le Keycloak du porteur (cashless-keycloak) est interdit." >&2
    return 1
  fi
  for p in "${KC_PORT:-}" "${API_PORT:-}" "${PIN_PORT:-}" "${BO_PORT:-}" "${MAIL_PORT:-}"; do
    case "$p" in
      80 | 3000 | 3100 | 3443 | 8180 | 5433 | 5434 | 5435)
        echo "Port réservé au porteur : $p" >&2
        return 1
        ;;
    esac
  done
  return 0
}
