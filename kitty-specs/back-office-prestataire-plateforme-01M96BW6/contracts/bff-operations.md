# Opérations relayées par la mission 14d

Source : `packages/contracts/openapi.yaml` (fait foi). `listOrganizers` est déjà relayée (14b) : 22 ajouts.

| Opération | Méthode | Chemin (sans /v1) | Paramètres de requête | Écriture | Corps | x-roles | Réponses |
|---|---|---|---|---|---|---|---|
| `getPlatformCashPosition` | GET | `/platform/cash-position` | RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN | 200 |
| `listOperators` | GET | `/operators` | Cursor, Limit, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN | 200 |
| `createOperator` | POST | `/operators` | IdempotencyKey, RequestId, AcceptLanguage | oui | json | PLATFORM_ADMIN | 201 |
| `getOperator` | GET | `/operators/{operator_id}` | OperatorId, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN | 200 |
| `listPlatformContracts` | GET | `/operators/{operator_id}/platform-contracts` | OperatorId, Cursor, Limit, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN | 200 |
| `createPlatformContract` | POST | `/operators/{operator_id}/platform-contracts` | OperatorId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | PLATFORM_ADMIN | 201 |
| `createPlatformContractVersion` | POST | `/operators/{operator_id}/platform-contracts/{contract_id}/versions` | OperatorId, ContractId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | PLATFORM_ADMIN | 202 |
| `listJurisdictionProfiles` | GET | `/jurisdiction-profiles` | country_code, Cursor, Limit, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| `getJurisdictionProfile` | GET | `/jurisdiction-profiles/{profile_id}` | ProfileId, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| `createJurisdictionProfile` | POST | `/jurisdiction-profiles` | IdempotencyKey, RequestId, AcceptLanguage | oui | json | PLATFORM_ADMIN | 201 |
| `createJurisdictionProfileVersion` | POST | `/jurisdiction-profiles/{profile_id}/versions` | ProfileId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | PLATFORM_ADMIN | 201,202 |
| `listOrganizers` | GET | `/operators/{operator_id}/organizers` | OperatorId, Cursor, Limit, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| `createOrganizer` | POST | `/operators/{operator_id}/organizers` | OperatorId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | OPERATOR_ADMIN | 201 |
| `getOrganizer` | GET | `/operators/{operator_id}/organizers/{organizer_id}` | OperatorId, OrganizerId, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| `listOrganizerContracts` | GET | `/operators/{operator_id}/organizers/{organizer_id}/contracts` | OperatorId, OrganizerId, Cursor, Limit, RequestId, AcceptLanguage | non | — | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| `createOrganizerContract` | POST | `/operators/{operator_id}/organizers/{organizer_id}/contracts` | OperatorId, OrganizerId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | OPERATOR_ADMIN | 201 |
| `createOrganizerContractVersion` | POST | `/operators/{operator_id}/contracts/{contract_id}/versions` | OperatorId, ContractId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | OPERATOR_ADMIN | 202 |
| `listTagKeys` | GET | `/operators/{operator_id}/tag-keys` | OperatorId, Cursor, Limit, RequestId, AcceptLanguage | non | — | OPERATOR_ADMIN | 200 |
| `getTagKey` | GET | `/operators/{operator_id}/tag-keys/{key_index}` | OperatorId, KeyIndex, RequestId, AcceptLanguage | non | — | OPERATOR_ADMIN | 200 |
| `requestTagKey` | POST | `/operators/{operator_id}/tag-keys` | OperatorId, IdempotencyKey, RequestId, AcceptLanguage | oui | json | OPERATOR_ADMIN | 202 |
| `requestDekRotation` | POST | `/operators/{operator_id}/tag-keys/{key_index}/dek-rotations` | OperatorId, KeyIndex, IdempotencyKey, RequestId, AcceptLanguage | oui | none | OPERATOR_ADMIN | 202 |
| `requestTagKeyRetirement` | POST | `/operators/{operator_id}/tag-keys/{key_index}/retirement` | OperatorId, KeyIndex, IdempotencyKey, RequestId, AcceptLanguage | oui | none | OPERATOR_ADMIN | 202 |
| `listTagKeyJobs` | GET | `/operators/{operator_id}/tag-key-jobs` | OperatorId, Cursor, Limit, RequestId, AcceptLanguage | non | — | OPERATOR_ADMIN | 200 |

Paramètre de chemin `key_index` : entier de 0 à 65535 (`TagKeyIndex`), chiffres seuls, sans signe ni zéro de tête
superflu ; tous les autres identifiants de chemin sont des UUID.

Réponse `202` (demande à deux) : corps avec `approval_request_id` ; l'écran affiche « en attente d'une seconde personne »
et un lien vers `/[locale]/approvals/<id>`, sans mise à jour locale de l'objet.
