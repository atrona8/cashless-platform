# Contrat — Base de données (migration `0104_refund_removal.sql`)

Ordre imposé dans la migration :

1. Réécrire `import_statement_lines` et `match_statement_line` sans `refund_request`.
2. `DROP` des cinq fonctions de `refund_request`, puis `DROP TABLE refund_request`.
3. `DROP` de `refund_cash_due_for_session`, `refund_cash_due`, `open_cash_due_anomaly`, du déclencheur et de la
   fonction `anomaly_cash_due_guard`, de l'index `journal_transaction_partial_refund_idx`.
4. `CREATE OR REPLACE` : `post_transaction` (sans `check_late_claim`), puis `DROP FUNCTION check_late_claim` ;
   `record_chargeback` ; `open_event_ledger` ; `replace_media` ; `merchant_account_hot` ; `lock_settled_ledger` ;
   `record_closing_step` ; `event_transition_conditions` ; `set_event_status` ; fonction de restitution (message).
5. Contraintes `NOT VALID` des listes fermées (R-03).
6. `event_status_transition` : retrait de deux lignes, ajout de `SETTLING → CLOSED`.

Chaque fonction redéfinie garde sa signature, son `SECURITY`, son `search_path` (ajouter `pg_temp` là où il manque) et
ses droits ; `post-roles.sql` perd les lignes des objets supprimés.

## Refus attendus (pgTAP, `tests_refund_removal.sql`)

| Cas | Résultat |
|---|---|
| `post_transaction(…, 'WALLET_REFUND', …)`, toute source, tout statut | `CL001`, rien d'écrit |
| `post_transaction(…, 'BREAKAGE_REVERSAL', …)` | `CL001` |
| toute écriture sur un grand livre `LOCKED`, source `BACKOFFICE` comprise | `CL003` |
| `record_chargeback(…, p_late => true)` | `CL003`, aucune anomalie |
| insertion d'une `approval_request` `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` | violation de contrainte |
| insertion d'une anomalie `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` | violation de contrainte |
| `otp_challenge` `REFUND_HOLDER` ; profil `breakage_destination = 'NONE'` | violation de contrainte |
| `set_event_status(…, 'REFUND_WINDOW', …)` depuis `SETTLING` | `CL018` |
| `SETTLING → CLOSED`, étapes faites et positions soldées | accepté, grand livre `LOCKED`, `late_claims_until` nul |
| nouveau grand livre d'événement | aucun compte `CUSTOMER_CASH_DUE` ; comptes de casse sans `allow_negative` |
| casse qui ferait passer un compte de casse en négatif (nouveau grand livre) | `CL007` |

## Inventaire figé (NFR-002)

Test qui liste les fonctions exécutables par un rôle `cashless_*` et échoue si l'une d'elles :
- s'appelle `refund_cash_due*`, `promote_due_refund_requests`, `refund_request_*`, `check_late_claim` ;
- ou contient dans son corps `'WALLET_REFUND'` ou `'BREAKAGE_REVERSAL'` comme type écrit.
Il vérifie aussi l'absence de la table `refund_request` et des transitions vers `REFUND_WINDOW`.
