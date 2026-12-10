# Ajouts au contrat (14m) — accordés par le porteur le 10/12/2026

Tous rétrocompatibles, sauf la ligne « modifiée ». `x-process: public` sauf mention. Écritures du personnel :
`Idempotency-Key` ; écritures du terminal : clé UUID de portée `device:<id>:`.

| # | operationId | Méthode et chemin | x-roles | Réauth. | Lot |
|---|---|---|---|---|---|
| 1 | `createSaleReversalRequest` | POST `/device/sale-reversal-requests` | DEVICE | — | IC-02 |
| 2 | `listDeviceSaleReversalRequests` | GET `/device/sale-reversal-requests` | DEVICE | — | IC-02 |
| 3 | `listEventSaleReversalRequests` | GET `/events/{event_id}/sale-reversal-requests` | SUPERVISOR, ORGANIZER_ADMIN, OPERATOR_ADMIN | — | IC-02 |
| 4 | `validateSaleReversalRequest` | POST `/sale-reversal-requests/{request_id}/validate` | SUPERVISOR | oui | IC-02 |
| 5 | `refuseSaleReversalRequest` | POST `/sale-reversal-requests/{request_id}/refuse` | SUPERVISOR | — | IC-02 |
| 6 | `listBlockedAppWallets` | GET `/operators/{operator_id}/blocked-wallets` | OPERATOR_ADMIN | — | IC-03 |
| M | `requestWalletUnblock` (**modifiée**) | inchangé | ORGANIZER_ADMIN → **OPERATOR_ADMIN** | **oui** (ajout) | IC-03 |
| 7 | `listStaffNotifications` | GET `/staff/me/notifications` | tout le personnel du back-office | — | IC-04 |
| 8 | `getStaffNotificationUnreadCount` | GET `/staff/me/notifications/unread-count` | idem | — | IC-04 |
| 9 | `markStaffNotificationRead` | POST `/staff/me/notifications/{notification_id}/read` | idem | — | IC-04 |
| 10 | `getOperatorSmsAccount` | GET `/operators/{operator_id}/sms-account` | PLATFORM_ADMIN | — | IC-05 |
| 11 | `setOperatorSmsAccount` | PUT `/operators/{operator_id}/sms-account` | PLATFORM_ADMIN | oui | IC-05 |
| 12 | `setOperatorSmsAccountState` | PUT `/operators/{operator_id}/sms-account/state` | PLATFORM_ADMIN | oui | IC-05 |
| 13 | `testOperatorSmsAccount` | POST `/operators/{operator_id}/sms-account/test` | PLATFORM_ADMIN | oui | IC-05 |
| 14 | `listMerchantPayouts` | GET `/merchants/{merchant_id}/payouts` | MERCHANT_ADMIN | — | IC-06 |
| 15 | `listMerchantAdmins` | GET `/merchants/{merchant_id}/admins` | MERCHANT_ADMIN | — | IC-06 |
| 16 | `getPlatformOverview` | GET `/platform/overview` | PLATFORM_ADMIN | — | IC-07 |
| 17 | `getEventSuspenseBalance` | GET `/events/{event_id}/suspense-balance` | ORGANIZER_ADMIN, OPERATOR_ADMIN | — | IC-07 |
| 18 | `listOperatorAuditEvents` | GET `/operators/{operator_id}/audit-events` (en-tête `X-Audit-Reason`) | PLATFORM_ADMIN | oui | IC-07 |
| 19 | `resendCashierAccess` | POST `/operators/{operator_id}/users/{user_id}/cashier-access` (route `transient`) | ORGANIZER_ADMIN | oui | IC-08 |

Soit 19 opérations ajoutées et 1 modifiée. Chemins exacts confirmés au lot IC-01 contre les routes existantes.

## Règles communes

- Hors portée (autre prestataire, organisateur, événement, commerçant) : 404 neutre, même corps qu'inexistant.
- Aucune réponse ne porte d'IBAN, de MSISDN de festivalier, de secret, d'enveloppe scellée ni de code déjà émis.
- Codes de problème nouveaux : `SMS_SECRET_MISSING`, `SMS_ACCOUNT_NOT_TESTED` (messages fr, en, es, it, pt ;
  `satisfies` de `language.ts`). Les autres refus réutilisent les codes existants (`CONFLICT_STATE`, `ALREADY_REVERSED`,
  `REVERSAL_NOT_ALLOWED`, `VENDOR_SESSION_INVALID`, `EVENT_CLOSING`, `REAUTH_REQUIRED`, `VALIDATION_FAILED`,
  `RATE_LIMITED`, `RECIPIENT_MISSING`).
- `contract-baseline.json` : entrée 14m avec « Décision du porteur : 10/12/2026 » et les ADR ; première mission à
  modifier un `x-roles` existant.

## Schémas principaux

- `SaleReversalRequestDeviceView` : `request_id`, `transaction_id`, `status`, `reason`, `note`, `refusal_reason`,
  `decided_by_name`, `created_at`, `decided_at`.
- `SaleReversalRequest` : la vue terminal plus `device_id`, `pos_id`, `vendor_display_name`, `amount`, `currency`,
  `sale_recorded_at`, `reversal_tx_id`.
- `BlockedAppWallet` : voir `data-model.md`.
- `StaffNotification` : `id`, `kind`, `event_id`, `event_name`, `expected_step`, `reminder_no`,
  `reminders_before_escalation` (3), `created_at`, `read_at`.
- `OperatorSmsAccount` : `configured`, `provider`, `sender_id`, `secret_set`, `secret_set_at`, `active`,
  `last_test_at`, `last_test_ok`, `last_test_failure_code`, `updated_at` (jamais le secret).
- `MerchantPayout` : `payout_id`, `event_id`, `event_name`, `amount`, `currency`, `status`, `method`, `initiated_at`,
  `confirmed_at`, `external_reference`.
- `MerchantAdmin` : `display_name`, `granted_at`.
- `PlatformOverview` : `pending_approvals{count, by_action[]}`, `open_anomalies{count, by_kind[]}`,
  `closing_events{count}`, `royalty[{status, currency, count, amount_ttc}]`, `operators_total`, `truncated`,
  `computed_at`.
- `EventSuspenseBalance` : `event_id`, `ledger_id`, `currency`, `account_code`, `balance`, `is_zero`, `as_of`.
- `CashierAccessCode` : `user_id`, `code` (8 chiffres, une seule fois), `expires_at`.
