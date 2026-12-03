# Note aux équipes clientes : plus aucun remboursement de solde (mission B)

Version du 2 décembre 2026. Ce document dit ce qui disparaît du contrat
(`packages/contracts/openapi.yaml`, qui fait foi) et ce que les équipes clientes doivent changer.
Décisions : ADR-302 (SPEC 2.0), ADR-307 (retraits du contrat autorisés), ADR-309 (mission B) ;
points ouverts : OP-N222 à OP-N229 (`docs/POINTS_OUVERTS.md` § 19). **À envoyer avant la fusion de
la mission.**

Principe : l'argent chargé sur un bracelet ne ressort plus vers le festivalier. Le solde payé non
dépensé devient de la casse, définitive. Seule la **caution** est rendue (inchangée) : `refundDeposit`,
`refund_deposit_by`, `cash_refund_single_max` (seuil de la seconde personne) et les routes
`/customer-auth` (code à usage unique de connexion) ne changent pas.

## 1. Opérations retirées (13)

Chaque route retirée répond **`404`** (la route n'existe plus : ni `401` ni `403`), vérifié par
`apps/api/test/integration/transverse/no-balance-refund.spec.ts`.

| Méthode et chemin | operationId | Remplacement |
|---|---|---|
| `POST /me/refund-requests` | `createMyRefundRequest` | aucun |
| `GET /me/refund-requests` | `listMyRefundRequests` | aucun |
| `GET /refund-requests` | `listRefundRequests` | aucun |
| `POST /refund-requests` | `createRefundRequest` | aucun |
| `POST /refund-requests/{refund_request_id}/holder-decision` | `decideRefundRequestAsHolder` | aucun |
| `POST /refund-requests/{refund_request_id}/approve` | `approveRefundRequest` | aucun |
| `POST /refund-requests/{refund_request_id}/confirm` | `confirmRefundRequest` | aucun |
| `POST /refund-requests/{refund_request_id}/reject` | `rejectRefundRequest` | aucun |
| `POST /ledgers/{ledger_id}/late-claims` | `postLateClaim` | aucun (casse définitive) |
| `POST /ledgers/{ledger_id}/late-adjustments` | `postLateAdjustment` | aucun |
| `POST /chargebacks/{chargeback_id}/approval-requests` | `requestLateChargeback` | aucun (voir 3) |
| `POST /media/{media_id}/cash-due-refunds` | `refundCashDue` | aucun : refus au plafond |
| `POST /media/{media_id}/partial-cash-refunds` | `refundPartialCash` | aucun |

Le paramètre `RefundRequestId` et l'étiquette « Remboursements » partent avec elles. Les 9 opérations
de versements, relevés et rapprochements qui portaient cette étiquette passent à `tags: []` : aucun
changement de comportement.

## 2. Schémas, champs, valeurs et réglages retirés

**11 schémas** : `PartialCashRefundCreate`, `PartialCashRefund`, `CashDueRefundRequest`,
`CashDueRefundResult`, `LateClaimRequest`, `LateClaimResult`, `RefundRequestStatus`,
`RefundRequestCreate`, `RefundRequest`, `LateAdjustmentRequest`, `RefundRequestBackofficeCreate`.

| Champ ou valeur retiré | Schéma | Remplacement |
|---|---|---|
| `settle_balance` | `MediaReleaseRequest` | aucun : le solde payé passe en casse (voir 3) |
| `balance_refund_transaction_id` | `MediaReleaseResponse` | aucun (`deposit_refund_transaction_id` reste) |
| `refund` (et son entrée dans `required`) | `Wallet` | aucun |
| `cash_due_total` (et `required`) | `RemainingBalances` | aucun |
| `WALLET_REFUND`, `BREAKAGE_REVERSAL` | `TransactionType` | aucun |
| `REFUND_WINDOW` | `EventStatus`, `DeviceConfig.event.status`, `EdgeEventSettings.status` | aucun : l'événement va de `SETTLING` à `CLOSED` |
| `OPERATOR_FEE_REGULARIZATION` | `ClosingStep` | aucun (six étapes, casse en première) |
| `refund_deadline`, `refund_deadline_source`, `refund_new_number_max`, `refund_new_number_hold_hours`, `cash_partial_refund_enabled` | `Event` | aucun |
| `refund_deadline` | `EventCreate` | aucun : ignoré à la création (champ inconnu) |
| `refund_deadline`, `cash_partial_refund_enabled`, `refund_new_number_max`, `refund_new_number_hold_hours` | `EventUpdate` | aucun : `400` à la modification |
| `min_refund_window_days`, `late_claim_years` | `JurisdictionProfile`, `JurisdictionProfileCreate` | aucun |
| valeur `NONE` | `breakage_destination` (profil de législation) | `ORGANIZER`, `OPERATOR`, `LEGAL_ACCOUNT` |
| `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` | `ApprovalAction` | aucun |
| `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` | `Anomaly.kind` | aucun |
| `REFUND_NOT_ALLOWED`, `REFUND_WINDOW_CLOSED`, `REFUND_ALREADY_OPEN`, `LATE_CLAIM_INVALID` | `ProblemCode` | aucun (`OTP_INVALID`, `OTP_RATE_LIMITED` gardés) |
| réglages `refund_policy`, `cash_partial_refund_allowed` (prestataire), `refund_deadline`, `refund_new_number_*`, `cash_partial_refund_enabled` | configuration | refusés comme clés inconnues, à tout niveau |

`cash_refund_single_max` et son maximum du prestataire restent : seuil de la caution rendue en
espèces.

**Restes non retirés, à ignorer** : l'étiquette « App client » et le texte de `personal_phone`
mentionnent encore « remboursement » ; la règle de frais `PER_REFUND` et la valeur
`NET_OF_REFUNDS` de `operator_fee_basis` restent dans les énumérations (sans remboursement,
`NET_OF_REFUNDS` vaut `GROSS` et `PER_REFUND` ne produit aucun frais). Retrait contractuel
éventuel : OP-N229.

## 3. Comportements nouveaux

- **Recharge au guichet** (`createCashTopup`) : au-delà du plafond de solde, **`422
  WALLET_LIMIT_EXCEEDED`**, rien n'est écrit, aucun découpage ni reste « à rendre ». Pile au
  plafond : acceptée. Preuve : `apps/api/test/integration/topups/cash-topup.spec.ts` (« plafond de
  solde : pile au plafond accepté, un franc au-delà refusé sans aucune écriture »).
- **`releaseMedia`** : rend la **caution seulement**. Ordre en une transaction : caution rendue,
  crédits offerts expirés, solde payé versé en **casse** (clé `breakage:<portefeuille>:<n°>`, rien
  si le solde est à zéro), restitution à solde nul. Preuve :
  `apps/api/test/integration/media/release-breakage.spec.ts`. **L'appel vaut confirmation** (décision
  du porteur du 02/12/2026) ; un `settle_balance` encore envoyé est ignoré et le solde passe en casse
  (`release-chaining.spec.ts`, cas « settle_balance (retiré) »).
- **Contestation sur grand livre verrouillé** (OP-N222) : webhook gardé, aucune écriture, aucune
  anomalie, aucune demande d'approbation. Le webhook reste en reprise (5 reprises, puis abandon
  avec alarme). Preuve : `chargebacks/late-chargeback-refused.spec.ts`.
- **Événement** : plus de statut `REFUND_WINDOW` ; la clôture passe par six étapes en `SETTLING`.
- **Recharge de la passerelle V2** (`edge_counter_op`) : refusée tant que la V2 n'est pas traitée
  (OP-N223) ; passerelle désactivée en V1.

## 4. Par équipe

- **App festivalier** : retirer les écrans et appels de remboursement (`/me/refund-requests`),
  ne plus lire `refund` dans `GET /me/wallets`, régénérer le client. Le solde non dépensé à la
  fin de l'événement est perdu : l'afficher clairement. Les routes `/customer-auth` ne changent pas.
- **Back-office** : retirer les écrans de demandes, d'approbations, de réclamations et
  régularisations tardives, de rendu partiel, d'espèces à rendre, et les réglages de remboursement ;
  ne plus lire `RemainingBalances.cash_due_total`, `Event.refund_deadline*`,
  `JurisdictionProfile.late_claim_years`, ni la valeur `REFUND_WINDOW` ; régénérer le client.
- **Terminal (guichet)** : ne plus appeler `refundCashDue` ni `refundPartialCash`, ne plus envoyer
  `settle_balance`, ne plus lire `balance_refund_transaction_id`. Plus de découpage ni d'espèces
  dues : une recharge au-delà du plafond est refusée en `422 WALLET_LIMIT_EXCEEDED`.
- **Terminal : casse au retour du bracelet (consigne obligatoire).** Le serveur ne vérifie pas que
  l'écran a été montré (OP-N225). Avant d'appeler `releaseMedia`, le terminal DOIT afficher les UV
  qui seront perdues (solde payé) et obtenir la confirmation du festivalier ; l'appel passe ensuite
  le solde en casse, définitivement. Un terminal ancien qui n'affiche rien fait perdre le solde sans
  accord vérifié : mettre à jour tous les terminaux avant la fusion.
- **Exploitation** : la contestation tardive n'est écrite nulle part tant que la mission H n'est
  pas livrée (OP-N222, bloque la production).

## 5. À faire relire par une personne (règle 4 de `CLAUDE.md`)

Aucun fichier n'est relu par l'agent qui l'a écrit :
`packages/ledger-sql/migrations/0104_refund_guards.sql` (gardes de `post_transaction`, listes fermées
`NOT VALID`, cycle `SETTLING → CLOSED`), `packages/ledger-sql/migrations/0105_refund_drops.sql`
(suppressions, comptes de casse sans négatif), `packages/ledger-sql/post-roles.sql` (droits retirés),
`apps/api/src/media/lifecycle/release.service.ts` (ordre du guichet de retour),
`tools/contract-stability/check.mjs` (forme « retrait admis »),
`tools/contract-stability/contract-baseline.json` (50 retraits épinglés).
