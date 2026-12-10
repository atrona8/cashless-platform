# Data Model: Back-office, écrans restants (14m)

Toutes les tables : `operator_id`, RLS `ENABLE` + `FORCE`, politique `tenant_isolation` (sauf mention), droits dans
`post-roles.sql` § 22 (jamais dans une migration).

## sale_reversal_request (SUP-08)

| Champ | Type | Règle |
|---|---|---|
| id | uuid | PK |
| operator_id, event_id | uuid | portée |
| transaction_id | uuid | vente PURCHASE visée |
| device_id, vendor_id, vendor_session_id | uuid | demandeur (terminal de la vente) |
| reason | text | liste fermée `REVERSAL_REASONS` |
| note | text | ≤ 140 |
| status | text | `PENDING` → `VALIDATED` ou `REFUSED` (terminal) |
| decided_by | uuid | superviseur ; nul seulement en refus automatique |
| decided_at | timestamptz | |
| refusal_reason | text | 10-200 caractères, ou `EVENT_CLOSED`, `ALREADY_REVERSED` |
| reversal_tx_id | uuid | écriture d'annulation (si `VALIDATED`) |
| created_at | timestamptz | |

Invariants : une seule demande `PENDING` par vente (index unique partiel) ; `VALIDATED` ⇒ `decided_by`, `decided_at`,
`reversal_tx_id` ; une seule annulation par vente (moteur, `reverses_id`) ; aucune demande hors LIVE ; les demandes
`PENDING` passent `REFUSED/EVENT_CLOSED` quand l'événement quitte LIVE/CLOSING (déclencheur).

## Portefeuille bloqué (OPE-14), vue sans table

`wallet` + `psp_chargeback` (`wallet_blocked`, `unblocked_by_request IS NULL`) + `psp_topup` : `wallet_id`,
`event_id`, `ledger_id`, `currency`, `blocked_at`, `cause` (`CHARGEBACK` ou `CHARGEBACK_AND_OTHER`), `chargeback_count`,
`chargeback_amount`, `unblockable`, `pending_request_id`. Déblocage : demande `WALLET_UNBLOCK` à deux `OPERATOR_ADMIN`.

## event_reminder (COM-08, SPEC 2.0 S38)

| Champ | Règle |
|---|---|
| event_id, expected_step | UNIQUE ; `expected_step` ∈ CLOSING, RECONCILING, SETTLING, CLOSED |
| trigger | LIVE_OVERDUE, NEXT_STEP_READY, SYNC_DEADLINE |
| reminder_count, last_sent_at, next_due_at | cadence |
| escalated_at | une fois par (événement, étape) |
| resolved_at, resolved_reason | STEP_REACHED, CLOSED ; jamais rouvert |

## staff_notification (COM-08)

`id`, `operator_id`, `recipient_user_id`, `kind` (CLOSING_REMINDER, CLOSING_ESCALATION), `event_id`,
`expected_step`, `reminder_no`, `created_at`, `read_at` (nul = non lu). UNIQUE (event_id, expected_step, kind,
reminder_no, recipient_user_id) = idempotence. Aucun texte stocké (libellés à la lecture). Lecture : la personne
seulement.

## notification_delivery (COM-08)

`notification_id`, `channel` (EMAIL, SMS), `status` (PENDING, SENT, FAILED, SKIPPED), `attempts` (≤ 5),
`failure_code` (liste fermée), `claimed_until`, `next_attempt_at`, `sent_at`. UNIQUE (notification_id, channel).
Accès : `cashless_notifier` par fonctions seulement.

## operator_sms_account (PLT-09)

`operator_id` PK, `provider` (liste fermée), `sender_id` (≤ 11 alphanumériques ou E.164), `secret_sealed`
(`enc:v1:…`, jamais relu par une lecture), `secret_set_at`, `active`, `config_version`, `last_test_at`,
`last_test_ok`, `last_test_failure_code`, `last_test_config_version`, essais récents (limite en base), `updated_at`,
`updated_by`. CHECK : actif ⇒ secret posé et dernier essai réussi sur la version courante. Politique nominative pour
`cashless_platform`.

## cashier_activation_code (ORG-12)

`id`, `operator_id`, `user_id` (caissier), `code_hmac`, `expires_at` (+72 h), `attempts` (0, pour la mission E),
`used_at`, `cancelled_at`, `created_by`, `created_at`. Un seul code ouvert par caissier (émettre annule le précédent).
Jamais le code en clair.

## Traces d'audit nouvelles

`SALE_REVERSAL_REQUESTED`, `SALE_REVERSAL_VALIDATED`, `SALE_REVERSAL_REFUSED`, `OPERATOR_SMS_ACCOUNT_UPDATED`,
`OPERATOR_SMS_ACCOUNT_ACTIVATED`, `OPERATOR_SMS_ACCOUNT_DEACTIVATED`, `OPERATOR_SMS_TEST_SENT`,
`AUDIT_READ_BY_PLATFORM` (dans la chaîne du prestataire, `after = {reason, filters, page_size}`),
`CASHIER_ACCESS_CODE_ISSUED` (sans code ni empreinte).
