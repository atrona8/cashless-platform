# Changements du contrat d'API — mission MU

Source : `packages/contracts/openapi.yaml`. Toute modification hors de cette liste est refusée par la CI (`contract-baseline.json`, C-003).

## Retraits

| # | Élément | Avant | Après | Effet pour un client |
|---|---|---|---|---|
| R1 | `Event.funds_model` | `LEGACY` ou `PLATFORM` | absent | Ne plus lire le champ |
| R2 | Schéma `FundsModel` | présent | absent | Types régénérés |
| R3 | `requestPayoutBatch`, `exportPayoutBatch`, `listPayoutEntitlements` : rôle `ORGANIZER_ADMIN` | admis (utile en `LEGACY` seulement) | `OPERATOR_ADMIN` seul | Déjà refusé (`403`) sur tout événement `PLATFORM` |
| R4 | `listPayouts` : rôle `ORGANIZER_ADMIN` | admis en `LEGACY` seulement | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | Idem |
| R5 | `confirmPayout` : rôles `ORGANIZER_ADMIN`, `OPERATOR_ADMIN` | admis en `LEGACY` seulement | `PLATFORM_ADMIN` seul | Déjà refusé (`403`) sur tout événement `PLATFORM` |

## Textes seulement (aucun effet)

`FundsHolder`, `createDeskTopup`, `requestDeskDebtWriteoff`, `getDeskDebt`, `DeskDebt.writeoff_opens_at`, `getPlatformCashPosition`,
`requestPayoutBatch`, `listPayouts`, `confirmPayout`, le numéro de saisie du résultat d'un versement et `OTHER_PAYMENT_NOT_ALLOWED` : les
mentions de `LEGACY` et de « modèle `PLATFORM` » partent. Le code `OTHER_PAYMENT_NOT_ALLOWED` reste (source hors ligne ou passerelle).

## Ajouts

| # | Élément | Contenu |
|---|---|---|
| A1 | `POST /ledgers/{ledger_id}/psp-settlements/approval-requests` (`requestPspSettlement`) | `PLATFORM_ADMIN`. Corps `{channel, amount, bank_reference}`, aucun autre champ. `202` : demande `PENDING`, rien n'est écrit. Approbation par un autre `PLATFORM_ADMIN` (`approveApprovalRequest`), qui écrit `PSP_SETTLEMENT` |
| A2 | `GET /ledgers/{ledger_id}/psp-settlements` (`listPspSettlements`) | `PLATFORM_ADMIN`. Demandes et écritures, de la plus récente à la plus ancienne ; filtre `status`, curseur, comme `listCashDeposits` |
| A3 | `ApprovalAction` : `PSP_SETTLEMENT` | Charge `{ledger_id, channel, amount, bank_reference}` |
| A4 | Schémas `PspSettlement`, `PspSettlementPage` | Demande, PSP, montant, référence, auteur, valideur, écriture produite |

Refus d'A1 avec des codes existants, aucun `ProblemCode` nouveau : autre rôle `403 FORBIDDEN` ; grand livre inconnu `404` ; PSP sans compte
dans ce grand livre, montant nul ou référence vide `422 VALIDATION_FAILED` ; référence déjà enregistrée pour ce PSP `409 CONFLICT_STATE` ;
connexion trop ancienne `401 REAUTH_REQUIRED`. À l'approbation, l'auteur de la demande reçoit `403 FORBIDDEN` et la demande reste `PENDING`.
Un montant supérieur au solde du PSP au moment de l'exécution fait passer la demande à `FAILED`, sans écriture.

Le solde de chaque PSP par événement se lit déjà par `getPlatformCashPosition`.

`info.version` reste `1.0.0`, comme pour les missions précédentes ; la version majeure reste à RV. Décision consignée dans
`contract-baseline.json`.

**Liste acceptée par le porteur le 24/12/2026** (`DM-01MAMRJX4AMRRXK5E16RR3A1DH`, ADR-428, ADR-429).
