# Mission RE : relecture par une personne

**État : relecture confirmée par le porteur le 30/12/2026**, avant la fusion (ADR-475, C-006). L'agent qui a écrit le code ne vaut pas relecture indépendante, et
les relectures par d'autres agents non plus.

## Fichiers et questions

| Fichier | Questions précises |
|---|---|
| `packages/ledger-sql/migrations/0165_cash_topup_correction.sql` | Un chemin permet-il d'annuler un `TOPUP_CASH` sans ligne de correction complète ? `begin` relit-il tout en base (session, caissier, terminal, bracelet, statut, montant, jeton) ? Les deux lignes de `wallet_topup_headroom` et les fonctions de plafond peuvent-elles ignorer une recharge qui n'est pas annulée ? Les fonctions reprises ne changent-elles que les lignes marquées `0165` ? |
| `packages/ledger-sql/post-roles.sql` section 41 | Le rôle applicatif peut-il écrire, modifier ou effacer `cash_topup_correction` directement ? |
| `apps/api/src/topups/correction/desk-correction.service.ts` | Ordre des verrous respecté ? Un refus peut-il laisser un jeton consommé ou une écriture ? Le `balance_after` retire-t-il exactement ce que `take_deposit` prendra ? Aucun théorique de caisse dans une réponse ? |
| `apps/api/src/topups/correction/correction-refusal.filter.ts` | Aucun jeton ni PIN dans l'audit ou le journal ? |
| `apps/api/src/approval/issue/approval-binding.ts` | `correctDeskTopup` lié à la recharge et au montant ? Aucune autre opération élargie ? |
| `apps/api/src/topups/corrections-list/cash-corrections-list.service.ts` | Portée : un superviseur d'un autre événement ou partenaire ne voit-il rien ? Quels noms du personnel sortent, et à qui ? |
| `packages/ledger-sql/migrations/0166_customer_message.sql` | Le numéro reste-t-il hors de la file ? Qui peut appeler les fonctions `ops_*` ? La purge est-elle bornée ? |
| `packages/ledger-sql/migrations/0167_customer_notification.sql` | Un compte voit-il seulement ses lignes ? Un jeton peut-il être lu par un autre rôle ? Le transfert d'un jeton entre comptes est-il acceptable (OP-N466) ? |
| `packages/ledger-sql/post-roles.sql` sections 42 et 43 | Le rôle `cashless_notifier` a-t-il plus que ce qu'il faut ? |
| `apps/api/src/customer-app/my-notifications.service.ts` | Le compte vient-il toujours du jeton, jamais de la requête ? |
| `apps/api/src/notifier/fcm-push-sender.ts` | Ni jeton ni clé dans un journal ? Texte de l'alerte sans montant, événement ni nom ? |
| `apps/api/src/config/config.ts` (clés `push.fcm`, faux d'envoi) | Un faux envoyeur fait-il refuser le démarrage de production ? Des clés non essayées aussi ? |
| `apps/api/src/closing/calculators/operator-fee.ts` | **Montant facturé au partenaire.** Seule une recharge en espèces annulée sort-elle de l'assiette ? Un achat « Autre » annulé y reste : est-ce voulu (OP-N460) ? |
| `apps/api/src/operator-console/operator-console.sql.ts` | Le total du jour compte-t-il chaque recharge une seule fois ? (Avant RE, les espèces étaient comptées deux fois.) |
| `apps/api/src/debit-authority/debit-paths.ts` | La correction est-elle refusée quand l'autorité de débit est à la passerelle ? |
| `apps/api/src/notifier/customer-message-dispatch.worker.ts` | Un échec d'envoi peut-il toucher l'argent ? Le numéro apparaît-il dans un journal ? |

## Commandes

Depuis la racine, avec une base à soi :

```bash
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=cashless_revue
bash packages/ledger-sql/scripts/reset-db.sh
psql -X -v ON_ERROR_STOP=1 -At -f packages/ledger-sql/tests/tests_re_cash_correction.sql   # aucun « not ok »
cd packages/ledger-sql && psql -X -v ON_ERROR_STOP=1 -At -f tests/tests_re_wallet_limits.sql && cd ../..
cd apps/api && source ../../tools/dev-db/env.sh
SKIP_LATENCY=1 npx jest test/integration/topups test/integration/notifier test/integration/customer-app/notifications.spec.ts \
  test/integration/end-to-end/cash-correction-journey.spec.ts --maxWorkers=3 --forceExit
# Droits réels d'un rôle sur la table des corrections :
psql -c "\dp cash_topup_correction" -c "\dp customer_push_token" -c "\dp customer_message"
git diff aa710b749 -- packages/ledger-sql/post-roles.sql packages/ledger-sql/migrations
```

## Écarts et limites ouverts

- OP-N456 : une API entièrement compromise pourrait fabriquer une validation du superviseur (acceptée par le porteur).
- OP-N458 à OP-N467 : voir `docs/POINTS_OUVERTS.md` §23. OP-N467 (antérieur) retarde la clôture d'un événement.
