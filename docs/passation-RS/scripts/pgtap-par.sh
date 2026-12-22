#!/bin/bash
# Joue toutes les suites pgTAP en parallèle : chaque part a sa propre copie de la base (createdb -T), puis pgtap.sh.
# Mêmes suites et mêmes contrôles que pgtap.sh sans argument. Rend 1 si une part échoue ou si une suite manque.
# Usage : PGDATABASE=cashless_wpXX PARTS=4 bash pgtap-par.sh   (racine d'une lane, base remise à zéro, sans connexion)
set -u
D=$(cd "$(dirname "$0")" && pwd)
[ "${CASHLESS_ROLES_VERROU:-}" = 1 ] || exec bash "$D/base-seule.sh" bash "$D/pgtap-par.sh" "$@"
export PGHOST=${PGHOST:-127.0.0.1} PGPORT=${PGPORT:-5433} PGUSER=${PGUSER:-postgres}
B=/Library/PostgreSQL/18/bin
SRC=${PGDATABASE:?PGDATABASE obligatoire}
N=${PARTS:-4}
[ -d packages/ledger-sql ] || { echo "lancer depuis la racine du dépôt ou d'une lane"; exit 2; }
suites=(tests_grand_livre_cashless.sql scenario_reference_test.sql)
for f in packages/ledger-sql/tests/[!_]*.sql; do suites+=("tests/$(basename "$f")"); done
# Les rôles sont communs à toutes les bases du serveur : les suites qui les créent, les modifient ou rejouent
# roles.sql se bloqueraient entre parts. Elles restent en série, dans la première part.
partage='^[^-]*\b(CREATE|ALTER|DROP) +(ROLE|USER)\b|^\\ir? .*roles\.sql|^ *(GRANT|REVOKE) +cashless_[a-z_]+ +(TO|FROM)'
serie=() libres=()
for f in "${suites[@]}"; do
  if grep -qEi "$partage" "packages/ledger-sql/$f"; then serie+=("$f"); else libres+=("$f"); fi
done
suites=("${serie[@]}" "${libres[@]}")
T=$(mktemp -d "${TMPDIR:-/tmp}/pgtap-par.XXXXXX")
dbs=()
nettoyer() { for d in "${dbs[@]}"; do "$B/dropdb" --if-exists "$d"; done; rm -rf "$T"; }
trap nettoyer EXIT
# createdb -T ne copie pas les droits posés sur la base elle-même (REVOKE TEMPORARY…) : on les rejoue.
droits="SELECT format('GRANT %s ON DATABASE %%I TO %s;', a.privilege_type,
  CASE a.grantee WHEN 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(a.grantee)) END)
  FROM pg_database d, aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
  WHERE d.datname = '$SRC'"
acl=$("$B/psql" -X -At -v ON_ERROR_STOP=1 -d postgres -c "$droits") || exit 2
for ((i = 0; i < N; i++)); do
  db="${SRC}_par$$_$i"
  "$B/createdb" -T "$SRC" "$db" || { echo "copie de $SRC impossible"; exit 2; }
  dbs+=("$db")
  printf 'REVOKE ALL ON DATABASE %s FROM PUBLIC;\n%s\n' "$db" "${acl//%I/$db}" |
    "$B/psql" -X -q -v ON_ERROR_STOP=1 -d postgres || { echo "droits de $db impossibles"; exit 2; }
done
# Chaque part prend la suite libre suivante (mkdir est atomique) : une suite longue ne retarde qu'une part.
travailler() {
  local r=0 j t0
  for ((j = $2; j < ${#suites[@]}; j++)); do
    mkdir "$T/pris.$j" 2>/dev/null || continue
    t0=$SECONDS
    PGDATABASE=$1 bash "$D/pgtap.sh" "${suites[$j]}" > "$T/res.$j" 2>&1 || r=1
    echo "$((SECONDS - t0)) s ${suites[$j]}" > "$T/duree.$j"
  done
  return $r
}
pids=()
for ((i = 0; i < N; i++)); do
  travailler "${dbs[$i]}" $((i == 0 ? 0 : ${#serie[@]})) & pids+=($!)
done
rc=0
for p in "${pids[@]}"; do wait "$p" || rc=1; done
cat "$T"/res.*
echo "Plus longues :"; cat "$T"/duree.* | sort -rn | head -6
vues=$(cat "$T"/res.* | grep -cE '^(ok   |ÉCHEC )')
echo "== $vues suites jouées sur ${#suites[@]} (dont ${#serie[@]} en série), code $rc"
[ "$vues" -eq "${#suites[@]}" ] || rc=1
exit $rc
