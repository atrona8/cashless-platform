# Research — 14h (lectures et droits)

## R1 — Événements du commerçant
- **Decision**: `GET /merchants/{merchant_id}/events` (`listMerchantEvents`), `MERCHANT_ADMIN` seul ; le commerçant
  vient du rattachement `MERCHANT` de la personne (`role_assignment`), jamais d'un paramètre libre : un
  `merchant_id` hors de ses rattachements → 404. Source : `participation` jointe à `event`, RLS du prestataire.
- **Rationale**: décision du porteur (pas d'ouverture de `listEvents`) ; `listEventSales` et `getPartyStatement`
  admettent déjà `MERCHANT_ADMIN` et bornent au commerçant (11b) — à vérifier par test, pas à recoder.
- **Alternatives considered**: ouvrir `listEvents` filtré (refusé par le porteur).

## R2 — Terminaux du superviseur
- **Decision**: `x-roles` de `listDevices` et `getDevice` + `SUPERVISOR` ; `deviceScope` (device-admin.service.ts)
  gagne la branche `SUPERVISOR` + `scopeType = 'EVENT'` → filtre `device.event_id = ANY(events rattachés)`. Les
  écritures (`suspend`, `revoke`, `reactivate`) gardent leurs rôles actuels.
- **Rationale**: même mécanisme que le périmètre de l'organisateur ; aucun droit de base nouveau (le rôle applicatif
  lit déjà `device` dans le prestataire).

## R3 — Vendeurs bloqués
- **Decision**: `GET /events/{event_id}/blocked-vendors` (`listEventBlockedVendors`), `SUPERVISOR` (rattaché à
  l'événement) et `OPERATOR_ADMIN` ; lit `vendor_public` (`locked = true`) des commerçants participants ; heure par la
  dernière ligne d'audit `VENDOR_LOCKED` de l'objet (nullable).
- **Rationale**: `locked_at` et `failed_attempts` sont retirés au rôle applicatif (0031) ; l'audit est déjà lisible
  dans le prestataire. Lecture seule (décision du porteur).

## R4 — Journal d'audit
- **Decision**: `GET /audit-events` (`listAuditEvents`), `PLATFORM_ADMIN` et `OPERATOR_ADMIN`. Prestataire : rôle
  applicatif, RLS `tenant_isolation` (son `operator_id`). Plateforme : rôle de la plateforme, politique existante
  `platform_read` (`operator_id IS NULL`). Filtres `from`, `to`, `actor_id`, `action`, `object_type`, `object_id` ;
  curseur sur `(occurred_at desc, id desc)` ; colonnes de chaîne jamais rendues.
- **Rationale**: décision du porteur du 08/12/2026 (DM plan) : aucun droit de base élargi ; la lecture croisée attend
  la mission P.
- **Alternatives considered**: politique de lecture de tout `audit_log` pour la plateforme (refusée).

## R5 — Réglages d'identité
- **Decision**: `GET /platform/identity-settings` (`getPlatformIdentitySettings`), `PLATFORM_ADMIN` ; liste fermée :
  `issuer` (configuration OIDC), `vendor_pin_max_attempts` (5, règle de 0031), jetons d'approbation (durée et usage
  unique, tels que la garde de réauthentification les applique), `device_token_signer` (`provider` et identifiant de
  clé, jamais la clé), `sms_providers` (noms des fournisseurs de la chaîne OTP et indicateur « faux » hors production).
  Le compte SMS par prestataire n'existe pas : rendu absent, manque nommé à l'écran.
- **Rationale**: aucune donnée stockée nouvelle ; test « aucun secret » sur la réponse.

## R6 — Mon compte
- **Decision**: aucune opération nouvelle : `getStaffProfile` (nom, rattachements) + lien `<issuer>/account` (console
  de compte Keycloak : mot de passe, double authentification, sessions).

## Adversarial pass
Aucune dépendance ajoutée ; l'élargissement de droit est une décision du porteur, borné et testé : passe
contradictoire différée à la revue des lots (relecteur distinct + revue post-fusion, règle 4).
