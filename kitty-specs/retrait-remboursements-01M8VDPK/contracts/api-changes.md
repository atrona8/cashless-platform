# Contrat — API (`packages/contracts/openapi.yaml`)

Retraits seulement (ADR-307 ; C-005). **Aucun ajout.** Lignes au 02/12/2026, à revérifier au lot.

## Opérations retirées

| operationId | Méthode et chemin | Remplacement |
|---|---|---|
| `createMyRefundRequest` | `POST /me/refund-requests` | aucun |
| `listMyRefundRequests` | `GET /me/refund-requests` | aucun |
| `listRefundRequests` | `GET /refund-requests` | aucun |
| `createRefundRequest` | `POST /refund-requests` | aucun |
| `decideRefundRequestAsHolder` | `POST /refund-requests/{refund_request_id}/holder-decision` | aucun |
| `approveRefundRequest` | `POST /refund-requests/{refund_request_id}/approve` | aucun |
| `confirmRefundRequest` | `POST /refund-requests/{refund_request_id}/confirm` | aucun |
| `rejectRefundRequest` | `POST /refund-requests/{refund_request_id}/reject` | aucun |
| `postLateClaim` | `POST /ledgers/{ledger_id}/late-claims` | aucun (casse définitive) |
| `postLateAdjustment` | `POST /ledgers/{ledger_id}/late-adjustments` | aucun |
| `requestLateChargeback` | `POST /chargebacks/{chargeback_id}/approval-requests` | aucun (contestations dans le grand livre de l'app, mission H) |
| `refundCashDue` | `POST /media/{media_id}/cash-due-refunds` | aucun (refus au plafond, `422 WALLET_LIMIT_EXCEEDED`) |
| `refundPartialCash` | `POST /media/{media_id}/partial-cash-refunds` | aucun |

Le tag « Remboursements » et le paramètre `RefundRequestId` partent avec elles.

## Schémas retirés

`PartialCashRefundCreate`, `PartialCashRefund`, `CashDueRefundRequest`, `CashDueRefundResult`, `LateClaimRequest`,
`LateClaimResult`, `RefundRequestStatus`, `RefundRequestCreate`, `RefundRequest`, `LateAdjustmentRequest`,
`RefundRequestBackofficeCreate`.

## Champs et valeurs retirés de schémas gardés

| Schéma | Retrait |
|---|---|
| `MediaReleaseRequest` | `settle_balance` (`refund_deposit_by` gardé) |
| `MediaReleaseResponse` | `balance_refund_transaction_id` |
| `TransactionType` | `WALLET_REFUND`, `BREAKAGE_REVERSAL` |
| `EventStatus`, `DeviceConfig.status`, `EdgeEventSettings.status` | `REFUND_WINDOW` |
| `ClosingStep` | `OPERATOR_FEE_REGULARIZATION` ; textes de phase et de `refund_deadline` |
| `Event`, `EventCreate`, `EventUpdate` | `refund_deadline`, `refund_deadline_source`, `cash_partial_refund_enabled`, `refund_new_number_max`, `refund_new_number_hold_hours` |
| `Wallet` | `refund` (et son entrée dans `required`) |
| `JurisdictionProfile` (lecture et écriture) | `min_refund_window_days`, `late_claim_years` ; valeur `NONE` de `breakage_destination` |
| `ApprovalAction` | `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` |
| `Anomaly.kind` | `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` |
| `ProblemCode` | `REFUND_NOT_ALLOWED`, `REFUND_WINDOW_CLOSED`, `REFUND_ALREADY_OPEN`, `LATE_CLAIM_INVALID` (`OTP_INVALID`, `OTP_RATE_LIMITED` gardés : `/customer-auth`) |
| `RemainingBalances` (si présent) | part `cash_due` |
| Réglages de configuration | `refund_policy`, `cash_partial_refund_allowed` (prestataire) et leurs textes |

`cash_refund_single_max` (et `_cap`) **gardé** : seuil de la caution rendue en espèces, renommé par la mission D.

## Textes à réécrire (opérations gardées)

`releaseMedia` (ordre du guichet de retour : caution, crédits offerts, casse, restitution ; plus d'espèces dues ni de
demande de remboursement), `receivePspWebhook` (contestation sur grand livre verrouillé refusée), `openCashSession`,
`createCashTopup` (refus au plafond, plus de reliquat), `/approval-requests`, en-tête du contrat (l.57, 69-71, 80-81),
paramètre d'approbation sur place (`cash_refund_single_max` = caution rendue), `ProblemCode.description`.

## Outillage

- `tools/contract-stability/check.mjs` : forme `removal` (pointeur, `sha256` du sous-arbre d'avant, `decision`) ;
  `enum` comparés par valeur ; tests `check.test.mjs`.
- `contract-baseline.json` : retraits épinglés ; entrées `admitted_additions` devenues sans objet retirées ; commit
  « Décision du porteur : 01/12/2026 (ADR-307) ».
- `x-roles/roles.json` : 13 entrées retirées en même temps que les opérations (`apply.mjs --check`).
- `packages/contracts/scripts/generate.mjs` : cas spécial `LATE_CLAIM_INVALID` retiré ; `npm run generate`,
  `npm run generate:dart -w @cashless/contracts`.

## Comportements inchangés à prouver

- Recharge au guichet sous le plafond, pile au plafond : acceptée ; au-delà : `422 WALLET_LIMIT_EXCEEDED`, rien d'écrit.
- `refundDeposit` et la caution de `releaseMedia` : inchangés.
- Routes `/customer-auth` (OTP de connexion) : inchangées.
