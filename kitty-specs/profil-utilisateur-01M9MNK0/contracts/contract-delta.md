# Contract delta — mission K (ajouts seulement)

Validé par le porteur le 12/12/2026 (`DM-01M9MQ08S21VQCBJQ9D0NP6RSR`). Aucune opération existante modifiée (`getMe`,
`getStaffProfile` inchangées). Toutes `x-process: public`. Erreurs habituelles : `401`, `403`, `404` (hors portée ou
autre prestataire, sans révéler l'existence), `409 IDEMPOTENCY_CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `422
VALIDATION_FAILED`. Les écritures exigent `Idempotency-Key`. 23 opérations.

| operationId | Méthode et chemin | x-roles | Objet |
|---|---|---|---|
| getMyProfile | GET /me/profile | CUSTOMER | profil + `complete` |
| putMyProfile | PUT /me/profile | CUSTOMER | date de naissance, sexe, ville, quartier |
| putMyProfilePhoto | PUT /me/profile/photo | CUSTOMER | `{media_type, data_base64}` |
| getMyProfilePhoto | GET /me/profile/photo | CUSTOMER | JSON `{media_type, data_base64}` (`interfaces.md` E3) |
| deleteMyProfilePhoto | DELETE /me/profile/photo | CUSTOMER | |
| requestMyPhoneChange | POST /me/phone-change | CUSTOMER | `{phone, channel}` → code envoyé au nouveau numéro |
| confirmMyPhoneChange | POST /me/phone-change/confirm | CUSTOMER | `{challenge_id, code}` |
| getMyStaffUserProfile | GET /staff/me/profile | tous les rôles du personnel | profil + `complete` + `phone_verified` |
| putMyStaffUserProfile | PUT /staff/me/profile | idem | |
| putMyStaffProfilePhoto | PUT /staff/me/profile/photo | idem | |
| getMyStaffProfilePhoto | GET /staff/me/profile/photo | idem | |
| deleteMyStaffProfilePhoto | DELETE /staff/me/profile/photo | idem | |
| requestStaffPhoneVerification | POST /staff/me/phone-verification | idem | `{phone, channel}` |
| confirmStaffPhoneVerification | POST /staff/me/phone-verification/confirm | idem | `{challenge_id, code}` |
| getCustomerUserProfile | GET /customers/{customer_id}/profile | OPERATOR_ADMIN | journalisé |
| getCustomerUserProfilePhoto | GET /customers/{customer_id}/profile/photo | OPERATOR_ADMIN | journalisé |
| getStaffUserProfile | GET /users/{user_id}/profile | OPERATOR_ADMIN | journalisé (personnel du prestataire) |
| getStaffUserProfilePhoto | GET /users/{user_id}/profile/photo | OPERATOR_ADMIN | journalisé |
| getOperatorCustomerUserProfile | GET /operators/{operator_id}/customers/{customer_id}/profile | PLATFORM_ADMIN | journalisé avec le prestataire |
| getOperatorCustomerUserProfilePhoto | GET /operators/{operator_id}/customers/{customer_id}/profile/photo | PLATFORM_ADMIN | idem |
| getOperatorStaffUserProfile | GET /operators/{operator_id}/users/{user_id}/profile | PLATFORM_ADMIN | idem |
| getOperatorStaffUserProfilePhoto | GET /operators/{operator_id}/users/{user_id}/profile/photo | PLATFORM_ADMIN | idem |
| getEventAudienceStats | GET /events/{event_id}/audience-stats | ORGANIZER_ADMIN, OPERATOR_ADMIN | grille âge × sexe, cases masquées, sans total |

Les noms de chemin définitifs suivent les conventions d'`openapi.yaml` (vérifier qu'aucun chemin n'existe déjà, par
exemple `/users/{user_id}` du personnel) ; tout renommage est une correction de forme, pas un changement de droit.

## Schémas

- `UserProfile` : `birth_date` (date | null), `sex` (`FEMALE` | `MALE` | `UNDISCLOSED` | null), `city`, `district`
  (string ≤ 80 | null), `has_photo` (bool), `complete` (bool), `updated_at`. Pour le personnel en plus :
  `phone` (string | null), `phone_verified` (bool).
- `UserProfileUpdate` : `birth_date`, `sex` obligatoires ; `city`, `district` facultatifs.
- `ProfilePhotoUpload` : `media_type` (`image/jpeg` | `image/png`), `data_base64`.
- `AudienceStats` : `event_id`, `age_reference_date`, `min_cell_size` (5), `cells[]` = `{age_band, sex, count (int |
  null), masked (bool)}`. Aucun champ de total.

## Codes d'erreur nouveaux (`ProblemCode`, messages fr et en)

- `PROFILE_BIRTH_DATE_INVALID` (date future ou avant 1900)
- `PHONE_UNAVAILABLE` (numéro déjà vérifié par un autre compte du même prestataire, message neutre)
- `PROFILE_PHOTO_INVALID` (format non reconnu)
- limite de demandes de code : `OTP_RATE_LIMITED` et `OTP_INVALID` existants, réutilisés

## Contrôles du contrat

- Aucun paramètre `phone`, `birth_date`, `sex`, `city`, `district` en `in: path` ou `in: query` (test).
- Matrice `x-roles` : chaque opération a ses cas autorisés et refusés (rôles exclus de FR-010).
- `contract-baseline.json` : ajouts déclarés.
