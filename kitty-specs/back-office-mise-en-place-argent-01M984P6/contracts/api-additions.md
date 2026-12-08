# Ajouts au contrat — 14f (rétrocompatibles, décision du porteur du 07/12/2026)

Toutes : `x-roles: [OPERATOR_ADMIN]`, `x-process: public`, paramètre `OperatorId` ; autre prestataire → `404`
(`IdentityTenantContext`) ; rôle absent → `403`. Schémas exacts écrits au lot dans `openapi.yaml` ; ce fichier fixe la
forme.

| operationId | Méthode et chemin | Réponses |
|---|---|---|
| `getOperatorDashboard` | `GET /operators/{operator_id}/dashboard` | `200 OperatorDashboard` (data-model §2), `401`, `403`, `404` |
| `getOperatorEmailSettings` | `GET /operators/{operator_id}/email-settings` | `200 OperatorEmailSettings` (sans mot de passe : `password_set`, `password_set_at`, dernier essai), `404` aussi si rien n'est réglé (`EMAIL_SETTINGS_NOT_SET`) |
| `setOperatorEmailSettings` | `PUT /operators/{operator_id}/email-settings` | corps `OperatorEmailSettingsUpdate` (`password` facultatif, `writeOnly`, 1 à 256) ; `Idempotency-Key` ; réauthentification récente ; `200 OperatorEmailSettings`, `400`, `401`, `403`, `404`, `422` |
| `sendOperatorTestEmail` | `POST /operators/{operator_id}/email-settings/test` | `Idempotency-Key` ; `200 {ok, failure_code, tested_at}` ; `409 SMTP_PASSWORD_MISSING` ; `422 SMTP_HOST_NOT_ALLOWED` ; `429` |
| `getOperatorAppLedger` | `GET /operators/{operator_id}/app-ledger` | `200 OperatorAppLedger` (data-model §3), `401`, `403`, `404` |

`customer_app_mode` : aucun ajout de schéma (`ConfigVersionCreate.settings` est libre) ; la description de
`createOperatorConfigVersion` n'est pas modifiée. Si la configuration résolue d'un événement expose la clé, l'ajout de
propriété est inscrit (`kind: property`).

Inscription : `tools/contract-stability/x-roles/roles.json` (5 entrées), `contract-baseline.json` (`path`, `schema`,
`extension` par ajout) et `_comment` « Mission 14f … Décision du porteur : 07/12/2026 ADR-n ».
