# Opérations ajoutées à la liste fermée du relais (second lot)

Complète `kitty-specs/back-office-web-01M8W82D/contracts/bff-operations.md` (24 opérations, inchangées). Le contrat
`packages/contracts/openapi.yaml` fait foi ; les rôles sont recopiés de `x-roles` pour lecture, le code les tire de
`src/generated/operation-roles.ts`. Aucune opération n'est ajoutée au contrat (C-001). Liste fermée après le lot :
**51 opérations** ; un test compare la liste du code à celle-ci.

Colonnes : **É** = écriture (clé d'idempotence obligatoire, authentification récente exigée par le relais).

| Famille (US) | operationId | Méthode et chemin `/v1` | É | Rôles (`x-roles`) |
|---|---|---|---|---|
| Décision (US1) | `approveApprovalRequest` | `POST /approval-requests/{approval_request_id}/approve` | É | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR |
| | `rejectApprovalRequest` | `POST /approval-requests/{approval_request_id}/reject` | É | idem ; note obligatoire |
| Terminaux (US2) | `suspendDevice` | `POST /devices/{device_id}/suspend` | É | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `reactivateDevice` | `POST /devices/{device_id}/reactivate` | É | idem |
| | `revokeDevice` | `POST /devices/{device_id}/revoke` | É | idem ; définitif |
| Bracelets (US2) | `listMedia` | `GET /operators/{operator_id}/media` | | OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR, CASHIER |
| | `getMediaAdmin` | `GET /operators/{operator_id}/media/{media_id}` | | idem |
| | `blacklistMedia` | `POST /operators/{operator_id}/media/{media_id}/blacklist` | É | SUPERVISOR |
| | `reportMediaLost` | `POST /operators/{operator_id}/media/{media_id}/loss` | É | SUPERVISOR, CASHIER |
| | `recoverMedia` | `POST /operators/{operator_id}/media/{media_id}/recovery` | É | SUPERVISOR, CASHIER ; sans corps |
| | `requestMediaReinstatement` | `POST /operators/{operator_id}/media/{media_id}/reinstatement` | É | SUPERVISOR ; crée une demande |
| Identification (US3) | `createKycVerification` | `POST /kyc-verifications` | É | ORGANIZER_ADMIN, CASHIER ; corps jamais journalisé |
| | `revokeKycVerification` | `POST /kyc-verifications/{kyc_verification_id}/revoke` | É | OPERATOR_ADMIN, ORGANIZER_ADMIN ; `202`, crée une demande `KYC_REVOCATION` |
| Configuration (US4) | `listPlatformConfigVersions` | `GET /platform/config-versions` | | PLATFORM_ADMIN |
| | `createPlatformConfigVersion` | `POST /platform/config-versions` | É | PLATFORM_ADMIN |
| | `listOperatorConfigVersions` | `GET /operators/{operator_id}/config-versions` | | PLATFORM_ADMIN, OPERATOR_ADMIN |
| | `createOperatorConfigVersion` | `POST /operators/{operator_id}/config-versions` | É | OPERATOR_ADMIN |
| | `listOrganizers` | `GET /operators/{operator_id}/organizers` | | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `listOrganizerConfigVersions` | `GET /operators/{operator_id}/organizers/{organizer_id}/config-versions` | | idem |
| | `createOrganizerConfigVersion` | `POST /operators/{operator_id}/organizers/{organizer_id}/config-versions` | É | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| PSP (US4) | `listPspConfigurations` | `GET /organizers/{organizer_id}/psp-configurations` | | OPERATOR_ADMIN, ORGANIZER_ADMIN |
| | `getPspConfiguration` | `GET /psp-configurations/{psp_config_id}` | | idem |
| | `createPspConfiguration` | `POST /organizers/{organizer_id}/psp-configurations` | É | OPERATOR_ADMIN |
| | `requestPspConfigurationChange` | `POST /psp-configurations/{psp_config_id}/approval-requests` | É | OPERATOR_ADMIN ; crée une demande |
| Relevé (US5) | `importAccountStatement` | `POST /ledgers/{ledger_id}/accounts/{account_id}/statements` | É | OPERATOR_ADMIN, ORGANIZER_ADMIN ; corps `text/csv` ≤ 1 Mio ; requête : `source`, `statement_date`, `closing_balance` |
| | `listStatementLines` | `GET /ledgers/{ledger_id}/statement-lines` | | idem ; requête : `account_id`, `matched`, curseur |
| | `matchStatementLine` | `POST /statement-lines/{statement_line_id}/match` | É | idem |

`classifyAnomaly` (premier lot) passe aussi sous la garde de l'authentification récente.

## Réponses propres au relais

| Statut | `code` | Quand |
|---|---|---|
| 401 | `REAUTH_REQUIRED` | écriture avec une authentification de plus de 5 min ; aucun appel à l'API |
| 401 | `SESSION_EXPIRED` | session absente, expirée (inactivité ou 12 h) |
| 400 | `VALIDATION_FAILED` | paramètre, clé d'idempotence ou corps invalide (JSON > 16 Kio, CSV > 1 Mio) |
| 404 | `NOT_FOUND` | opération hors liste ou mauvaise méthode |
