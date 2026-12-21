# Quickstart: vérifier la mission RS

1. Base : `PGDATABASE=cashless_rs bash packages/ledger-sql/scripts/reset-db.sh`, puis `npm run test:pgtap -w @cashless/ledger-sql`.
2. API : `cd apps/api && PGDATABASE=cashless_rs SKIP_LATENCY=1 npx jest --maxWorkers=2` ; suites ciblées :
   `topups/desk`, `media/release-breakage`, `payouts`, `notifications`, `operator-console`.
3. Contrat : `npm run check:stability` ; back-office : `npx jest` dans `apps/back-office`, `npm run i18n:status -w @cashless/back-office`.
4. Parcours : achat « Autre » de 60 000 avec preuve et jeton ; restitution avec une casse fausse (refus) puis juste ;
   événement réglé → versement préparé à sa date, validé, payé à deux ; événement laissé en `CLOSING` → rappels, escalade.
5. Inventaire : `kitty-specs/rattrapage-spec20-01MACG2E/alignment-inventory.md`, chaque ligne avec la décision du porteur.
