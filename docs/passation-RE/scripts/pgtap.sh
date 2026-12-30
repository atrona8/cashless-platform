#!/bin/bash
# Lanceur pgTAP sans pg_prove (absent du poste) : joue par psql les mêmes suites que
# packages/ledger-sql/scripts/test-pgtap.sh et échoue sur un « not ok », une erreur SQL ou un plan non tenu.
# Usage : PGDATABASE=cashless_wpXX bash pgtap.sh [fichier.sql ...]   (lancé depuis la racine d'une lane ou du dépôt)
set -u
# Garde (26/12/2026) : trois lancements partis par oubli sur cashless_test. Seules les bases de la mission sont admises.
case "${PGDATABASE:-}" in
  cashless_re?*) ;;
  *) echo "refusé : PGDATABASE doit être une base cashless_re… (reçu : « ${PGDATABASE:-vide} »)" >&2; exit 2 ;;
esac
PSQL=/Library/PostgreSQL/18/bin/psql
export PGHOST=${PGHOST:-127.0.0.1} PGPORT=${PGPORT:-5433} PGUSER=${PGUSER:-postgres}
cd packages/ledger-sql || { echo "lancer depuis la racine du dépôt ou d'une lane"; exit 2; }
if [ $# -gt 0 ]; then suites=("$@"); else
  suites=(tests_grand_livre_cashless.sql scenario_reference_test.sql)
  for f in tests/[!_]*.sql; do suites+=("$f"); done
fi
fail=0
for f in "${suites[@]}"; do
  out=$("$PSQL" -X -q -v ON_ERROR_STOP=1 -At -f "$f" -d "$PGDATABASE" 2>&1); rc=$?
  planned=$(printf '%s\n' "$out" | sed -n 's/^1\.\.\([0-9][0-9]*\)$/\1/p' | head -1)
  ran=$(printf '%s\n' "$out" | grep -cE '^(not )?ok [0-9]+')
  bad=$(printf '%s\n' "$out" | grep -E '^not ok [0-9]+' | grep -v '# TODO')
  if [ $rc -ne 0 ] || [ -n "$bad" ] || [ -z "$planned" ] || [ "$planned" != "$ran" ]; then
    echo "ÉCHEC $f (rc=$rc, plan=${planned:-?}, joués=$ran)"
    printf '%s\n' "$bad" | head -20
    [ $rc -ne 0 ] && printf '%s\n' "$out" | grep -iE 'ERROR|ERREUR' | head -5
    fail=1
  else
    echo "ok   $f ($ran)"
  fi
done
exit $fail
