# Ajouts au contrat — 14h (décisions du porteur du 08/12/2026)

Rétrocompatibles ; inscrits dans `tools/contract-stability/contract-baseline.json` (`admitted_additions`) avec la
décision du porteur. Pagination : `cursor`, `limit` (défaut 50, max 200), réponse `{data, has_more, next_cursor}`.

| operationId | Méthode et chemin | x-roles | Refus |
|---|---|---|---|
| `listMerchantEvents` | `GET /merchants/{merchant_id}/events` | `MERCHANT_ADMIN` | commerçant hors rattachement → 404 |
| `listEventBlockedVendors` | `GET /events/{event_id}/blocked-vendors` | `SUPERVISOR`, `OPERATOR_ADMIN` | événement hors rattachement / prestataire → 404 |
| `listAuditEvents` | `GET /audit-events?from&to&actor_id&action&object_type&object_id` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | filtre mal formé → 422 |
| `getPlatformIdentitySettings` | `GET /platform/identity-settings` | `PLATFORM_ADMIN` | autre rôle → 403 |

`x-roles` élargis (lecture, bornée à l'événement rattaché) :

| operationId | Avant | Après |
|---|---|---|
| `listDevices` | `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` | + `SUPERVISOR` |
| `getDevice` | `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` | + `SUPERVISOR` (terminal hors événement → 404) |

Schémas nouveaux : `MerchantEvent`, `BlockedVendor`, `AuditEvent`, `PlatformIdentitySettings` (voir `data-model.md`).
Aucun code de problème nouveau.
