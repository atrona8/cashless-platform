# Data model — 14h

Aucune table ni migration. Formes de réponse (contrat) :

- `MerchantEvent` : `event_id`, `participation_id`, `name`, `status` (EventStatus), `starts_at`, `ends_at`,
  `timezone`. Invariant : seulement les événements où le commerçant a une participation.
- `BlockedVendor` : `vendor_id`, `display_name`, `merchant_id`, `locked_since` (date-heure ou null). Invariant : jamais
  `pin_hash`, `failed_attempts`, `locked_at` brut ; commerçants participants de l'événement seulement.
- `AuditEvent` : `audit_id` (texte de `id`), `occurred_at`, `actor_id`, `actor_role`, `action`, `object_type`,
  `object_id`, `before`, `after`, `approver_id`, `origin`, `request_id`. Invariant : jamais `chain_key`, `seq`,
  `prev_hash`, `row_hash` ; portée = prestataire de la personne, ou lignes de la plateforme.
- `PlatformIdentitySettings` : `issuer`, `vendor_pin_max_attempts`, `approval_token_ttl_seconds`,
  `approval_token_single_use`, `device_token_signer` {`provider`, `key_id`}, `sms_providers` [{`name`, `fake`}].
  Invariant : liste fermée, aucun secret.
- Élargi : `DeviceAdmin` (inchangé) lisible par `SUPERVISOR` si `event_id` ∈ événements de ses rattachements `EVENT`.
