#!/usr/bin/env bash
# Mission AS : base de démonstration `cashless_demo` remplie par l'activité simulée, de zéro.
#   1. conteneur PostgreSQL à horloge simulée recréé, heure posée au 1er juin 2026 06:00 (UTC = heure de Dakar) ;
#   2. schéma (migrations du dépôt), scripts de démo de base (seed-demo, seed-staff) ;
#   3. délais de garde des rôles suspendus (delais.sql), générateur, délais rétablis (rejeu de post-roles.sql) ;
#   4. contrôles du grand livre (un seul échec rend un code de sortie 1).
# DÉTRUIT puis recrée le conteneur `ACTIVITE_CONTENEUR` et sa base `cashless_demo`. Développement seulement.
# Usage : bash tools/activite-simulee/generer.sh        (EVENEMENTS=A,saly pour une partie du calendrier)
#   Sans variable : conteneur d'essai `cashless-activite-essai`, port 5446 (jamais la base de démonstration en service).
#   Base de démonstration : ACTIVITE_CONTENEUR=cashless-activite-pg ACTIVITE_PORT=<son port>, les deux ensemble.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ "${NODE_ENV:-development}" = production ] && { echo "Refusé en production." >&2; exit 1; }

CONTENEUR="${ACTIVITE_CONTENEUR:-cashless-activite-essai}"
PORT="${ACTIVITE_PORT:-5446}"
# Les ports des bases du poste (5433, 5434, 5435) ne vont jamais au conteneur d'essai : publié sur l'un d'eux pendant
# que la base est arrêtée, il l'empêcherait de redémarrer. Ils exigent de nommer le conteneur.
if [ -z "${ACTIVITE_CONTENEUR:-}" ]; then
  case "$PORT" in
    5433 | 5434 | 5435)
      echo "Refusé : port $PORT réservé à une base du poste ; donner aussi ACTIVITE_CONTENEUR." >&2
      exit 1
      ;;
  esac
fi
export ACTIVITE_CONTENEUR="$CONTENEUR" ACTIVITE_PORT="$PORT"
# Un conteneur existant n'est remplacé que s'il publie le port demandé : jamais une autre base par mégarde.
if docker container inspect "$CONTENEUR" >/dev/null 2>&1; then
  publie=$(docker container inspect -f \
    '{{range $p, $c := .HostConfig.PortBindings}}{{range $c}}{{.HostPort}}{{end}}{{end}}' "$CONTENEUR")
  [ "$publie" = "$PORT" ] || {
    echo "Refusé : $CONTENEUR publie le port $publie, pas $PORT." >&2
    exit 1
  }
fi
IMAGE=cashless-pg-horloge:17
DEPART="${DEPART:-2026-06-01T06:00:00Z}"
JOURNAL="${JOURNAL:-/tmp/activite-simulee}"
mkdir -p "$JOURNAL"

docker image inspect "$IMAGE" >/dev/null 2>&1 \
  || docker build -q -t "$IMAGE" -f tools/activite-simulee/Dockerfile.pg-horloge tools/activite-simulee >/dev/null
OFF=$(node -e "console.log(Math.round((Date.parse('$DEPART') - Date.now()) / 1000))")
docker rm -f "$CONTENEUR" >/dev/null 2>&1 || true
docker run -d --name "$CONTENEUR" -p "127.0.0.1:$PORT:5432" -e POSTGRES_HOST_AUTH_METHOD=trust \
  -e POSTGRES_DB=cashless_demo --tmpfs /horloge:rw,mode=1777,size=1m --entrypoint sh "$IMAGE" \
  -c "if [ -f /var/lib/postgresql/data/horloge-reelle ]; then echo +0; else echo $OFF; fi > /horloge/decalage \
      && exec docker-entrypoint.sh postgres" >/dev/null
# Initialisation de l'image : le serveur temporaire puis le serveur final (pg_isready peut répondre entre les deux).
for _ in $(seq 1 60); do
  docker logs "$CONTENEUR" 2>&1 | grep -q 'PostgreSQL init process complete' && break
  node -e "setTimeout(() => {}, 1000)"
done
docker exec "$CONTENEUR" pg_isready -U postgres -t 60 >/dev/null
echo "base recréée, heure : $(docker exec "$CONTENEUR" psql -U postgres -d cashless_demo -Atc 'select clock_timestamp()')"

export PGHOST=127.0.0.1 PGPORT="$PORT" PGUSER=postgres PGDATABASE=cashless_demo NODE_ENV=development
# Aucune URL de base héritée de l'environnement : elles sont toutes déduites des variables ci-dessus.
unset "${!DATABASE_URL_@}"
export OIDC_ISSUER="${OIDC_ISSUER:-http://localhost:8180/realms/cashless}"
# shellcheck source=/dev/null
source tools/dev-db/env.sh
npm run --silent migrate -w @cashless/ledger-sql > "$JOURNAL/migrate.log" 2>&1
echo "schéma créé"
# Délais de garde suspendus dès maintenant (les scripts de démo vivent aussi à l'heure simulée).
docker exec -i "$CONTENEUR" psql -U postgres -d cashless_demo -v ON_ERROR_STOP=1 -q \
  < tools/activite-simulee/delais.sql

lancer() {
  node --require ./tools/activite-simulee/horloge-preload.cjs --require ./tools/demo-data/swc-register.cjs "$@"
}
# seed-backoffice-demo n'est pas lancé : il laisse exprès une caisse ouverte (sans terminal, donc jamais comptable)
# qui bloquerait la clôture ; le générateur produit lui-même ventes, annulations et écarts de caisse.
for s in seed-demo seed-staff; do
  lancer "tools/demo-data/$s.ts" > "$JOURNAL/$s.log" 2>&1 || { echo "échec de $s (voir $JOURNAL/$s.log)" >&2; exit 1; }
  echo "$s fait"
done

statut=0
lancer tools/activite-simulee/generer.ts > "$JOURNAL/generer.log" 2>&1 || statut=1
grep -E '^\[activite|échec' "$JOURNAL/generer.log" || true
# Délais de garde rétablis (rejeu des droits), même en cas d'échec.
npm run --silent migrate -w @cashless/ledger-sql > "$JOURNAL/migrate-fin.log" 2>&1
echo "délais de garde rétablis : $(docker exec "$CONTENEUR" psql -U postgres -d cashless_demo -Atc \
  "select count(*) from pg_db_role_setting where array_to_string(setconfig, ',') like '%transaction_timeout%'") rôles"

# Horloge remise à l'heure réelle (décalage nul) : la base est prête à servir l'API ; l'heure ne fait qu'avancer.
# Le repère dans le volume de données garde l'heure réelle après un redémarrage du conteneur (colima, poste) : sans
# lui, le démarrage réécrirait le décalage du début et ferait reculer l'horloge de la base.
docker exec "$CONTENEUR" sh -c 'touch /var/lib/postgresql/data/horloge-reelle \
  && echo +0 > /horloge/decalage.tmp && mv /horloge/decalage.tmp /horloge/decalage'
echo "heure de la base : $(docker exec "$CONTENEUR" psql -U postgres -d cashless_demo -Atc 'select clock_timestamp()')"
docker exec -i "$CONTENEUR" psql -U postgres -d cashless_demo -v ON_ERROR_STOP=1 -q \
  < tools/activite-simulee/comptes-demo.sql || statut=1
docker exec -i "$CONTENEUR" psql -U postgres -d cashless_demo -v ON_ERROR_STOP=1 -qAt -F' | ' \
  < tools/activite-simulee/controles.sql || statut=1
exit "$statut"
