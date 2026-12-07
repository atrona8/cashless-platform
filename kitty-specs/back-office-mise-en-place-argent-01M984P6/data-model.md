# Data model — 14f

## 1. `operator_email_settings` (migration `0111`)

| Colonne | Type | Règle |
|---|---|---|
| `operator_id` | uuid PK, FK `operator` | RLS : prestataire courant |
| `from_address` | text NOT NULL | adresse e-mail, ≤ 254 |
| `display_name` | text NOT NULL | ≤ 100, sans `\r` ni `\n` (CHECK) |
| `smtp_host` | text NOT NULL | nom d'hôte, ≤ 253 |
| `smtp_port` | int NOT NULL | CHECK `IN (25, 465, 587, 2525)` |
| `smtp_username` | text NOT NULL | ≤ 254 |
| `password_sealed` | text NULL | CHECK `LIKE 'enc:v1:%'` ; jamais lu par une vue ni rendu |
| `password_set_at` | timestamptz NULL | non nul ssi `password_sealed` non nul |
| `last_test_at`, `last_test_ok`, `last_test_failure_code` | | dernier essai |
| `updated_at`, `updated_by` | | audit |

Droits dans `post-roles.sql` (`SELECT`, `INSERT`, `UPDATE` à `cashless_app`, pas de `DELETE`). Audit
`OPERATOR_EMAIL_SETTINGS_UPDATED` (champs changés nommés, sans valeur du mot de passe) et
`OPERATOR_TEST_EMAIL_SENT` (résultat).

**Invariants** : le mot de passe n'apparaît que scellé en base et en clair dans la mémoire de l'essai, mis à zéro
après ; un `PUT` sans mot de passe garde le scellé en place ; un premier `PUT` sans mot de passe laisse `NULL` (essai
refusé `409 SMTP_PASSWORD_MISSING`).

## 2. Indicateurs du prestataire (lecture, aucun stockage)

- `events_live` (nombre), `organizers_live` (organisateurs distincts de ces événements).
- `topups_today` : `total`, `app` (montants en unités mineures, par devise) ; jour = date locale de chaque événement.
- `devices` : `online`, `offline` (terminaux `ACTIVE` des événements `LIVE`).
- `payouts_to_process` : `to_validate` (droits disponibles > 0), `to_pay` (versements `INITIATED`).
- `alerts[]` : `{kind: APP_TOPUP_TO_REFUND | EVENT_ENDED_STILL_LIVE, count, event_id?}`.
- `live_events[]` : `event_id`, `name`, `organizer_id`, `organizer_name`, `ends_at`, `topups_today`, `topups_today_app`,
  `open_anomalies`.

## 3. Grand livre de l'app, partiel (lecture)

- `mode` : `customer_app_mode` résolu au niveau du prestataire.
- `by_method[]` : `method` (WAVE, ORANGE_MONEY, CARD), `succeeded_amount`, `count` (achats `CUSTOMER` réussis).
- `by_event[]` : `event_id`, `name`, `status`, `succeeded_amount`, `pending_amount`.
- `to_refund[]` : `anomaly_id`, `topup_id`, `method`, `amount`, `confirmed_at`, `phone_masked`
  (`+221 77 ••• 41 18`), `event_id`, `failure_reason`. Total et nombre.
- Montants par devise ; aucune action.

## 4. `customer_app_mode` (catalogue des réglages)

Clé `SETTINGS`, niveau `OPERATOR`, enum `NONE | MEDIA_TOPUP | MEDIA_TOPUP_QR | APP_WALLET`, défaut `NONE`.
Effectif pour un événement = plus restrictif entre le prestataire et `jurisdiction_profile.rules.app_modes_allowed`
(ordre `NONE < MEDIA_TOPUP < MEDIA_TOPUP_QR` ; `APP_WALLET` à part, permis seulement s'il est listé). Production :
`NONE` seul.
