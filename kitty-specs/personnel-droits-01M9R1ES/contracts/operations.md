# Contrat — opérations de la mission E (résumé pour le porteur, C-002)

Résumé lisible de [openapi-additions.yaml](openapi-additions.yaml), qui prime ; mêmes noms et codes. Liste validée par
le porteur le 13/12/2026 (C-002, `DM-01M9R3YY33PXA4RCYQZCYK1BT0`). Aucun ajout n'est fait à `packages/contracts/openapi.yaml` avant le lot IC-02 ; les opérations
ajoutées passent par `roles.json`, `apply.mjs`, `contract-baseline.json` (`admitted_additions`, `admitted_removals`) et une
ligne « Décision du porteur ». Hors de E : `OFFLINE_LIMITS_CHANGE` et les réglages `enrollment_*` (mission G).

Toutes les écritures du personnel par une personne portent `@RequireRecentAuth()` (FR-017). Toute réponse qui porte un
code, un PIN ou un jeton est transitoire : jamais conservée par l'idempotence, un renvoi de la même clé reçoit `409
CONFLICT_STATE` (NFR-002). Les routes de terminal portent `deviceMtls`, `deviceToken`, `deviceSignature`.

## 1. Opérations ajoutées (8)

| operationId | Méthode et chemin | x-roles | Corps | Réponse | Erreurs propres |
|---|---|---|---|---|---|
| `enableUser` | `POST /operators/{operator_id}/users/{user_id}/enable` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` | aucun | `200 StaffUser` | `403 FORBIDDEN` (hors droit, sans oracle), `403 USER_HAS_OTHER_MANAGERS`, `409 CONFLICT_STATE` |
| `activateCashier` | `POST /cashiers/{cashier_id}/activate` | `DEVICE` | `{ code (8 chiffres), pin (6) }` | `204` | `401 ACTIVATION_CODE_INVALID`, `422 PIN_TOO_WEAK`, `429` |
| `createStaffSession` | `POST /staff-sessions` | `DEVICE` | `{ cashier_id, pin }` | `201 { access_token, token_type, expires_at }` | `401 STAFF_PIN_INVALID`, `422`, `429` |
| `createApprovalToken` | `POST /approval-tokens` | `DEVICE` | `{ approver_id, pin, operation_id, act_hash }` | `201 { approval_token, expires_at }` | `403 APPROVAL_INVALID`, `422`, `429` |
| `activateVendor` | `POST /vendors/{vendor_id}/activate` | `DEVICE` | `{ code, pin }` | `204` | `401 ACTIVATION_CODE_INVALID`, `422 PIN_TOO_WEAK` |
| `changeVendorPin` | `POST /vendors/{vendor_id}/pin-change` | `VENDOR`, `DEVICE` | `{ old_pin, new_pin }` | `204` | `401 VENDOR_PIN_INVALID` (ancien PIN faux = un essai), `422 PIN_TOO_WEAK` |
| `unlockVendor` | `POST /vendors/{vendor_id}/unlock` | `ORGANIZER_ADMIN`, `MERCHANT_ADMIN`, `SUPERVISOR`, `DEVICE` | aucun ; terminal : `X-Approval-Token` | `200 Vendor` | `403 APPROVAL_REQUIRED`, `403 APPROVAL_INVALID`, `404` |
| `unlockCashier` | `POST /cashiers/{cashier_id}/unlock` | `ORGANIZER_ADMIN`, `SUPERVISOR`, `DEVICE` | aucun ; terminal : `X-Approval-Token` | `204` | `403 APPROVAL_REQUIRED`, `403 APPROVAL_INVALID`, `404` |

Points de forme à connaître :
- `activateCashier` est **un seul appel** (code et PIN, research R-26) : le PIN est refusé s'il est trop simple avant de
  compter l'essai de code ; le code est cherché par la personne et comparé à temps constant, 5 essais, 72 h, usage unique.
- `createStaffSession` : session du caissier de 12 h au plus, **liée au terminal en base** (`staff_session`, ADR-361) ;
  5 PIN faux = blocage de 15 min sur tous les terminaux, levé par `unlockCashier`.
- `createApprovalToken` : jeton de 5 min, usage unique ; l'API enregistre `act` et `act_hash` à l'émission
  (`approval_token_grant`, ADR-362). Opérations admises (liste fermée) : `releaseMedia`, `reversePayment`, `unlockVendor`,
  `unlockCashier`.
- `unlockVendor` et `unlockCashier` lèvent le blocage **sans toucher au PIN** ; celui qui débloque n'est jamais la
  personne bloquée ; chaque déblocage est audité.

## 2. Champs et schémas ajoutés

| Où | Ajout |
|---|---|
| `StaffUser` (`listUsers`, `getUser`) | `managed` (bool), `can_disable` (bool), `recent_audit` (`getUser` seulement, 10 entrées `UserAuditEntry`) |
| attribution de rôle rendue | `managed` (bool) |
| `DeviceConfig` (guichet) | `cashiers` : `DeviceCashier` (`cashier_id`, `display_name`, `state` `ACTIVE`/`TO_ACTIVATE`/`LOCKED`, `locked_until`) |
| vendeur rendu au terminal et au back-office | `state` : `ACTIVE`, `TO_ACTIVATE`, `LOCKED` |
| réponses de `createVendor` et `setVendorPin` | `VendorCreated`, `VendorSecretIssued` : `pin` (`GENERATED`) ou `activation_code` et `activation_expires_at` (`SELF_CHOSEN`), une seule fois |
| `ProblemCode` | `STAFF_PIN_INVALID` (401), `ACTIVATION_CODE_INVALID` (401), `USER_HAS_OTHER_MANAGERS` (403) ; messages fr et en |
| Relais du back-office | `getUser`, `disableUser`, `enableUser`, `unlockVendor`, `unlockCashier` s'ajoutent ; les opérations de terminal ne sont pas relayées |
| Réglages du catalogue | `vendor_pin_mode` (`GENERATED` défaut, `SELF_CHOSEN`), `cashier_access_method` (`IN_PERSON` défaut, `SMS`, `EMAIL`) |

## 3. Opérations existantes modifiées

| operationId | Changement |
|---|---|
| `grantRole`, `revokeRole` | `x-roles` `[PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; matrice « qui gère qui » ; `SUPERVISOR` et `CASHIER` en portée `EVENT` seule (`422` sinon) ; `409` si `CASHIER` et `SUPERVISOR` du même événement ; hors droit : `403` identique |
| `disableUser` | `x-roles` `[PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN]` ; réversible ; `403 USER_HAS_OTHER_MANAGERS` pour un gestionnaire partiel (sans lister les rôles) ; ferme l'accès Keycloak et les sessions ; `409` dernier `OPERATOR_ADMIN` |
| `listUsers`, `getUser` | descendance entière ; `managed` ; hors descendance : `404` identique à une personne inconnue |
| `createUser`, `createStaffAccount` | réauthentification ; `createUser` sans rôle (le rôle suit par `grantRole`) |
| `createMerchant` | `x-roles` `[ORGANIZER_ADMIN]` (sans `OPERATOR_ADMIN`) ; écrit `party.parent_id` |
| `createVendor` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; plus de PIN dans le corps ; réponse `VendorCreated` |
| `setVendorPin` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; réinitialisation sans PIN dans le corps ; réponse `VendorSecretIssued` |
| `setVendorStatus` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` |
| `resendCashierAccess` | retire le PIN, annule le code, envoie selon `cashier_access_method` |
| `listTerminalVendors` | `state` par vendeur |

## 4. Retraits (cités par ADR-307 ; équipes clientes prévenues avant la fusion)

| Élément retiré | Remplacé par |
|---|---|
| `VendorCreate.pin` | PIN tiré par le serveur (`GENERATED`) ou choisi par le vendeur (`SELF_CHOSEN`, `activateVendor`) |
| `VendorPinChange.pin` (corps de `setVendorPin`) | réinitialisation sans PIN ; le vendeur change son PIN lui-même (`changeVendorPin`) |
| `OPERATOR_ADMIN` dans `x-roles` de `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus` | `ORGANIZER_ADMIN` (commerçants, vendeurs d'un commerçant interne), `MERCHANT_ADMIN` (vendeurs) |
| `OPERATOR_ADMIN` attribuant `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` (`grantRole`) ; portée `ORGANIZER` pour `SUPERVISOR` et `CASHIER` | refus `403` et `422`, jamais d'attribution hors règle (écart ADR-358 : la base reste large) |

## 5. Décisions du porteur

Liste validée telle quelle le 13/12/2026 (`DM-01M9R3YY33PXA4RCYQZCYK1BT0`). Tranchés le même jour (porteur, 13/12/2026, `DM-01M9R3Y835642XRJSP512S325Q`, `DM-01M9R3YFDDBRMMWMZQAGHPH3SD`, `DM-01M9R3YPQPE78QJ1ZCB5V25SXZ`) :
compte `cashless-terminal-admin` distinct (R-14), valideur sur terminal `SUPERVISOR` seul (R-16, OP-N336), auteur du
retrait par migration = la personne elle-même (R-17).
