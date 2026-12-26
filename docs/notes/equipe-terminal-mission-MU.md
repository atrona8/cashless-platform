# Note à l'équipe terminal : mission MU (modèle d'argent unique)

**Non envoyée. Le porteur décide de l'envoi.**

Version du 24 décembre 2026. Changements applicables dès la fusion de la mission MU dans `main`. `info.version` reste `1.0.0`.
Le contrat fait foi : `packages/contracts/openapi.yaml`. Décisions : ADR-428 et ADR-429.

## En bref

L'app terminal n'a rien de nouveau à appeler. Elle doit cesser de lire `funds_model` si elle le lit, et régénérer ses types.
La recharge au guichet (`createDeskTopup`) ne change pas.

## Tableau des changements

| # | Ce qui change | Avant | Après | À changer par l'équipe |
|---|---|---|---|---|
| R1 | `Event.funds_model` | `LEGACY` ou `PLATFORM` | absent | Ne plus lire le champ, ne plus l'exiger au décodage |
| R2 | Schéma `FundsModel` | présent | absent | Régénérer les types (`funds_model.dart` disparaît) |
| R3 | `requestPayoutBatch`, `exportPayoutBatch`, `listPayoutEntitlements` | `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` | `OPERATOR_ADMIN` seul | Rien : le terminal n'appelle pas cette opération |
| R4 | `listPayouts` | trois rôles | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | Rien : le terminal n'appelle pas cette opération |
| R5 | `confirmPayout` | trois rôles | `PLATFORM_ADMIN` seul | Rien : le terminal n'appelle pas cette opération |
| Textes | Descriptions (`FundsHolder`, `createDeskTopup`, `requestDeskDebtWriteoff`, `getDeskDebt`, `writeoff_opens_at`, position d'argent, versements, `OTHER_PAYMENT_NOT_ALLOWED`) | mentions de l'ancien modèle | mentions retirées | Rien. Le code `OTHER_PAYMENT_NOT_ALLOWED` et `funds_holder` restent |
| A1 | `requestPspSettlement` : `POST /ledgers/{ledger_id}/psp-settlements/approval-requests` | absente | `PLATFORM_ADMIN` | Rien : jamais appelée par le terminal |
| A2 | `listPspSettlements` : `GET /ledgers/{ledger_id}/psp-settlements` | absente | `PLATFORM_ADMIN` | Rien : jamais appelée par le terminal |
| A3 | `ApprovalAction` : valeur `PSP_SETTLEMENT` | absente | charge `{ledger_id, channel, amount, bank_reference}` | Accepter la valeur au décodage si l'app lit des demandes d'approbation |
| A4 | Schémas `PspSettlement`, `PspSettlementPage` | absents | présents | Régénérer les types |

## Virement PSP : rappel

Il est réservé à la plateforme (back-office). Corps : `{channel, amount, bank_reference}`, aucun autre champ. La demande répond `202`,
rien n'est écrit. Un autre `PLATFORM_ADMIN` l'approuve. Refus : `403 FORBIDDEN`, `404`, `422 VALIDATION_FAILED`, `409 CONFLICT_STATE`,
`401 REAUTH_REQUIRED`. Aucun code d'erreur nouveau.

## Calendrier

Le contrat est publié avant le serveur. Les deux opérations du virement PSP répondent seulement quand leurs routes sont livrées, avant la
fin de la mission.
