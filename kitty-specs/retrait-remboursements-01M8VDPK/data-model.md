# Data model — Retrait des remboursements de solde (mission B)

## Supprimé

| Objet | Nature | Remarque |
|---|---|---|
| `refund_request` | table (28 colonnes, CHECK, index, RLS) | aucune FK entrante ; `refund_request_iban_sealed` part avec elle |
| `refund_request_operator`, `promote_due_refund_requests`, `refund_request_scope_guard`, `refund_request_transition_guard`, `refund_request_insert_guard` | fonctions | les déclencheurs partent avec la table |
| `refund_cash_due`, `refund_cash_due_for_session`, `open_cash_due_anomaly` | fonctions | |
| `anomaly_cash_due_guard` | fonction et déclencheur | |
| `check_late_claim` | fonction | appelée par `post_transaction` seulement |
| `journal_transaction_partial_refund_idx` | index partiel (0100) | |

## Gardé, toute nouvelle écriture refusée

| Objet | Valeurs retirées pour les nouvelles lignes | Mécanisme |
|---|---|---|
| `journal_transaction.type` | `WALLET_REFUND`, `BREAKAGE_REVERSAL` | refus dans `post_transaction` (`CL001`) |
| `event_status` (enum) | `REFUND_WINDOW` | plus de transition vers ou depuis ce statut (`CL018`) |
| `approval_request.action` | `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` | contrainte `NOT VALID` |
| `anomaly.kind` | `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` | contrainte `NOT VALID` |
| `otp_challenge.purpose` | `REFUND_HOLDER` | contrainte `NOT VALID` |
| `jurisdiction_profile.breakage_destination` | `NONE` | contrainte `NOT VALID` |
| `closing_step.step` | `OPERATOR_FEE_REGULARIZATION` | plus enregistrable par `record_closing_step` |
| `ledger.late_claims_until` | colonne | plus posée par `lock_settled_ledger`, plus lue |
| `event.refund_deadline`, `refund_new_number_max`, `refund_new_number_hold_hours`, `cash_partial_refund_enabled` ; `jurisdiction_profile.min_refund_window_days`, `late_claim_years` | colonnes | plus lues ni écrites par le serveur ; retirées du contrat |
| Comptes `L-ESP-A-RENDRE` déjà créés | lignes `account` | plus créés par `open_event_ledger` |
| `psp_chargeback.late` | colonne | `record_chargeback` refuse `p_late = true` (`CL003`) |

## Modifié

- **Grand livre `LOCKED`** : refuse toute écriture (`CL003`), sans exception `BACKOFFICE`.
- **Comptes de casse** (`ORG_CASSE`, `OPE_CASSE`, `LEGAL_BREAKAGE`) : créés sans `allow_negative` ; comptes existants
  inchangés.
- **Transitions d'événement** : `DRAFT → LIVE → CLOSING → RECONCILING → SETTLING → CLOSED`.
- **Étapes de clôture**, toutes en `SETTLING`, dans l'ordre : `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`,
  `PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE` ; toutes faites pour passer en `CLOSED`.
- **Conditions vers `CLOSED`** : sans `REFUND_DEADLINE_REACHED` ; `POSITIONS_SETTLED` ne tolère plus que
  `LEGAL_BREAKAGE` (plus de tolérance `WALLET_PAID`/`CUSTOMER_CASH_DUE`, la destination `NONE` n'existant plus).

## Écritures du guichet de retour (une transaction)

| Ordre | Écriture | Clé | Condition |
|---|---|---|---|
| 1 | `DEPOSIT_REFUNDED` | existante | caution détenue et remboursable |
| 2 | `PROMO_EXPIRY` | `promo-expiry:<portefeuille>:<n° de rattachement>` | crédits offerts > 0 |
| 3 | `BREAKAGE` | `breakage:<portefeuille>:<n° de rattachement>` | solde payé > 0 |
| 4 | `release_media` | — | solde nul, caution non détenue (`CL020`) |

Invariant : aucune de ces écritures ne crédite une caisse ou un PSP depuis le solde d'un portefeuille.
