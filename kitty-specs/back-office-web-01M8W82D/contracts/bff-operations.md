# Opérations relayées par le back-office (liste fermée)

Le relais `apps/back-office/src/app/api/bff/[operation]/route.ts` n'accepte que ces opérations du contrat
`packages/contracts/openapi.yaml` ; toute autre rend `404` sans appel à l'API. Le contrat fait foi pour les chemins,
paramètres et schémas ; les rôles ci-dessous sont recopiés de `x-roles` **pour lecture** — le code les tire de
`src/generated/operation-roles.ts`, jamais de ce tableau. Aucune opération n'est ajoutée au contrat (C-001).

| Écran (US) | operationId | Méthode et chemin `/v1` | Rôles (`x-roles`) |
|---|---|---|---|
| Coquille (US1) | `getStaffProfile` | `GET /staff/me` | tous les rôles du personnel |
| Événements (US2) | `listEvents` | `GET /operators/{operator_id}/events` | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR |
| | `getEvent` | `GET /operators/{operator_id}/events/{event_id}` | idem |
| | `getResolvedEventConfig` | `GET /operators/{operator_id}/events/{event_id}/config` | idem |
| Ventes (US3) | `listEventSales` | `GET /events/{event_id}/sales` | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN, SUPERVISOR |
| | `getSale` | `GET /sales/{transaction_id}` | idem |
| Anomalies (US4) | `listAnomalies` | `GET /anomalies` | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `classifyAnomaly` | `POST /anomalies/{anomaly_id}/classification` | OPERATOR_ADMIN, ORGANIZER_ADMIN — **seule écriture** ; `Idempotency-Key` UUID créé par l'écran, gardé pour les nouveaux essais |
| Recherche (US5) | `searchMedia` | `GET /search/media` | OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN, SUPERVISOR, CASHIER |
| | `getWalletOverview` | `GET /search/wallets/{wallet_id}` | OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR, CASHIER |
| | `searchCustomerByPhone` | `POST /search/customers` | OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR — numéro dans le corps, jamais journalisé par le relais |
| Terminaux (US6) | `listDevices` | `GET /devices` | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `getDevice` | `GET /devices/{device_id}` | idem |
| | `listPhoneModels` | `GET /phone-models` | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN |
| Demandes (US7) | `listApprovalRequests` | `GET /approval-requests` | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR |
| | `getApprovalRequest` | `GET /approval-requests/{approval_request_id}` | idem |
| Finances (US8) | `getPartyStatement` | `GET /operators/{operator_id}/events/{event_id}/statements/{party_kind}` | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN — `format=json` à l'écran, `format=csv` en téléchargement |
| | `getEventRemainingBalances` | `GET /operators/{operator_id}/events/{event_id}/remaining-balances` | OPERATOR_ADMIN, ORGANIZER_ADMIN — json et csv |
| | `listCashSessions` | `GET /events/{event_id}/cash-sessions` | ORGANIZER_ADMIN, SUPERVISOR |
| | `getCashSession` | `GET /cash-sessions/{cash_session_id}` | ORGANIZER_ADMIN, SUPERVISOR, CASHIER (DEVICE exclu par le relais) |
| | `listPayoutEntitlements` | `GET /ledgers/{ledger_id}/payout-entitlements` | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `listPayouts` | `GET /ledgers/{ledger_id}/payouts` | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `getLedgerReconciliation` | `GET /ledgers/{ledger_id}/reconciliation` | OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR |
| | `exportAccounting` | `GET /operators/{operator_id}/accounting-exports` | OPERATOR_ADMIN, ORGANIZER_ADMIN — `text/csv` relayé tel quel |

`operator_id` vient du profil (`getStaffProfile.operator_id`), jamais d'une saisie ; `ledger_id` vient de
`Event.ledger_id`.

## Règles du relais

1. Méthode et `operationId` doivent correspondre à la ligne du tableau ; les paramètres de chemin sont validés
   (UUID ou énumération du contrat) avant l'appel.
2. En-têtes ajoutés : `Authorization: Bearer <jeton d'accès de la session>`, `Accept-Language` (langue de l'écran),
   `X-Request-Id` ; `Idempotency-Key` transmis seulement pour `classifyAnomaly`.
3. Réponse de l'API relayée telle quelle : statut, `content-type` (`application/json`, `application/problem+json`,
   `text/csv`), `Retry-After`, `Content-Disposition`, `X-Request-Id`, `X-Unmapped-Count` (export comptable) ; aucun
   autre en-tête (pas de `Set-Cookie`). Aucun jeton dans la réponse.
4. Sans session ou session expirée : `401` avec `{ "code": "SESSION_EXPIRED" }` (code propre au back-office, jamais
   envoyé à l'API) ; l'écran renvoie à la connexion avec l'adresse visée.
5. Écritures (`POST`) : vérification de `Origin` (même origine) et de l'en-tête `X-Requested-With: bo`.
6. Journal du relais : `operationId`, statut, durée, `X-Request-Id` ; jamais le corps ni les paramètres de
   `searchCustomerByPhone`.

## Hors liste (second lot ou autres missions)

Approbation et rejet des demandes, écritures sur terminaux, modèles, versements, clôture, rapprochement
(`matchStatementLine`, `importAccountStatement`), gestion du personnel (mission E).
