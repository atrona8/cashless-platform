#!/usr/bin/env bash
# Schéma consolidé (ADR-400) : schema_consolide.sql est le schéma d'une base neuve, juste migrée.
#   bash scripts/check-schema.sh           compare et échoue si le fichier est absent ou périmé
#   bash scripts/check-schema.sh --write   le produit à nouveau (seule façon de le modifier)
# Crée sa propre base temporaire, au nom unique, puis la supprime : PGDATABASE n'est pas utilisé.
# Serveur : PGHOST, PGPORT, PGUSER, PGPASSWORD (défaut : base de développement, 127.0.0.1:5433).
# pg_dump 17 : celui du conteneur qui publie PGPORT (poste, CI locale, service de GitHub) ou de
# SCHEMA_PG_CONTAINER ; à défaut celui du PATH, s'il est en version 17.
set -euo pipefail
export LC_ALL=C
cd "$(dirname "${BASH_SOURCE[0]}")/.."
FICHIER=schema_consolide.sql
COMMANDE='npm run check:schema -w @cashless/ledger-sql -- --write'

echec() { echo "[check-schema] $*" >&2; exit 1; }

case "$#:${1:-}" in
  0:) ECRIRE=0 ;;
  1:--write) ECRIRE=1 ;;
  *) echec "usage : check-schema.sh [--write]" ;;
esac
[ "$ECRIRE" = 1 ] || [ -f "$FICHIER" ] ||
  echec "$FICHIER est absent. Lancer : $COMMANDE, puis commiter le fichier."

export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5433}" PGUSER="${PGUSER:-postgres}"
# Réglages de session qui changeraient l'écriture des constantes : fixés ou retirés.
unset PGOPTIONS PGCLIENTENCODING PGDATESTYLE
export PGTZ=UTC
# Poste sans client dans le PATH : binaires usuels du client PostgreSQL.
command -v psql >/dev/null 2>&1 ||
  for d in /Library/PostgreSQL/*/bin /usr/lib/postgresql/*/bin /opt/homebrew/opt/libpq/bin; do
    if [ -x "$d/psql" ]; then PATH="$PATH:$d"; fi
  done

sql() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
version=$(sql postgres 'SHOW server_version_num') || echec "serveur injoignable ($PGHOST:$PGPORT)"
[ "${version%????}" = 17 ] || echec "serveur PostgreSQL 17 attendu, ${version%????} trouvé"

DB="cashless_schema_$$_$RANDOM"
TMP=$(mktemp -d "${TMPDIR:-/tmp}/check-schema.XXXXXX")
CREEE=0
nettoyer() {
  [ "$CREEE" = 0 ] || sql postgres "DROP DATABASE IF EXISTS $DB WITH (FORCE)" >/dev/null
  rm -rf "$TMP"
}
trap nettoyer EXIT
# template0 et locale C : ni extension ni réglage hérité du serveur.
sql postgres "CREATE DATABASE $DB TEMPLATE template0 ENCODING 'UTF8' LOCALE 'C'"
CREEE=1
PROPRIETAIRE=$(sql postgres 'SELECT quote_ident(current_user)')
sql postgres "ALTER DATABASE $DB SET timezone = 'UTC'"
DATABASE_URL_OWNER="postgres://$PGUSER@$PGHOST:$PGPORT/$DB" \
  npm run --silent migrate >"$TMP/migrate.log" 2>&1 ||
  { cat "$TMP/migrate.log" >&2; echec "migrations en échec"; }

CONTENEUR="${SCHEMA_PG_CONTAINER:-}"
if [ -z "$CONTENEUR" ] && command -v docker >/dev/null 2>&1; then
  case "$PGHOST" in
    127.0.0.1 | localhost)
      CONTENEUR=$(docker ps --filter "publish=$PGPORT" --format '{{.Names}}')
      ;;
  esac
fi
options=(--schema-only --no-owner --no-tablespaces --encoding=UTF8)
if [ -n "$CONTENEUR" ]; then
  docker exec -e PGPASSWORD="${PGPASSWORD:-}" -e PGTZ=UTC "$CONTENEUR" \
    pg_dump -h 127.0.0.1 -p 5432 -U "$PGUSER" "${options[@]}" "$DB" >"$TMP/brut.sql" ||
    echec "pg_dump du conteneur $CONTENEUR en échec"
else
  case "$(pg_dump --version 2>/dev/null)" in
    *' 17.'*) pg_dump "${options[@]}" "$DB" >"$TMP/brut.sql" ;;
    *) echec "pg_dump 17 introuvable : poser SCHEMA_PG_CONTAINER (conteneur du serveur)" ;;
  esac
fi

{
  cat <<ENTETE
-- FICHIER PRODUIT, EN LECTURE SEULE (ADR-400) : ne pas le modifier à la main.
-- Schéma d'une base neuve après toutes les migrations, roles.sql et post-roles.sql, droits compris.
-- La source reste les migrations. Le produire à nouveau :
--   $COMMANDE
-- Il ne s'exécute pas : les rôles n'y sont pas créés et les propriétaires en sont retirés.
ENTETE
  # Retirés : \restrict et \unrestrict (jeton aléatoire), versions, nom du propriétaire. Les lignes
  # GRANT qui se suivent sont triées : leur ordre suit l'histoire des droits, pas les droits.
  awk -v defauts="ALTER DEFAULT PRIVILEGES FOR ROLE $PROPRIETAIRE " '
    function vider(   i, j, t) {
      for (i = 2; i <= n; i++) {
        t = g[i]
        for (j = i - 1; j >= 1 && g[j] > t; j--) g[j + 1] = g[j]
        g[j + 1] = t
      }
      for (i = 1; i <= n; i++) print g[i]
      n = 0
    }
    /^\\(un)?restrict / || /^-- Dumped (from|by) / { next }
    index($0, defauts) == 1 {
      $0 = "ALTER DEFAULT PRIVILEGES FOR ROLE proprietaire " substr($0, length(defauts) + 1)
    }
    /^GRANT / && /;$/ { g[++n] = $0; next }
    { vider(); print }
    END { vider() }
  ' "$TMP/brut.sql" | cat -s
} >"$TMP/produit.sql"
grep -q '^CREATE TABLE ' "$TMP/produit.sql" || echec "schéma produit vide"

if [ "$ECRIRE" = 1 ]; then
  cp "$TMP/produit.sql" "$FICHIER"
  echo "[check-schema] $FICHIER écrit"
elif cmp -s "$FICHIER" "$TMP/produit.sql"; then
  echo "[check-schema] $FICHIER à jour"
else
  diff -u "$FICHIER" "$TMP/produit.sql" | head -60 >&2 || true
  echec "$FICHIER est périmé ou modifié à la main. Lancer : $COMMANDE, puis commiter le fichier."
fi
