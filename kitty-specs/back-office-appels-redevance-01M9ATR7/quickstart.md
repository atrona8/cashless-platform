# Quickstart — recette de la 14i

Base du lot : `PGDATABASE=cashless_wpXX` (toutes les `DATABASE_URL_*` vers elle, `apps/api/test/support/db.ts`).

1. Contrat : `node tools/contract-stability/check.mjs` et la garde `x-roles` passent ; `npm run gen:roles -w
   @cashless/back-office -- --check` ; typecheck de l'API et du back-office (lire le code de sortie).
2. Appels : `npx jest test/integration/stand-calls --runInBand` dans `apps/api` (création, un seul ouvert, lecture
   par le terminal, annulation, prise, conflit nommé, clôture, borne superviseur, événement `CLOSED`, terminal sans
   point de vente).
3. Redevance : `npx jest test/integration/royalty --runInBand` (naissance au `CLOSED`, montant = écritures, aucune
   écriture ajoutée, toutes les transitions et refus, échéance calculée, réauthentification, isolement prestataire).
4. Jours fermés : `npx jest test/integration/closed-days --runInBand` (3 natures, doublons 409, pays invalide 422).
5. Droits de la base : `npm run reset-db -w @cashless/ledger-sql` puis pgTAP (`pg_prove` du conteneur), tests de
   droits de la section 20.
6. Balayages : `backoffice-isolation.spec.ts`, `x-roles-matrix.spec.ts` et autres balayages avec
   `MISSION_14I_OPERATIONS`.
7. Back-office : `npx jest --runInBand` dans `apps/back-office` ; démonstration : `seed-demo` + `seed-staff` +
   `seed-backoffice-demo` puis, avec `superviseur.demo`, SUP-01 → appel → prendre → clore ; avec `plateforme.demo`,
   PLT-07 → valider / bloquer ; avec `presta.demo`, confirmer / contester ; PLT-08 → ajouter la Tabaski.
