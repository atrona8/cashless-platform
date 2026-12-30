# Mission PE : relecture par une personne

**État : relecture confirmée par le porteur le 30/12/2026**, avant la fusion (ADR-477, C-006). L'agent qui a écrit le code ne vaut pas relecture indépendante, et
les relectures par d'autres agents non plus.

## Fichiers et questions

| Fichier | Questions précises |
|---|---|
| `packages/ledger-sql/migrations/0168_other_loss_group_and_cancel.sql` | Un chemin délie-t-il un achat de sa perte sans preuve complète et sans écriture inverse de la même transaction ? La preuve groupée peut-elle être écrite sans demande `APPROVED`, ou avec une liste ou un montant différents ? `two_admins` suit-il bien les rôles voulus, actifs au moment de l'exécution ? Le verrou de session est-il partout pris avant les achats et les soldes ? L'index unique retiré est-il bien remplacé par la garde d'`other_payment_immutable`, y compris entre deux transactions simultanées ? La liste fermée des annulations (ADR-447) ne s'ouvre-t-elle qu'à une perte « Autre » ? Les fonctions reprises ne changent-elles que les différences annoncées ? |
| `packages/ledger-sql/post-roles.sql` section 44 | Le rôle applicatif peut-il écrire, modifier ou effacer l'une des deux preuves ? Les droits rendus par `roles.sql` à chaque rejeu sont-ils bien retirés ? Un autre rôle exécute-t-il l'une des fonctions ? |
| `apps/api/src/ledger/status-matrix.ts` | Seule l'annulation d'un `ADJUSTMENT` change de règle ? La nouvelle règle remplace la cellule sans lire l'état du grand livre : la base suffit-elle à refuser un grand livre verrouillé ? |
| `apps/api/src/other-payments/other-payment-loss-action.ts` | Les contrôles repris de RS sont-ils tous là ? Le verrou est-il pris avant la relecture ? Le refus d'ADR-427 peut-il être évité par une demande faite avant la fermeture ? Accepte-t-on que la base ne relise pas la demande approuvée (OP-N470) ? |
| `apps/api/src/other-payments/other-payment-group-loss-action.ts` | La portée est-elle contrôlée avant tout état de la caisse ? Le montant et la liste viennent-ils toujours de la base ? Un refus peut-il laisser une écriture ? |
| `apps/api/src/other-payments/other-payment-loss-cancellation-action.ts` | Une écriture qui n'est pas une perte « Autre » rend-elle bien `404` ? L'inverse porte-t-il l'événement, les deux personnes et la clé attendus ? Un grand livre d'un autre événement est-il refusé ? |
| `apps/api/src/other-payments/other-payment-loss-common.ts` | Les rôles sont-ils ceux de la perte simple, sans élargissement ? La recherche d'une demande en attente empêche-t-elle deux demandes sur la même cible ? Les motifs d'échec montrent-ils du SQL ou une donnée du payeur ? |
| `apps/api/src/other-payments/other-payment-loss.controller.ts` et `other-payment-gaps.controller.ts` | Les trois nouvelles routes sont-elles réservées à `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` ? Un rôle existant gagne-t-il un accès ? |
| `apps/api/src/other-payments/other-payment-losses.service.ts` et `other-payment-gaps.service.ts` | Les lectures sont-elles bornées au grand livre et au prestataire ? Une donnée du payeur sort-elle ? |
| `apps/api/src/other-payments/other-payment-loss-refusals.ts` | Un refus montre-t-il autre chose que son code et le nombre d'achats restants ? |
| `apps/back-office/src/server/bff/operations.ts` | Seules les trois nouvelles opérations sont-elles ouvertes ? |
| `packages/ledger-sql/tests/` : `tests_execute_grants.sql`, `tests_definer_trigger_writers.sql`, `tests_offline_rights.sql`, `tests_cash_close_by_method.sql`, `tests_al_reversal_mirror.sql`, `tests_payments.sql` | Chaque attente changée suit-elle une règle d'ADR-477, sans élargir une garde au-delà ? |

## Ajouts au contrat à accepter

Liste exacte, contrôlée par `mission-pe-contract.spec.ts`. Rien n'est retiré.

1. Chemin `GET /ledgers/{ledger_id}/other-payment-losses` (`listOtherPaymentLosses`).
2. Chemin `POST /ledgers/{ledger_id}/other-payment-losses/approval-requests` (`requestOtherPaymentGroupLoss`).
3. Chemin `POST /ledgers/{ledger_id}/other-payment-losses/{loss_transaction_id}/cancellation/approval-requests`
   (`requestOtherPaymentLossCancellation`).
4. Schémas `OtherPaymentGroupLossRequest`, `OtherPaymentLossCancellationRequest`, `OtherPaymentLoss`.
5. Champs facultatifs d'`OtherPaymentGap` : `loss_mode`, `loss_max_amount`, `remaining_count`.
6. Valeurs d'`ApprovalAction`, ajoutées à la fin : `OTHER_PAYMENT_GROUP_LOSS`, `OTHER_PAYMENT_LOSS_CANCELLATION`.
7. Deux textes changés : description de `requestOtherPaymentLoss` (le nouveau refus) et d'`ApprovalAction`.

Les trois opérations sont réservées à `ORGANIZER_ADMIN` et `OPERATOR_ADMIN`.

## Choix de l'agent à confirmer

- **Annulation limitée à `LIVE` et `RECONCILING`** (OP-N469) : un argent arrivé ensuite laisse la perte au payeur.
- **Achat sans reste imputable** (OP-N468) : il reste dans la liste des écarts, sans argent en jeu.
- **Nouvelle action d'audit `OTHER_PAYMENT_LOSS_REFUSED`** : un refus de demande est tracé avec son code et les identifiants visés.

## Décisions du porteur du 30/12/2026 (ADR-478)

- **OP-N471** : un argent arrivé au-delà du total déclaré ne réduit pas la charge de la fermeture. C'est voulu.
- **OP-N470** (antérieur à PE) : la mission VQ le lève, avant le pilote.

## Commandes

Depuis la racine, avec une base à soi :

```bash
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=cashless_revue
bash packages/ledger-sql/scripts/reset-db.sh
cd packages/ledger-sql
psql -X -v ON_ERROR_STOP=1 -At -f tests/tests_pe_other_loss.sql         # aucun « not ok »
psql -X -v ON_ERROR_STOP=1 -At -f tests/tests_pe_loss_cancellation.sql  # aucun « not ok »
cd ../..
psql -c "\dp other_payment_group_loss" -c "\dp other_payment_loss_cancellation"
git diff 4d77fdcde -- packages/ledger-sql/post-roles.sql packages/ledger-sql/migrations apps/api/src
```
