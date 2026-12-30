# Ajouts au contrat — à présenter au porteur avant toute fusion

Cadre accepté le 29/12/2026 : ajouts ignorables et strictement nécessaires. Rien n'est retiré, aucun droit n'est élargi. Rôles : ceux de `requestOtherPaymentLoss` (`ORGANIZER_ADMIN`, `OPERATOR_ADMIN`). Aucune application de terminal ni de festivalier n'est touchée.

| # | Ajout | Pourquoi |
|---|---|---|
| 1 | `requestOtherPaymentGroupLoss` : `POST /ledgers/{ledger_id}/other-payment-losses/approval-requests`, corps `cash_session_id`, `other_method`, `reason` ; `202` | Demande groupée (FR-003) ; montant et achats calculés par le serveur |
| 2 | `requestOtherPaymentLossCancellation` : `POST /ledgers/{ledger_id}/other-payment-losses/{loss_transaction_id}/cancellation/approval-requests`, corps `reason` ; `202` | Annulation à deux (FR-007) |
| 3 | `listOtherPaymentLosses` : `GET /ledgers/{ledger_id}/other-payment-losses`, par pages | Choisir la perte à annuler (FR-014) |
| 4 | `ApprovalAction` : `OTHER_PAYMENT_GROUP_LOSS`, `OTHER_PAYMENT_LOSS_CANCELLATION` | Nommer les deux demandes |
| 5 | `OtherPaymentGap`, champs facultatifs `loss_mode` (`SINGLE`, `GROUP`, `NONE`), `loss_max_amount`, `remaining_count` | Dire la voie possible avant la demande (FR-002, FR-014) |

`OtherPaymentLoss` (réponse du 3) : `loss_transaction_id`, `kind` (`SINGLE`, `GROUP`), `amount`, `other_method`, `cash_session_id`, `reason`, `created_at`, `purchases` (`other_payment_id`, `amount`, `created_at`). Ni nom de personne, ni donnée du payeur.

Refus : codes existants (`CONFLICT_STATE`, `VALIDATION_FAILED`, `FORBIDDEN`, `NOT_FOUND`). La description de `requestOtherPaymentLoss` dit le nouveau refus.
