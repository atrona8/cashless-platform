# Ajouts au contrat (mission 14k) — décision du porteur du 09/12/2026

DM `01M9DD8DCXEVPTDNM68BQWG8GN` ; droits confirmés par le porteur au cadrage du plan. Ajouts rétrocompatibles, inscrits
dans `tools/contract-stability/contract-baseline.json` avec `Décision du porteur : 09/12/2026 ADR-329+` (numéro d'ADR
attribué par le lot du contrat), `x-roles` appliqué par `tools/contract-stability/x-roles/apply.mjs`.

## listPlatformAdmins

- `GET /platform/admins` · `x-roles: [PLATFORM_ADMIN]` · `security: humanBearer`
- Paramètres : `Cursor`, `Limit`, `RequestId`, `AcceptLanguage`.
- `200` : `{ data: PlatformAdmin[], next_cursor }` ; `PlatformAdmin` : `assignment_id` (uuid), `user_id` (uuid),
  `display_name`, `email` (nullable), `granted_at` (date-time), `granted_by` (uuid, nullable).
- `401`, `403` (autre rôle), `422` (curseur invalide).

## revokePlatformAdmin

- `POST /platform/admins/{assignment_id}/revoke` · `x-roles: [PLATFORM_ADMIN]` · réauthentification récente exigée
  (`REAUTH_REQUIRED` si absente) · `Idempotency-Key` obligatoire.
- `200` : `PlatformAdmin` retiré (avec `revoked_at`).
- `403` : retrait de sa propre attribution, ou du dernier administrateur de la plateforme.
- `404` : attribution inconnue ou pas `PLATFORM_ADMIN`. `409 CONFLICT_STATE` : déjà retirée.
- Audit : action `PLATFORM_ADMIN_REVOKED`, objet `role_assignment`.

## listKycVerifications

- `GET /kyc-verifications` · `x-roles: [OPERATOR_ADMIN, ORGANIZER_ADMIN]`
- Paramètres : `event_id` (uuid ; **obligatoire pour `ORGANIZER_ADMIN`**, `422` sinon), `status`, `Cursor`, `Limit` (≤ 50).
- `200` : `{ data: KycVerification[], next_cursor }` (schéma existant, aucun champ ajouté).
- Portée : RLS du prestataire ; `ORGANIZER_ADMIN` : événement de son organisateur seulement (`404` sinon).
- Aucun superviseur, caissier ni administrateur de la plateforme.

## listCashDeposits

- `GET /ledgers/{ledger_id}/cash-deposits` · `x-roles: [OPERATOR_ADMIN, ORGANIZER_ADMIN]`
- Paramètres : `status`, `Cursor`, `Limit`.
- `200` : `{ data: CashDeposit[], next_cursor }` ; `CashDeposit` : `approval_request_id`, `status`, `amount` (unités
  mineures, chaîne de chiffres), `currency`, `bank_reference`, `requested_by`, `requested_at`, `decided_by` (nullable),
  `decided_at` (nullable), `transaction_id` (nullable).
- `404` : grand livre hors portée.

## Garde-fous communs

- Messages fr et en pour tout `ProblemCode` nouveau (`satisfies` de `apps/api/src/http/language.ts`), puis es, it, pt
  côté back-office.
- Matrice `x-roles`, balayages d'isolement (`backoffice-isolation-cases/*.cases.ts`), tests de contrat figés de la
  mission (`mission-14k-strip.ts`), `npm run gen:roles -w @cashless/back-office`, jest du back-office.
- Droits de base dans `post-roles.sql` ; aucune migration ne nomme un rôle `cashless_*` ; pgTAP des droits.
