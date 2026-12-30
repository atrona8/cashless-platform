# Diagramme de classes — modèle du domaine

> Modèle des entités métier tel qu'il est **réellement** dans le schéma SQL (source normative, SPECIFICATION §0.3) :
> `packages/ledger-sql/schema_grand_livre_cashless.sql` et les migrations 0002 à 0020 (missions 1 à 4, état du
> 16/10/2026, correctif post-fusion n° 1 compris ; mission 4 mergée le 16/10/2026, dans `main` par la PR #3).
> Complément du 12/11/2026 (review de la mission 8, 25 lots approuvés ; mission dans `main` par la PR #12 le 13/11/2026) : section 4 sexies recalée sur les migrations réelles `0058` à `0072` de la branche `feat/passerelle-locale` (8 tables nouvelles, 103 au total). Complément du 05/11/2026 (plan de la mission 8) : section 4 sexies prévue. Complément du 21/10/2026 : migrations 0021 à 0027, 0029 et 0030 de la mission « Identité et enrôlement des
> terminaux » (mergée, dans `main` par la PR #4 le 22/10/2026), section 4 bis. Seuls les attributs utiles à la compréhension sont montrés ; les
> colonnes techniques (horodatages de création, empreintes de chaîne, compteurs internes) sont omises.
>
> Conventions : chaque table porte `operator_id` (cloisonnement par partenaire, RLS) — non répété sur chaque classe.
> Montants en unités entières (`bigint`, XOF sans décimales). Les secrets n'apparaissent jamais en clair : seules des
> empreintes (`*_hash`) ou des chiffrés (`*_enc`) sont stockés.
>
> Rendu : Mermaid (aperçu Markdown de VS Code, GitHub). Aucun outil de diagramme de classes n'est prévu dans
> `.docmeta/diagram-style-routing.md` ; Mermaid y est le repli par défaut.
> Complément du 16/11/2026 (mission 9a consolidée sur `feat/remboursements`, squash `bf0b6376`) : section 4 septies recalée sur les migrations `0081` et `0082` (`refund_request`, colonnes ajoutées à `otp_challenge`) ; section 5 complétée : `refund_request` et les 5 tables de `0080` (comptes festivaliers, servis hors Spec Kitty le 10/11/2026), 109 tables au total. Dans `main` par la PR #15 le 16/11/2026.
> Complément du 17/11/2026 (mission 9b, review terminée puis consolidée sur `feat` le 17/11/2026, squash `b4b81d8c`, dans `main` par la PR #18 le 18/11/2026 ; section 5 complétée : 3 tables, 112 au total) : section 4 octies recalée sur le code réel (tables `closing_step`, `statement_import`, `account_mapping` ; colonnes ajoutées à `payout` et `external_statement_line` ; déclencheur de `refund_request`) ; migrations réelles `0083` à `0088` sur la branche de la mission, pas encore dans `main`.
> Complément du 23/11/2026 (mission 9c, relue le 23/11/2026, non fusionnée) : aucune table nouvelle (114 tables inchangées) ; colonne réalisée par la migration `0100` sur la lane `f` : `event.cash_partial_refund_enabled boolean NOT NULL DEFAULT false` (sans CHECK), plus l'index partiel `journal_transaction_partial_refund_idx` ; pas encore dans `main`. Les rendus partiels sont des `WALLET_REFUND` marqués par `metadata.partial_cash_refund = 'true'`. Diagramme de classes non modifié.
> Complément du 25/11/2026 (mission 11b, relue le 25/11/2026 (11 lots sur 11 approuvés ; WP11 au cycle 2, `e32df355`, tout le code réuni dans la lane k), non acceptée, non fusionnée) : **table et colonnes LIVRÉES par les migrations `0101` et `0102`** (dans la lane k, pas encore dans `main`) : table de plateforme `phone_model` (`manufacturer`, `model`, `nfc_level` `RECOMMENDED` ou `TOLERATED`, `measured_at`), colonnes `device.manufacturer` et `device.model`, colonnes de classement `anomaly.classified_by`, `classified_at`, `classification_reason` ; vues `sale_overview` et `anomaly_overview` (`security_invoker`). Diagramme de classes non redessiné.
> Complément du 02/12/2026 (mission A `passerelle-v2`, relue le 02/12/2026 (6 lots sur 6 approuvés), non acceptée, non fusionnée) : **une table de plateforme nouvelle, `gateway_v2_switch`**, réalisée par la migration `0103` (lane `f`, pas encore dans `main`) : `operator_id uuid` (clé primaire, référence `party(id)`), `enabled boolean NOT NULL`, `changed_at timestamptz` ; absence de ligne = fermé ; aucun droit à un rôle applicatif (seul le propriétaire de la base l'écrit ; OP-N218). Aucune colonne ajoutée ailleurs ; un déclencheur `ledger_insert_central_only` est posé sur `ledger` (BEFORE INSERT). Section 5 complétée ; diagramme de classes non redessiné.
> Complément du 02/12/2026 (mission B `retrait-remboursements`, plan finalisé le 02/12/2026, **prévu, non implémenté**) : migration `0104` prévue ; la table `refund_request` (et `refund_request_iban_sealed`) sera **supprimée** avec ses fonctions ; garde sur l'historique (D2) : `journal_transaction.type` garde `WALLET_REFUND` et `BREAKAGE_REVERSAL` mais `post_transaction` les refuse (`CL001`), `REFUND_WINDOW` reste dans l'enum `event_status` sans transition, colonnes `late_claims_until`, `refund_deadline` et réglages de remboursement plus lues ni écrites, comptes `L-ESP-A-RENDRE` déjà créés conservés mais plus créés, contraintes `NOT VALID` sur `approval_request.action`, `anomaly.kind`, `otp_challenge.purpose`, `jurisdiction_profile.breakage_destination` ; un grand livre `LOCKED` refuse toute écriture (`CL003`). Diagramme de classes et sections 4 septies et 4 octies non modifiés tant que rien n'est codé : à recaler à la review.
> Complément du 03/12/2026, recalé le 04/12/2026 (mission J `conversion-uv`, **implémentée, review terminée le 04/12/2026, acceptée (`0c8408c6`) et fusionnée sur `feat/conversion-uv` (`ad10ed58`) le 04/12/2026, dans `main` par la PR #40 (`c62a8b52`) le 04/12/2026**) : migrations `0106_platform_ledger.sql` à `0109_desk_debt_open_at_definer.sql`, puis `0110_issuance_coverage_spec.sql` (revue post-fusion, ADR-316 : garde 5 et écart selon la formule de la spec ; vue `issuance_coverage` + `spent`, `breakage`, `other_out`) (code dans les lanes) ; nouvelle colonne `ledger.funds_model` (`LEGACY` / `PLATFORM`, `LEGACY` pour les grands livres existants) ; nouveau compte de passage `C-CONVERSION` (famille `SUSPENSE`, `purpose` `CONVERSION`) ; nouveau type `journal_transaction.type` `DESK_DEBT_TO_OPERATOR` (débit `L-OPE-PERTES`, crédit `A-TRANSIT`) ; en `PLATFORM`, titulaire de `A-BANQUE` et `A-PSP-*` = plateforme, titulaire de `A-CAISSE-*` et `A-TRANSIT` = détenteur du guichet ; `event.issuer` plus lu ; nouvelles vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` ; nouvelle action d'approbation `DESK_DEBT_WRITEOFF` et réglage `desk_debt_writeoff_delay_days` (15, provisoire). `funds_model` est aussi sur `event` (déclencheur `event_funds_model_frozen`) ; garde de conversion dans `post_transaction` (`CL001` : UV sans argent reçu ; `C-CONVERSION` non soldé : `CL007`) ; `desk_debt_writeoff_open_at` en `SECURITY DEFINER` (0109). Diagramme de classes et sections 4 septies et 4 octies non redessinés : à recaler à la fusion.
> Complément du 25/12/2026 (mission MU `modele-unique`, ✅ **fusionnée dans `main` le 26/12/2026 par la PR #87 (`5dd92410b` ; squash `32a1fdfd7`, 16 lots)**) : la colonne `funds_model` décrite ci-dessus est **supprimée** d'`event` et de `ledger` (`0149_drop_funds_model.sql`) ; déclencheurs `ledger_platform_holder_guard` et `account_platform_holder_guard` (`0146`) ; nouvelle table `psp_settlement` et action `PSP_SETTLEMENT` (`0148`) ; nouvelle vue `operator_payout_justification_detail` (`0147`). Schéma complet : `packages/ledger-sql/schema_consolide.sql`.
> Complément du 04/12/2026 (mission 14b `back-office-ecritures-01M90MS5`, **implémenté, en cours de fusion** ; migration `apps/back-office/db/migrations/001_sessions.sql`) : aucune table du grand livre ; les tables `staff_session` et `pending_login` vivent dans une base séparée `cashless_bo`, hors de `packages/ledger-sql` et hors du périmètre de ce diagramme (décrites dans `kitty-specs/back-office-ecritures-01M90MS5/data-model.md`).
> Complément du 08/12/2026 (mission 14i `back-office-appels-redevance-01M9ATR7`, revue terminée, non fusionnée) : 4 tables nouvelles, migrations `0112` à `0114` : `stand_call` (appel d'un stand : événement, terminal, point de vente, motif, statut `OPEN`/`TAKEN`/`CLOSED`, prise et clôture), `royalty_line` (une ligne par événement clôturé, montants figés, statut `TO_VALIDATE`/`TO_PAY`/`PAID`/`BLOCKED`/`CONTESTED`, aucun lien avec le grand livre), `royalty_contest_delay` (délai de contestation par partenaire, 1 à 90 jours) et `closed_day` (jours fermés par pays, sans `operator_id`) ; un déclencheur sur `event` crée la ligne au passage `CLOSED`. Les blocs Mermaid ne sont pas régénérés ici : régénération à faire à la consolidation de la mission.
> Complément du 09/12/2026 (mission 14k `back-office-finition-01M9DCFY`, revue terminée, 19 lots approuvés, non fusionnée) : migration `0115_backoffice_finition.sql`, **aucune table ni colonne nouvelle** ; une seule fonction `revoke_platform_admin(p_actor, p_assignment, p_origin, p_request_id)` (SECURITY DEFINER, verrou des attributions `PLATFORM_ADMIN` actives avant le compte, codes `CL001` et `CL071` à `CL074`, audit `PLATFORM_ADMIN_REVOKED` sur `role_assignment`) ; `EXECUTE` accordé par `post-roles.sql` § 21. Le modèle des entités de `role_assignment`, `app_user` et `audit_log` est inchangé.
> Complément du 10/12/2026 (mission 14m `back-office-ecrans-restants-01M9EW0F`, **acceptée le 10/12/2026, consolidée, revue post-fusion faite (PASS WITH NOTES), non mergée dans `main` ; 17 lots approuvés**) : **six tables réalisées**, migrations `0116` à `0121` de la lane `lane-planning` (pas encore dans `main`; `0121` hors plan : corrections de fonctions, aucune table) : `sale_reversal_request` (demande d'annulation : vente, terminal, motif, état `PENDING`/`VALIDATED`/`REFUSED`), `event_reminder` (rappel par événement et étape attendue), `staff_notification` (notification par personne, lu ou non), `notification_delivery` (envoi par canal, accès par fonctions seulement pour `cashless_notifier`), `operator_sms_account` (compte SMS, secret scellé) et `cashier_activation_code` (empreinte du code, 72 h) ; toutes avec `operator_id` et RLS `ENABLE` + `FORCE`. Blocs Mermaid non redessinés ici (régénération à la consolidation) ; détail dans `kitty-specs/back-office-ecrans-restants-01M9EW0F/data-model.md`.
> Complément du 11/12/2026 (mission C `guichet-deux-detenteurs-01M9K9KD`, 📐 **planifiée**, rien n'est codé) : la migration prévue `0123_desk_other_payment.sql` ajoutera trois tables (`other_payment`, `receipt_photo` avec photo chiffrée `bytea`, `cash_session_other_count`), le type d'écriture `TOPUP_OTHER`, le but de compte `OTHER_PAYMENT` (comptes `A-AUTRE-*`), deux colonnes de seuils sur `event` et étendra les vues `desk_debt` et `issuance_coverage` ; classes non redessinées avant l'implémentation (détail : `kitty-specs/guichet-deux-detenteurs-01M9K9KD/data-model.md`).
> Complément du 12/12/2026 (mission K `profil-utilisateur-01M9MNK0`, ✅ **mergée dans `main` le 13/12/2026 (PR #66), revue post-fusion PASS WITH NOTES** ; migrations réelles `0126_user_profile.sql` et `0127_user_profile_functions.sql`, le plan disait `0124`) : la migration `0126` ajoute quatre tables (`customer_profile` clé `customer_id`, `staff_profile` clé `user_id` avec `operator_id` NULL permis, `profile_photo` avec photo chiffrée `bytea`, `staff_phone_challenge`), la colonne `app_user.phone_verified_at`, la colonne `purpose` de `otp_challenge` (colonnes `last_activity_at` et `anonymized_at` sur les deux profils, E8), et la migration `0127` les fonctions `SECURITY DEFINER` du personnel, `customer_phone_apply`, `event_audience_stats` et `purge_expired_profiles` ; classes non redessinées (détail : `kitty-specs/profil-utilisateur-01M9MNK0/data-model.md`).
> Complément du 15/12/2026 (mission E `personnel-droits-01M9R1ES`, ✅ livrée, acceptée le 15/12/2026 (`b7882bffb`) et consolidée sur `feat/personnel-droits` (squash `67e7c81b1`) ; dans `main` par la PR #70 le 15/12/2026 (`8a858bedd`)) : les migrations `0128_staff_rights` (gardes : dernier `OPERATOR_ADMIN`, exclusion `CASHIER`/`SUPERVISOR`, fin des rôles d'événement à `CLOSED`, réactivation), `0129_staff_login` (cinq tables `vendor_activation_code`, `staff_mirror_account`, `staff_pin_lock`, `staff_session`, `approval_token_grant`, toutes avec `operator_id` et RLS forcée, écritures par fonctions `SECURITY DEFINER` ; `vendor.pin_hash` nullable), `0130_edge_staff_session` (réplication) et `0131` (`party_merchant_has_parent` : `parent_id` obligatoire pour les commerçants, rempli par `0128`) ; SQLSTATE `CL086` à `CL092`. Diagramme de classes non régénéré. Détail : `kitty-specs/personnel-droits-01M9R1ES/data-model.md`.
> Complément du 23/11/2026 (mission 10a relue, 11 lots approuvés, non fusionnée) : section 4 decies réalisée sur les migrations `0096` à `0099` (lane `k`) ; `printed_number` est en `0097` (et non `0098` comme prévu au plan) ; section 5 : `otp_channel_attempt`, 114 tables au total.
>
> Complément du 15/12/2026 (mission AU `corrections-audit-01M9XGQ7`, implémentée, revue, consolidée sur feat le 16/12/2026 (ae4b3bdf9) ; recalé le 16/12/2026) : `app_user.kc_sync_pending` (marque « à synchroniser dans le royaume `cashless` », migration `0134_audit_corrections`, posée à la réactivation, effacée par le travailleur) ; fonctions DEFINER de pose, lecture, effacement et `staff_mirror_register_missing` ; aucune table ajoutée. Vue globale non redessinée.
> Complément du 29/12/2026 (mission AL, dans `main` par la PR #89 le 29/12/2026 (`10684d361`)) : section 4 duodecies, migrations `0150` à `0164`.

## 1. Organisation, événements et identité

`Party` est une table unique pour tous les acteurs ; son `kind` distingue plateforme, partenaire, organisateur,
commerçant et festivalier. Un partenaire (`OPERATOR`) possède tout ce qui suit.

```mermaid
classDiagram
  direction LR
  class Party {
    uuid id
    text kind  PLATFORM|OPERATOR|ORGANIZER|MERCHANT|CUSTOMER
    uuid parent_id
    text legal_name
    text country_code
  }
  class Contract {
    text kind
    int version
    timestamptz valid_from
    text platform_fee_mode
    text offline_loss_bearer
    text chargeback_bearer
  }
  class JurisdictionProfile {
    text country_code
    int version
    bigint max_wallet_balance
    bigint kyc_threshold
    text breakage_destination
  }
  class Event {
    text name
    text currency
    text status
    text identity_mode
    text[] activation_modes
    text lost_media_policy
    bigint cash_refund_single_max
  }
  class MerchantParticipation {
    text link_type
    text pitch_fee_mode
    bigint pitch_fee
  }
  class PointOfSale {
    text name
  }
  class Device {
    text kind
    text app_mode
    text os
    text serial
    text status
    bigint last_seq
    bytea public_key
    bytea agreement_public_key
    bytea cert_sha256
    bool personal_phone
  }
  class FeeRule {
    text scope_type
    text basis
    int rate_bps
    bigint fixed_amount
    int version
  }
  class AppUser {
    text issuer
    text subject
    text email
    text status
  }
  class RoleAssignment {
    text role
    text scope_type
    uuid scope_id
  }
  class KycVerification {
    text method
    text status
    date id_expires_on
  }

  Party "1" --> "*" Party : partenaire de
  Party "1" --> "*" Contract : contrepartie
  Party "1" --> "*" Event : organise
  Event "*" --> "1" JurisdictionProfile : législation
  Event "1" --> "*" MerchantParticipation
  Party "1" --> "*" MerchantParticipation : commerçant
  MerchantParticipation "1" --> "*" PointOfSale
  Event "1" --> "*" Device : affecté à
  PointOfSale "1" --> "*" Device
  AppUser "1" --> "*" RoleAssignment : tient
  Party "1" --> "*" KycVerification : festivalier
  FeeRule ..> Contract : portée
  FeeRule ..> Event : portée
```

## 2. Grand livre

Un grand livre par événement (et par devise). Toute écriture est une `JournalTransaction` équilibrée : la somme de
ses `Posting` vaut zéro. Les soldes en cache (`AccountBalance`) sont recalculables depuis les lignes.

```mermaid
classDiagram
  direction LR
  class Ledger {
    text scope_type
    uuid scope_id
    text currency
    text status
    text debit_authority  CENTRAL|EDGE
    int authority_epoch
  }
  class Account {
    text code
    text family
    text purpose
    char normal_side
    bool allow_negative
  }
  class AccountBalance {
    bigint balance
  }
  class Wallet {
    text status
    boolean other_block  blocage hors contestation
    uuid customer_id  null = anonyme
  }
  class JournalTransaction {
    text type
    text idempotency_key
    text source  ONLINE|OFFLINE_SYNC|...
    timestamptz occurred_at
    uuid created_by
    uuid approved_by
  }
  class Posting {
    smallint line_no
    bigint amount  somme = 0
    text memo
  }
  class Payout {
    bigint amount
    text method
    text status
    uuid initiated_by
    uuid approved_by
  }

  Ledger "1" --> "*" Account
  Ledger "1" --> "*" Wallet
  Wallet "1" --> "2..*" Account : payé, offert
  Account "1" --> "1" AccountBalance
  Ledger "1" --> "*" JournalTransaction
  JournalTransaction "1" --> "2..*" Posting
  Posting "*" --> "1" Account
  JournalTransaction "0..1" --> "0..1" JournalTransaction : contre-passe
  Ledger "1" --> "*" Payout
  Payout ..> JournalTransaction : initiée, réglée
```

## 3. Bracelets (mission 4)

Un bracelet appartient à un lot ; il est rattaché à un portefeuille par devise (`MediaAssignment`, historisé). Le mot
de passe de la puce n'est stocké que chiffré sous une clé de données (`TagDataKey`), elle-même chiffrée par le KMS.
Le code imprimé n'est connu que par son empreinte.

```mermaid
classDiagram
  direction LR
  class MediaBatch {
    text kind  PUBLIC|STAFF|VIP
    int quantity
    int key_index
    text status
    text reuse_policy  SINGLE_USE|PERSONAL|POOL
    bigint deposit_amount
    text deposit_mode  FROM_BALANCE|SEPARATE
    bigint preload_promo_amount
  }
  class Media {
    text status  PERSONALIZED|ISSUED|ACTIVE|SUSPENDED|BLACKLISTED|REPLACED|RELEASED|RETIRED|DESTROYED
    bytea token_hash
    bytea nfc_uid
    int key_index
    text deposit_status  NONE|DUE|HELD|REFUNDED|FORFEITED
    bigint deposit_held
    bytea pwd_pack_enc
    bytea claim_code_hash
  }
  class MediaAssignment {
    text currency
    timestamptz assigned_at
    timestamptz released_at
    text release_reason
  }
  class MediaTap {
    bigint counter
    text mode  ONLINE|OFFLINE
    timestamptz received_at
  }
  class TagKey {
    int key_index
    text kms_key_ref
    text status
    text scope  SHARED|DEDICATED
  }
  class TagDataKey {
    int version
    bytea encrypted_dek
    text status  ACTIVE|DECRYPT_ONLY|RETIRED
  }
  class ClaimCode {
    bytea code_hash
    timestamptz associated_at
    timestamptz invalidated_at
  }
  class MediaClaim {
    text status  PENDING|CONFIRMED|EXPIRED|CANCELLED
    bytea confirmation_hash
    int attempts  max 5
    timestamptz expires_at
    bigint confirmed_tap_id
  }
  class ClaimAttempt {
    text device_ref
    text outcome
  }

  MediaBatch "1" --> "*" Media
  MediaBatch "*" --> "1" TagKey : key_index
  TagKey "1" --> "*" TagDataKey : versions
  Media "*" --> "1" TagDataKey : chiffre le mot de passe
  Media "1" --> "*" MediaAssignment
  MediaAssignment "*" --> "1" Wallet
  Media "1" --> "*" MediaTap
  MediaTap "*" --> "0..1" JournalTransaction : consommée par
  MediaTap "*" --> "1" Device : lue par
  MediaBatch "1" --> "*" ClaimCode
  ClaimCode "0..1" --> "0..1" Media : associé à
  Media "1" --> "0..3" MediaClaim : en attente
  MediaClaim "0..1" --> "0..1" MediaTap : lecture consommée
  ClaimAttempt ..> ClaimCode : essai sur

  class Wallet
  class JournalTransaction
  class Device
```

## 4. Contrôle : approbations, anomalies, audit, configuration

Les opérations sensibles passent par une demande d'approbation à deux personnes (auteur ≠ valideur, contrôlé par la
base). Le journal d'audit est chaîné (chaque ligne porte l'empreinte de la précédente) et scellé.

```mermaid
classDiagram
  direction LR
  class ApprovalRequest {
    text action  REINSTATE_MEDIA|TAG_KEY_CREATE|...
    uuid target_id
    jsonb payload
    uuid requested_by
    uuid decided_by  ≠ requested_by
    text status  PENDING|APPROVED|REJECTED|EXPIRED|EXECUTED|FAILED
  }
  class Anomaly {
    text kind  CASH_TOPUP_OVER_LIMIT|RETIRED_IDENTITY|...
    bigint amount
    text status  OPEN|RESOLVED
  }
  class AuditLog {
    bigint seq
    uuid actor_id
    text actor_role
    text action
    jsonb before
    jsonb after
    uuid approver_id
  }
  class ConfigVersion {
    text scope_type
    uuid scope_id
    int version
    jsonb settings
  }
  class OfflinePolicy {
    text scope_type
    bool offline_enabled
    bigint max_per_sale
    bigint max_total_per_device
  }

  ApprovalRequest "0..1" --> "0..1" JournalTransaction : exécutée par
  Anomaly "*" --> "0..1" Media
  Anomaly "*" --> "0..1" Device
  Anomaly "*" --> "0..1" JournalTransaction : résolue par
  AuditLog ..> AppUser : auteur, valideur

  class JournalTransaction
  class Media
  class Device
  class AppUser
```

## 4 bis. Terminaux : enrôlement, jetons et nonces (mission « Identité et enrôlement des terminaux »)

Un code d'enrôlement (empreinte HMAC seulement) est consommé par un seul terminal ; chaque terminal a des familles de
jetons de rafraîchissement (empreinte SHA-256, rotation, grâce), un historique de statuts en ajout seul et des nonces
de requête. Les essais d'enrôlement servent aux limites et ne sont pas liés au terminal. Depuis la migration 0022,
`device` porte aussi la version de l'app, le type et le niveau d'attestation, la fin du certificat, le code consommé
et le motif du dernier statut ; `serial` est unique par partenaire parmi les terminaux non révoqués.

```mermaid
classDiagram
  direction LR
  class Device {
    text serial
    text status
    bytea cert_sha256
    timestamptz cert_not_after
    text attestation_kind
  }
  class DeviceEnrollmentCode {
    bytea code_hash
    text app_mode
    bool personal_phone
    timestamptz expires_at
    timestamptz used_at
  }
  class DeviceRefreshToken {
    uuid family_id
    bytea token_hash
    timestamptz consumed_at
    text revoked_reason
    timestamptz grace_used_at
  }
  class DeviceStatusHistory {
    text from_status
    text to_status
    text reason
  }
  class DeviceRequestNonce {
    bytea nonce
    timestamptz expires_at
  }
  class DeviceEnrollmentAttempt {
    bytea code_hash
    inet address
    inet address_key
    text result
  }
  class Event
  class PointOfSale
  class AppUser

  DeviceEnrollmentCode "*" --> "1" Event : affecte à
  DeviceEnrollmentCode "*" --> "0..1" PointOfSale
  DeviceEnrollmentCode "*" --> "1" AppUser : émis par
  DeviceEnrollmentCode "0..1" --> "0..1" Device : consommé par
  Device "1" --> "*" DeviceRefreshToken : familles
  DeviceRefreshToken "0..1" --> "0..1" DeviceRefreshToken : successeur
  Device "1" --> "*" DeviceStatusHistory
  DeviceStatusHistory "*" --> "0..1" AppUser : auteur
  Device "1" --> "*" DeviceRequestNonce
```

## 4 ter. Encaissement en ligne : vendeurs, catalogue, ventes attribuées (mission « Encaissement en ligne »)

Un vendeur appartient à un commerçant ; son PIN n'existe qu'en empreinte argon2id. Chaque essai est compté dans un
registre éphémère (30 s) avant la vérification ; une session de vendeur (12 h) est liée à un terminal, une seule ouverte
par terminal. Le catalogue d'un point de vente est modifié en place puis figé en versions immuables ; le terminal reçoit
une version et la base garde laquelle (`device_catalog_served`). Chaque vente a ses lignes (copie du libellé et du prix
de la version) et une attribution (vendeur, session, terminal, moyen) écrite par la base. Une demande de paiement QR
garde dans une table de détail sa session de vendeur, ses lignes et sa clé d'idempotence ; le jeton lui-même n'est
jamais gardé (empreinte seule dans `payment_request`).

```mermaid
classDiagram
  direction LR
  class Vendor {
    text display_name
    text pin_hash
    text status
    int failed_attempts
    timestamptz locked_at
  }
  class VendorPinCheck {
    timestamptz expires_at
    timestamptz used_at
  }
  class VendorSession {
    timestamptz opened_at
    timestamptz expires_at
    text closed_reason
  }
  class PointOfSaleCatalogPolicy {
    boolean merchant_manages
  }
  class CatalogCategory {
    text label_fr
    text label_en
    int position
    boolean active
  }
  class CatalogItem {
    text label_fr
    text label_en
    bigint unit_price
    int vat_rate_bps
    boolean active
  }
  class CatalogVersion {
    int version
  }
  class CatalogVersionItem {
    bigint unit_price
    int vat_rate_bps
  }
  class DeviceCatalogServed {
    int version
    timestamptz served_at
  }
  class SaleLine {
    int line_no
    int quantity
    bigint unit_price
    bigint line_total
  }
  class SaleAttribution {
    text channel
  }
  class PaymentRequestDetail {
    text idempotency_key
    jsonb lines
    int catalog_version
  }
  class Merchant
  class Device
  class PointOfSale
  class Transaction
  class PaymentRequest
  class AppUser

  Vendor "*" --> "1" Merchant : appartient à
  Vendor "*" --> "1" AppUser : créé par
  VendorPinCheck "*" --> "1" Vendor
  VendorPinCheck "*" --> "1" Device
  VendorSession "*" --> "1" Vendor
  VendorSession "*" --> "1" Device
  PointOfSaleCatalogPolicy "1" --> "1" PointOfSale
  CatalogCategory "*" --> "1" PointOfSale
  CatalogItem "*" --> "1" CatalogCategory
  CatalogVersion "*" --> "1" PointOfSale
  CatalogVersion "1" --> "*" CatalogVersionItem : fige
  CatalogVersionItem "*" --> "1" CatalogItem
  DeviceCatalogServed "*" --> "1" Device
  DeviceCatalogServed "*" --> "1" CatalogVersion
  SaleLine "*" --> "1" Transaction
  SaleLine "*" --> "1" CatalogVersionItem : prix de la version
  SaleAttribution "0..1" --> "1" Transaction
  SaleAttribution "*" --> "0..1" VendorSession
  SaleAttribution "*" --> "0..1" AppUser : valideur d'une annulation
  PaymentRequestDetail "0..1" --> "1" PaymentRequest
  PaymentRequestDetail "*" --> "1" VendorSession
```

## 4 quater. Caisses, recharges et PSP (mission « Recharges, caisses et PSP », 🔎 relue, 14 lots approuvés le 29/10/2026 ; accept/merge à venir)

> Tables créées par les migrations `0036` à `0038` de la mission (10 tables, comme prévu par
> `kitty-specs/recharges-caisses-psp-01M5YEBA/data-model.md`). Les migrations `0039` à `0042`, hors plan, ne créent aucune
> table : `0042` ajoute la colonne `wallet.other_block` et le déclencheur `wallet_block_cause_guard`. Recalé sur le code de la
> lane le 29/10/2026 ; le SQL fait foi.

Une caisse est le compte `A-CAISSE-<série>` d'un terminal `TOPUP_DESK`, inscrit dans `cash_desk` ; une garde sur
`posting` refuse toute écriture de ce compte sans session `OPEN`. Une session reçoit des comptages (à l'aveugle) et ses
transactions d'espèces ; sa fermeture écrit `CASH_CLOSE` et, si l'écart n'est pas nul, ouvre une anomalie `CASH_DIFF`.
Une configuration PSP est propre à un organisateur, un moyen et un fournisseur, au nom de la plateforme ; elle ne
garde qu'une référence de secret. Un événement choisit une configuration par moyen. Une recharge PSP garde la
configuration d'origine ; chaque notification authentifiée est conservée brute ; une contestation est rattachée à la
recharge d'origine.

```mermaid
classDiagram
  direction LR
  class CashDesk {
    text account_id
  }
  class CashSession {
    text status
    bigint counted_amount
    bigint expected_amount
    timestamptz opened_at
    timestamptz closed_at
  }
  class CashSessionCount {
    int count_no
    bigint counted_amount
  }
  class PspConfiguration {
    text method
    text provider
    text secret_ref
    text status
    boolean is_default
    int version
  }
  class EventPspSelection {
    text method
  }
  class PspTopup {
    text method
    bigint amount
    bigint fee_amount
    text status
    text provider_payment_ref
    timestamptz expires_at
    text failure_reason
  }
  class PspEvent {
    text provider_event_id
    text status
    text outcome
    int attempts
  }
  class PspChargeback {
    text provider_dispute_id
    bigint amount
    boolean wallet_blocked
    boolean late
  }
  CashDesk "1" --> "1" Account : caisse
  CashDesk "1" --> "1" Device
  CashSession "*" --> "1" CashDesk
  CashSession "*" --> "1" Device
  CashSession "*" --> "0..1" Transaction : CASH_CLOSE
  CashSession "*" --> "0..1" Anomaly : CASH_DIFF
  CashSessionCount "*" --> "1" CashSession
  CashSession "1" --> "*" Transaction : espèces rattachées
  PspConfiguration "*" --> "1" Party : titulaire
  EventPspSelection "*" --> "1" Event
  EventPspSelection "*" --> "1" PspConfiguration
  PspTopup "*" --> "1" Wallet
  PspTopup "*" --> "1" PspConfiguration
  PspTopup "0..1" --> "1" Transaction : TOPUP
  PspEvent "*" --> "1" PspConfiguration
  PspEvent "*" --> "0..1" PspTopup
  PspChargeback "*" --> "1" PspTopup
  PspChargeback "0..1" --> "1" Transaction : CHARGEBACK
```

## 4 quinquies. Hors ligne : snapshots, lots, anomalies (mission « Hors ligne : snapshots et lots », ✅ mergée sur feat (f3bef0c0, 05/11/2026), dans `main` par la PR #10 le 05/11/2026)

> **Recalée le 05/11/2026 sur les migrations réelles** `0043` à `0057` (`packages/ledger-sql/migrations`) : 10 tables
> nouvelles (`0044` : 4, `0045` : 1, `0046` : 3, `0047` : 1, `0048` : 1). `0043`, `0049` à `0057` ne créent aucune table
> (politique et contrainte, durcissement, annulation d'import, enveloppe de lecture, fonctions de lecture des
> changements de snapshot, index). Le SQL fait foi ; `data-model.md` du plan reste un instantané du 30/10/2026.

Un snapshot est une version par grand livre. Son contenu (une entrée par bracelet, mot de passe chiffré sous une clé par
version) est préparé comme brouillon par le processus `snapshot-content`, puis vérifié, signé et publié par
`snapshot-signer` ; la clé de la version est enveloppée pour chaque terminal. Un lot reçu du terminal garde le résultat
de chaque opération ; les numéros à réessayer ont une trace `RETRY`. Une anomalie hors ligne porte la partie qui supporte
la perte. Aucune table nouvelle n'est écrite directement par `cashless_app` : chaque écriture passe par une fonction
SECURITY DEFINER.

```mermaid
classDiagram
  OfflineSnapshot "1" --> "*" OfflineSnapshotEntry : contenu
  OfflineSnapshot "1" --> "*" OfflineSnapshotKey : enveloppe par terminal
  OfflineSnapshot "1" --> "*" OfflineSnapshotMediaLog : changements
  OfflineSnapshotDraft "0..1" --> "0..1" OfflineSnapshot : publié
  OfflineSnapshotAck "*" --> "1" Device
  OfflineSnapshotKey "*" --> "1" Device
  OfflineBatch "1" --> "*" OfflineOpResult : résultat par opération
  OfflineBatch "1" --> "*" OfflineBatchRetry : numéro à réessayer
  DeviceJournalImport "*" --> "1" Device : révoqué
  DeviceJournalImport "1" --> "1" ApprovalRequest : DEVICE_JOURNAL_IMPORT
  Anomaly "*" --> "0..1" OfflineBatch
  WalletStatusHistory "*" --> "1" Wallet
```

## 4 sexies. Passerelle locale : autorité, file, réplication (mission « Passerelle locale de site », ✅ mergée sur feat (9d5e4592, 12/11/2026), dans `main` par la PR #12 le 13/11/2026)

> **Recalée le 12/11/2026 sur les migrations réelles** `0058` à `0072` (`packages/ledger-sql/migrations`, lane `y` de la mission) : 8 tables
> nouvelles (`0058` : `edge_reference_change` ; `0060` : `edge_sync_batch`, `edge_sync_batch_result` ; `0061` : `edge_platform_setting` ;
> `0063` : `edge_pwd_pack_key`, `edge_pwd_pack`, `edge_staff_token_audit`, `edge_replication_horizon`). `0058` ajoute aussi des colonnes à
> `edge_gateway` (inscription, révocation, `reference_applied_seq`) et `0059` à `debit_authority_handover` (début du rendu, nombre
> d'opérations, numéro d'activation, filigrane) ; `0060` admet `VOID` dans `edge_sync_registry`. Les autres migrations (`0059`, `0061`
> à `0072`) ne créent aucune table : enveloppes et fonctions `edge_*`, correctifs, accès étroits `SECURITY DEFINER`. Aucun `.sql` généré
> n'est modifié. La base **locale** de la passerelle (schéma réduit, `edge-0001` à `edge-0010`) n'est pas une table du central : voir
> `kitty-specs/passerelle-locale-01M6NM1S/data-model.md`, partie B. Le SQL fait foi ; `data-model.md` reste un instantané du plan.

```mermaid
classDiagram
  class EdgeGateway { role PRIMARY/STANDBY ; statut ; cert_sha256 ; lan_url ; clé d'accord ; registered_at ; revoked_at ; reference_applied_seq }
  class DebitAuthorityHandover { état GRANTED/ACTIVE/RELEASE_REQUESTED/RELEASING/COMPLETED/FAILED/FORCED ; époque ; begun_releasing_at ; edge_seq_at_activation ; reference_watermark_seq }
  class EdgeSyncBatch { batch_id ; edge_seq_from..to (intervalle vide permis pour un lot d'ordres seuls) ; request_sha256 ; statut }
  class EdgeSyncBatchResult { edge_seq ; outcome dont VOID ; reason ; retryable }
  class EdgeSyncRegistry { edge_seq ; chaîne ; résultat, dont VOID }
  class EdgeReferenceChange { change_seq ; entity_kind ; entity_id }
  class EdgeReplicationHorizon { horizon par grand livre }
  class EdgePlatformSetting { plafonds de rejeu ; pack_delay_seconds }
  class EdgePwdPackKey { clé de contenu scellée pour la clé d'accord }
  class EdgePwdPack { pwd_pack_enc par bracelet ; media_version }
  class EdgeStaffTokenAudit { sujet ; émetteur ; jti ; secondes après expiration ; route }
  EdgeGateway "1" --> "*" DebitAuthorityHandover
  EdgeGateway "1" --> "*" EdgeSyncBatch
  EdgeSyncBatch "1" --> "*" EdgeSyncBatchResult
  EdgeSyncBatch "1" --> "*" EdgeStaffTokenAudit
  EdgeGateway "1" --> "*" EdgeSyncRegistry
  EdgeGateway "1" --> "0..1" EdgePwdPackKey
  EdgeGateway "1" --> "*" EdgePwdPack
  EdgeGateway "1" --> "*" EdgeStaffTokenAudit
  Ledger "1" --> "*" EdgeReferenceChange
  Ledger "1" --> "0..1" EdgeReplicationHorizon
```

## 4 septies. Remboursements des festivaliers (mission 9a, ✅ consolidée sur `feat/remboursements` le 16/11/2026, squash `bf0b6376` ; dans `main` par la PR #15 le 16/11/2026)

> **Recalée sur les migrations fusionnées sur `feat/remboursements`.** `0081_refund_requests.sql` : une table nouvelle (`refund_request`), deux colonnes ajoutées à `otp_challenge` (`purpose`, `subject_id`, CHECK `otp_challenge_purpose_subject`), trois fonctions (`refund_request_operator`, `promote_due_refund_requests`, garde d'insertion `refund_request_scope_guard`) ; `0082_replace_media_cash_due.sql` : `replace_media` seul (espèces dues suivent le bracelet neuf). Aucune nouvelle version de `post_transaction`. Le SQL fait foi.

```mermaid
classDiagram
  class RefundRequest { méthode WAVE/ORANGE_MONEY/BANK_TRANSFER ; msisdn ; autre numéro ; statut ; montant estimé ; frais ; hold_until ; vérification supplémentaire ; décision du titulaire ; référence externe ; motif }
  Wallet "1" --> "*" RefundRequest
  CustomerIdentity "1" --> "*" RefundRequest
  RefundRequest "0..1" --> "1" ApprovalRequest
  RefundRequest "0..1" --> "1" Transaction : WALLET_REFUND
  RefundRequest "0..1" --> "1" Transaction : REVERSAL de l'échec
  RefundRequest "0..1" --> "*" OtpChallenge : défi du titulaire
```

Invariants livrés : une demande ouverte au plus par portefeuille (index unique partiel), `PAID` exige une référence, `FAILED` un motif et une contre-passation, `REJECTED` un motif ; `AWAITING_HOLDER` exige `hold_until`, `BLOCKED` exige la décision `BLOCK`, numéro mobile en E.164, demandeur différent du valideur ; isolation par partenaire (RLS) ; aucun `DELETE`.

## 4 octies. Versements, rapprochements et clôture (mission 9b, ✅ consolidée sur `feat/versements-rapprochements-cloture` le 17/11/2026, squash `b4b81d8c` ; dans `main` par la PR #18 le 18/11/2026)

> **Recalée sur les migrations réelles de la lane finale (review du 17/11/2026), consolidée sur `feat`, au schéma de `main` depuis la PR #18 du 18/11/2026.** Source : `kitty-specs/versements-rapprochements-cloture-01M7JT4G/data-model.md`, corrigé par ADR-200 (unicité des lignes de relevé par compte). Migrations `0083` (`statement_import`, colonnes de `external_statement_line`, `import_statement_lines`, `match_statement_line`, `account_reconciliation`), `0084` (`closing_step`, conditions de statut, `record_closing_step`, `set_event_status`), `0085` (colonnes de `payout`, `create_payout_batch`, `settle_payout`, gardes), `0086` (`refund_request_transition_guard`, `refund_deposit*` à quatre arguments), `0087` (fonctions `ops_*`, `ops_raise_alert`), `0088` (`account_mapping`, `create_account_mapping_version`). Trois tables nouvelles. Le plan numérotait autrement (`0083` pour les étapes, `0085` pour le rapprochement). Les verrous du rapprochement prennent `refund_request` en premier (décision 14). Le SQL fait foi.

```mermaid
classDiagram
  class ClosingStep { événement ; étape (7) ; DONE ou NOT_APPLICABLE ; auteur ; date ; transactions écrites ; résumé des montants }
  class StatementImport { compte ; source ; empreinte du fichier ; date du relevé ; solde de clôture ; devise ; lignes créées, existantes, rapprochées }
  class AccountMapping { entité ; version ; valide dès ; usage ; type de transaction ; compte débit ; compte crédit }
  class Payout { bénéficiaire ; méthode ; montant ; statut INITIATED, CONFIRMED, FAILED ; numéro ou IBAN ; motif d'échec ; confirmé par }
  class ExternalStatementLine { compte ; source ; référence externe ; montant ; devise ; rapprochée }
  Event "1" --> "*" ClosingStep
  ClosingStep "0..1" --> "*" Transaction : écritures de l'étape
  Account "1" --> "*" StatementImport
  StatementImport "1" --> "*" ExternalStatementLine
  ExternalStatementLine "0..1" --> "1" Transaction : rapprochement
  ExternalStatementLine "0..1" --> "1" Anomaly : anomalie PSP représentée
  ApprovalRequest "1" --> "*" Payout : lot PAYOUT
  Payout "1" --> "*" Transaction : INITIATED, CONFIRMED ou FAILED
  Party "1" --> "*" AccountMapping : entité comptable
```

Invariants (testés en pgTAP) : une étape de clôture au plus une fois par événement (clé primaire, ajout seul) ; versements `INITIATED` non réglés ≤ droit net à l'initiation (`CL055`) ; une ligne `payout` change d'état une seule fois ; une ligne de relevé rapprochée au plus une fois, au même partenaire, grand livre et compte ; `refund_request` ne suit que son graphe, montant et frais figés après `PROCESSING` ; `cashless_app` sans `DELETE` ni `UPDATE` direct sur ces tables ; `cashless_maint` sans lecture de table. Isolation par partenaire (RLS `ENABLE` et `FORCE`).

## 4 nonies. Durcissements serveur (mission 11a, ✅ consolidée le 20/11/2026, squash `cdedcd48` ; dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`))

> **Réalisé, dans `main` par la PR #20 le 20/11/2026 (`27d0ec50`).** Sources : `kitty-specs/durcissements-serveur-01M7QAJD/data-model.md` et migrations `0090` à `0095`.

- `vendor_session` : contrainte `UNIQUE (id, vendor_id)` ; `sale_attribution` : clé étrangère `(vendor_session_id, vendor_id)` vers elle (`0090`, OP-N79).
- `media_batch` et `media` : aucune colonne nouvelle ; écriture par les fonctions `SECURITY DEFINER` `create_media_batch` et `update_media_batch` ; `cashless_app` perd `INSERT` et `UPDATE` sur `media_batch` (`0091`, OP-N60).
- `refund_request` : déclencheur `BEFORE INSERT` (état initial seulement pour `cashless_app`, `CL057`, `0092`) ; `refund_request.iban` et `payout.iban` ne portent plus qu'une valeur chiffrée : `CHECK … LIKE 'enc:v1:%'` **`NOT VALID`** (`0093`, OP-N140 ; OP-N155 : une ancienne ligne en clair ne change plus d'état, levée en 12b).
- `register_edge_gateway` rend `(gateway_id, ledger_id)` (`0094`, OP-N116).
- Table nouvelle `device_app_attest_key` (appareil, partenaire, identifiant de clé unique, clé publique SPKI, compteur, dates), RLS forcée, liée à `device` ; `enroll_device` accepte la clé ; `advance_app_attest_counter` fait avancer le compteur (`0095`, OP-N64, non levé).

```mermaid
classDiagram
  class vendor_session { id; vendor_id; UNIQUE(id, vendor_id) }
  class sale_attribution { vendor_session_id; vendor_id }
  class device { id }
  class device_app_attest_key { device_id; operator_id; key_id; public_key; counter }
  sale_attribution --> vendor_session : (vendor_session_id, vendor_id)
  device_app_attest_key --> device : device_id
```

## 4 decies. Serveur de l'app festivalier (mission 10a, 🔍 relue le 23/11/2026, non fusionnée)

> **Réalisé sur la lane `k`, pas encore dans `main`.** Source : migrations `0096` à `0099` de `packages/ledger-sql/migrations/`, `kitty-specs/serveur-app-festivalier-01M7WB69/data-model.md`.

- `kyc_verification` : table existante (schéma de référence), aucune colonne nouvelle ; écrite par `create_kyc_verification` et `revoke_kyc_verification` (`0096`, `SECURITY DEFINER`).
- `media.claim_key_version`, `claim_code.key_version`, `media_claim.key_version` : version du secret de l'empreinte, défaut 1 (`0097`) ; fonctions `reissuable_media` et `reissue_claim_codes` (rôle `cashless_claimadmin`, aucun droit de table), `claim_key_version_max` (refus de démarrage de l'API si la version configurée est inférieure).
- `media.printed_number` : texte facultatif `[A-Z0-9-]{1,32}`, unique par partenaire quand non NULL (`0097`, erreurs `CL064` et `CL065`) ; fonction `wallet_pending_offline_notice` (`0098`).
- Table nouvelle `otp_channel_attempt` (défi, canal `WHATSAPP`, `SMS_PRIMARY` ou `SMS_FALLBACK`, fournisseur, envoi, confirmation, motif d'échec en capitales ; jamais de code ; RLS forcée) (`0099`), avec `UNIQUE (id, operator_id)` ajouté à `otp_challenge` pour la clé composite.

```mermaid
classDiagram
  class media { claim_key_version; printed_number }
  class claim_code { key_version }
  class media_claim { key_version }
  class otp_challenge { id }
  class otp_channel_attempt { challenge_id; channel; provider; sent_at; confirmed_at; failed_reason }
  class kyc_verification { status; id_expires_on; revoked_by }
  otp_channel_attempt --> otp_challenge : challenge_id
  media_claim --> media : media_id
```

## 4 undecies. Compte d'envoi des e-mails du partenaire (mission 14f, plan du 07/12/2026, prévu, non implémenté)

> **Prévu, non implémenté.** Source : `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §1.

- Table nouvelle `operator_email_settings` (migration `0111`) : `operator_id` (clé, RLS par partenaire), `from_address`, `display_name` (sans retour à la ligne), `smtp_host`, `smtp_port` (25, 465, 587 ou 2525), `smtp_username`, `password_sealed` (`enc:v1:…`, jamais rendu), `password_set_at`, `last_test_at`, `last_test_ok`, `last_test_failure_code`, `updated_at`, `updated_by`. Droits `SELECT`, `INSERT`, `UPDATE`, pas de `DELETE` (`post-roles.sql`).

```mermaid
classDiagram
  class operator_email_settings { from_address; smtp_host; smtp_port; password_sealed; password_set_at; last_test_ok }
  class operator { id }
  operator_email_settings --> operator : operator_id
```

## 4 duodecies. Alignement sur la SPEC (mission AL `alignement-spec-01MAR4RK`, 🔍 dans `main` par la PR #89 le 29/12/2026 (`10684d361`))

> **Réalisé, dans `main` par la PR #89 le 29/12/2026 (`10684d361`).** Source : migrations `0150` à `0164` de `packages/ledger-sql/migrations/` et
> `schema_consolide.sql`. Huit tables nouvelles (150 au schéma consolidé, contre 142 au départ). Le SQL fait foi.

Une anomalie résolue a une seule résolution, demandée et validée par deux personnes ; après le versement unique, elle
peut avoir une compensation. Un vendeur est habilité sur tous les points de vente de son commerçant (`ALL`) ou sur une
liste (`SELECTED`), dont les retraits restent en historique. Une référence de clé de bracelets est réservée à un seul
partenaire.

```mermaid
classDiagram
  direction LR
  class AnomalyResolution {
    text form  SHORTFALL|LATE_SALE|INDEMNITY
    bigint amount
    text debited_party  OPERATOR|ORGANIZER|MERCHANT
    bigint wallet_debit
    bool software_fault
    uuid created_by
    uuid approved_by
  }
  class AnomalyResolutionCompensation {
    bigint merchant_amount
  }
  class OfflineOperationFact {
    bigint seq
    bigint amount
    text tap_result
  }
  class VendorPosAuthorization {
    timestamptz granted_at
    timestamptz revoked_at
  }
  class Vendor {
    text pos_access  ALL|SELECTED
    bool locked
    bool pin_set
  }
  class TagKeyRefOwner {
    text kms_key_ref
  }
  Anomaly "1" --> "0..1" AnomalyResolution
  ApprovalRequest "1" --> "0..1" AnomalyResolution
  AnomalyResolution "0..1" --> "0..1" Transaction : écriture
  AnomalyResolution "1" --> "0..1" AnomalyResolutionCompensation
  AnomalyResolutionCompensation "*" --> "1" Payout : versement
  AnomalyResolutionCompensation "1" --> "1" Transaction : écriture
  AnomalyResolutionCompensation "*" --> "1" Party : commerçant
  Device "1" --> "*" OfflineOperationFact
  Vendor "1" --> "*" VendorPosAuthorization
  PointOfSale "1" --> "*" VendorPosAuthorization
  TagKeyRefOwner "1" --> "*" TagKey
  Party "1" --> "*" TagKeyRefOwner : partenaire
```

```mermaid
classDiagram
  direction LR
  class PlatformSmsPolicy {
    text sms_operator_choice  PLATFORM_ONLY|OPERATOR_CHOICE
    timestamptz updated_at
  }
  class OperatorSmsAccount {
    text secret_origin  PLATFORM|OPERATOR
    bool active
  }
  class PspRejectedBody {
    text reason
    timestamptz expires_at
    int body_size
    bytea body  64 Ko au plus
  }
  class PspRejectedBodyQuota {
    uuid bucket
    date day
    int kept  1000 au plus
  }
  PlatformSmsPolicy "1" ..> "*" OperatorSmsAccount : ouvre ou ferme
  PspConfiguration "0..1" --> "*" PspRejectedBody
  PspRejectedBodyQuota "1" ..> "*" PspRejectedBody : plafond par jour
```

Colonnes et contraintes changées sur des tables existantes :

- `event.issuer` supprimée ; le type du parent d'une partie et la liste des actions à deux personnes sont contrôlés en
  base (`0150`).
- `vendor` : `locked` et `pin_set`, colonnes calculées, pour que la vue `vendor_public` lise sous les droits du lecteur
  (`0151`) ; `pos_access` (`0155`).
- Un grand livre d'événement naît avec une version de configuration ; une écriture la porte, et une ligne de frais porte
  sa règle (`0152`).
- `device_seq_registry.recorded_xid` (`0154`).
- `operator_sms_account.secret_origin` (`0156`).
- `psp_webhook_rejection` : motif `BODY_DROPPED` (`0157`).
- `media_assignment.activation_settled_at` : frais d'activation et caution réglés pour ce rattachement ; `psp_topup` :
  motif d'échec pour un montant sous le minimum (`0160`).
- `tag_key` : référence de clé au format complet, liée à son partenaire (`0161`).

Sans table ni colonne : coupure des transactions longues (`0158`), garde de destruction des clés (`0159`), annulation
exacte (`0163`), écriture de versement liée à son ordre (`0164`).

## 4 terdecies. Correction d'une recharge en espèces (mission RE, ✅ consolidée le 30/12/2026 (`f319cb91e`), 8 lots, dans `main` par la PR #93 le 30/12/2026 (`04edb15a9`))

> Source : migrations `0165` à `0167` et `schema_consolide.sql`. Cinq tables nouvelles. Le SQL fait foi.

```mermaid
erDiagram
    journal_transaction ||--o| cash_topup_correction : "recharge erronée"
    cash_session ||--o{ cash_topup_correction : "session ouverte"
    cash_topup_correction ||--o| customer_message : "message en file"
    cash_topup_correction ||--o| customer_notification : "ligne de l'application"
    customer_notification ||--o{ customer_push_delivery : "alerte par téléphone"
    customer_push_token {
        uuid customer_id FK
        text installation_id
        text token "jamais rendu ni journalisé"
    }
    cash_topup_correction {
        uuid id PK
        uuid wrong_tx_id FK
        uuid corrected_tx_id FK "NULL si annulée"
        uuid reversal_tx_id FK
        uuid requested_by FK
        uuid approved_by FK "autre que requested_by"
        text reason
    }
    customer_message {
        uuid id PK
        uuid correction_id FK
        text channel "WHATSAPP ou SMS"
        text status
        int attempts "5 au plus"
    }
    customer_notification {
        uuid id PK
        uuid correction_id FK
        text kind
        timestamptz read_at
    }
    customer_push_delivery {
        uuid id PK
        uuid notification_id FK
        text installation_id
        text status
    }
```

## 5. Description des tables

Toutes les tables du schéma (58 jusqu'à la mission 4, 63 avec la mission « Identité et enrôlement des terminaux », 75 avec la mission « Encaissement en ligne », 85 avec la mission « Recharges, caisses et PSP », 95 avec la mission « Hors ligne : snapshots et lots », 103 avec la mission « Passerelle locale de site », 108 avec les comptes festivaliers de `0080`, 109 avec la mission « Remboursements des festivaliers », 112 avec la mission « Versements, rapprochements et clôture » : `statement_import`, `closing_step`, `account_mapping`, 113 avec la mission « Durcissements serveur » : `device_app_attest_key`, 114 avec la mission « Serveur de l'app festivalier » : `otp_channel_attempt`),
groupées par domaine. Colonne « Origine » : schéma de référence (`réf.`) ou
migration qui l'a créée. Les descriptions reprennent les commentaires du schéma SQL ; en cas d'écart, le SQL fait foi.

### Organisation, événements, configuration

| Table | Rôle | Origine |
|---|---|---|
| `party` | Tout acteur : plateforme, partenaire, organisateur, commerçant, festivalier (`kind`). Le partenaire est le locataire (`operator_id`) de tout le reste. | réf. |
| `contract` | Contrats plateforme–partenaire et partenaire–organisateur : valeurs contractuelles versionnées (mode de redevance, porteur des pertes hors ligne, des écarts de caisse, des contestations, part de casse). | réf. |
| `jurisdiction_profile` | Règles d'un pays, versionnées : plafonds de solde et de recharge mensuelle, seuil d'identification, délai minimal de remboursement, destination de la casse. Sans RLS (référence commune). | réf. |
| `currency_exponent` | Devises connues et leur exposant ISO 4217 (unités mineures). Référence commune, sans RLS. | 0007 |
| `event` | Événement d'un organisateur : devise, fuseau, statut, législation, réglages (modes d'activation, identification exigée, politique des bracelets perdus, seuils de remboursement en espèces, délais des terminaux). | réf. |
| `event_status_transition` | Passages de statut permis pour un événement (`set_event_status` est le seul moyen de changer le statut). | réf. |
| `event_status_history` | Historique des statuts d'un événement : qui, quand, pourquoi. | réf. |
| `config_version` | Configuration en cascade et versionnée (plateforme > partenaire > organisateur > événement > participation). | réf. |
| `merchant_participation` | Participation d'un commerçant à un événement : type de lien, bénéficiaire des versements, droit de place. | réf. |
| `point_of_sale` | Point de vente d'un commerçant dans un événement. | réf. |
| `fee_rule` | Règles de frais et de taxes : portée, payeur, bénéficiaire, assiette, taux, montant fixe, déclencheur, validité. | réf. |

### Identité et droits

| Table | Rôle | Origine |
|---|---|---|
| `app_user` | Personne du personnel connue par son fournisseur d'identité (émetteur, sujet), rattachée à un partenaire ou à la plateforme. | 0003 |
| `role_assignment` | Rôle tenu par une personne sur une portée (plateforme, partenaire, organisateur, événement, commerçant), avec qui l'a accordé ou retiré ; rôle `PERSONALIZER` ajouté par 0011. | 0003 (+0011) |
| `customer_identity` | Compte d'un festivalier par numéro de téléphone vérifié par code (un numéro = un compte par partenaire). | 0080 |
| `otp_challenge` | Défi de code à usage unique : empreinte HMAC du code, canal, 5 essais au plus, expiration ; usage (`purpose`) et objet (`subject_id`) ajoutés par `0081` pour le titulaire d'un remboursement ; `UNIQUE (id, operator_id)` ajouté par `0099`. | 0080 (+0081, +0099) |
| `otp_channel_attempt` | Essai d'envoi d'un code par un canal de la chaîne (WhatsApp, SMS principal, SMS de repli) : fournisseur, envoi, confirmation, motif d'échec fermé ; jamais le code, une empreinte ni un numéro. | 0099 |
| `otp_phone_block` | Numéro bloqué un temps après trop d'essais faux. | 0080 |
| `customer_refresh_token` | Jetons de renouvellement des festivaliers (empreinte, usage unique, rotation par famille, réemploi = famille révoquée). | 0080 |
| `operator_public_code` | Code public d'un partenaire, utilisé par l'app festivalier multi-partenaires. | 0080 |
| `kyc_verification` | Identification d'un festivalier (pièce vérifiée au guichet) : fait passer son niveau à « vérifié » tant qu'elle n'est ni expirée ni révoquée. | réf. |

### Grand livre

| Table | Rôle | Origine |
|---|---|---|
| `ledger` | Grand livre d'une portée (un par événement) et d'une devise : émetteur et titulaire de l'argent (la plateforme, vérifiée en base), statut, autorité de débit (central ou passerelle) et son époque. | réf. |
| `account` | Compte du plan de comptes d'un grand livre : code, famille, usage (`purpose` : caisse, portefeuille payé, offert, espèces à rendre…), sens normal, découvert permis ou non. | réf. |
| `account_balance` | Solde en cache d'un compte, tenu par les écritures ; recalculable depuis les lignes (contrôle `balance_drift`). | réf. |
| `wallet` | Portefeuille d'un festivalier dans un grand livre ; anonyme tant que `customer_id` est nul. Ses fonds sont deux comptes : crédits payés et crédits offerts. `other_block` : une cause de blocage autre que la contestation est active (déclencheur, 0042). | réf. (+0042) |
| `journal_transaction` | Écriture comptable : type, clé d'idempotence, source (en ligne, hors ligne…), date, terminal, bracelet, auteur et valideur, écriture contre-passée. | réf. |
| `posting` | Ligne d'une écriture : compte et montant ; la somme des lignes d'une écriture vaut zéro. | réf. |
| `ledger_seal` | Scellement périodique de la chaîne des écritures d'un grand livre (empreinte figée, copie externe). | réf. |
| `payout` | Versement à un bénéficiaire en deux temps (initié puis confirmé ou échoué), validé par une seconde personne. Mission 9b : colonnes ajoutées (`approval_request_id` = lot `PAYOUT`, `origin_account_id`, `msisdn` ou `iban`, `failure_reason`, `confirmed_by`, `confirmed_at`) ; contraintes sur la destination (mobile money ou virement), le motif d'échec et la paire de confirmation ; une ligne par bénéficiaire et par lot ; un seul changement d'état. Pas de table `payout_batch` : le lot est la demande d'approbation. | réf. ; 0085 |
| `external_statement_line` | Ligne de relevé externe (PSP, banque, mobile money) pour le rapprochement. Mission 9b : colonnes ajoutées (`statement_import_id`, `currency`, `matched_anomaly_id`, `matched_by`, `matched_at`) ; unicité par compte, source et référence (plus globale, ADR-200) ; une seule cible (écriture ou anomalie), auteur et date si rapprochée ; montant non nul. | réf. ; 0083 |
| `payment_request` | Paiement par QR, toujours en ligne : QR du commerçant scanné par l'app, ou QR à usage unique du festivalier lu par le terminal. | réf. |

### Terminaux, hors ligne et passerelle

| Table | Rôle | Origine |
|---|---|---|
| `device` | Terminal (Android ou iOS) : mode d'application, numéro de série, clés publiques, statut, événement et point de vente, numérotation et chaînage de ses opérations. | réf. |
| `device_app_attest_key` | Clé App Attest d'un terminal iOS : identifiant de clé, clé publique, dernier compteur (mission 11a, vérificateur non branché). | 0095 |
| `device_seq_registry` | Registre des numéros de séquence de chaque terminal : idempotence des lots et détection des trous ; écrit avec l'écriture comptable. | réf. |
| `device_config_served` | Configuration figée servie à un terminal (politique effective, époque, plancher de séquence), citée par chaque opération hors ligne ; écrite par `record_config_served`, qui refuse un terminal révoqué et une version d'un autre partenaire (0029). | réf. (+0029) |
| `device_enrollment_code` | Code d'enrôlement à usage unique : empreinte HMAC seulement, événement obligatoire, point de vente et mode facultatifs, téléphone personnel (KEYPAD_TPE seulement), durée de 5 min à 7 jours, terminal qui l'a consommé. | 0022 |
| `device_refresh_token` | Jeton de rafraîchissement d'un terminal (empreinte SHA-256) : famille, consommation, successeur, grâce de 60 s, révocation et motif (réutilisation, terminal révoqué, ré-enrôlement). | 0022 (+0023) |
| `device_status_history` | Historique des statuts d'un terminal, en ajout seul : de, vers, motif, auteur (aucun à l'enrôlement) ; `REVOKED` définitif. | 0022 |
| `device_enrollment_attempt` | Essai d'enrôlement (empreinte de tout code bien formé, adresse, clé d'adresse /64, résultat) ; sert aux limites, purgé à 24 h. | 0022 (+0027, 0030) |
| `device_request_nonce` | Nonce d'une requête signée d'un terminal, gardé jusqu'à la fin de la fenêtre de rejeu (heure de la base) ; ajout seul sauf la purge. | 0023 |
| `offline_policy` | Politique hors ligne par portée (organisateur, événement, terminal, plafonds du partenaire) : activation et plafonds par vente, par bracelet, par terminal. | réf. |
| `offline_policy_history` | Historique des politiques hors ligne : une opération est jugée sur les plafonds en vigueur quand elle a été faite. | réf. |
| `offline_snapshot` | Instantané signé envoyé aux terminaux pour autoriser hors ligne (soldes, bracelets bloqués, mots de passe chiffrés). | réf. |
| `snapshot_signing_key` | Clés de signature des instantanés : clé du KMS (central) ou clé propre d'une passerelle. | réf. |
| `offline_batch` | Lot d'opérations hors ligne d'un terminal : numéros continus, signé et chaîné ; un seul lot en cours par terminal. | réf. |
| `edge_gateway` | Passerelle locale de site (optionnelle). | réf. |
| `gateway_v2_switch` | Interrupteur de test de la passerelle, un par partenaire ; fermé par défaut, écrit par le seul propriétaire de la base hors production (mission A, `0103`). | réf. |
| `debit_authority_handover` | Bascule de l'autorité de débit vers une passerelle et retour : accordée, active, rendue, forcée ou échouée. | réf. |
| `handover_transition` | Passages permis d'une bascule d'autorité. | réf. |
| `edge_sync_registry` | Registre des décisions prises par la passerelle, reçues dans l'ordre par le central qui recalcule et compare la chaîne ; résultat `VOID` admis (numéro consommé sans effet comptable). | réf. (+0060) |
| `edge_reference_change` | Journal numéroté des changements de référence (soldes, bracelets, terminaux, sessions, catalogue…) que lit le flux de réplication. | 0058 (+0063) |
| `edge_sync_batch` | Lot reçu d'une passerelle, idempotent par `batch_id` : intervalle de numéros (vide pour un lot d'ordres seuls), empreinte de la requête, statut. | 0060 (+0069) |
| `edge_sync_batch_result` | Résultat par numéro d'un lot de passerelle : accepté, avec manque, doublon, rejeté ou `VOID`. | 0060 |
| `edge_platform_setting` | Réglages globaux de rejeu (plafond par vente, par terminal et par heure, par recharge espèces) et délai de garde des colis ; écrits par `set_edge_setting` seule. | 0061 |
| `edge_pwd_pack_key` | Clé de contenu des colis de mots de passe, scellée pour la clé d'accord de chaque passerelle. | 0063 |
| `edge_pwd_pack` | Colis chiffré du mot de passe d'un bracelet pour une passerelle ; déposé seulement après le délai de garde. | 0063 (+0071, 0072) |
| `edge_staff_token_audit` | Audit immuable de la tolérance des jetons de personne expirés au guichet de la passerelle. | 0063 |
| `edge_replication_horizon` | Dernier horizon sûr de la réplication, par grand livre. | 0063 |

### Encaissement en ligne (mission 5b)

| Table | Rôle | Origine |
|---|---|---|
| `vendor` | Vendeur d'un commerçant : nom, empreinte argon2id du PIN (jamais le PIN), statut, échecs consécutifs (blocage au 5e), auteur ; écrit par fonctions seulement. | 0031 |
| `vendor_pin_check` | Essai de PIN compté avant la vérification (vie de 30 s, usage unique) : preuve qu'une session ne s'ouvre qu'après un essai compté ; purgée à 24 h par la purge des essais. | 0031 |
| `vendor_session` | Session d'un vendeur sur un terminal : 12 h, une seule ouverte par terminal, motif de fermeture (déconnexion, remplacement, blocage, suspension, révocation, nouveau PIN). | 0031 (+0033) |
| `point_of_sale_catalog_policy` | Qui gère le catalogue d'un point de vente : l'organisateur ou, par délégation, le commerçant. | 0032 |
| `catalog_category` | Catégorie du catalogue d'un point de vente : libellés FR/EN, rang, active ; jamais supprimée. | 0032 |
| `catalog_item` | Article : libellés FR/EN, prix TTC fixe, taux de TVA en points de base, active ; rattaché à une catégorie du même point de vente (clé composite). | 0032 |
| `catalog_version` | Version immuable du catalogue d'un point de vente, créée à chaque modification. | 0032 |
| `catalog_version_item` | Contenu figé d'une version : libellés, catégorie, prix et taux de chaque article. | 0032 |
| `device_catalog_served` | Version du catalogue servie à un terminal pour un point de vente (clé terminal, point de vente, version) : bornes du prix accepté. | 0032 |
| `sale_line` | Ligne d'une vente : article, version du catalogue, libellés, quantité, prix, total ; liée à la version nommée. | 0032 |
| `sale_attribution` | Vendeur, session, terminal et moyen (NFC, QR commerçant, QR client) d'une vente ou d'une annulation ; écrite par la base d'après la session, sans écriture directe de l'API. | 0033 |
| `payment_request_detail` | Détail d'une demande de paiement QR : session de vendeur, lignes, version du catalogue, clé d'idempotence unique par partenaire. | 0034 |

### Caisses, recharges et PSP (mission 6, relue)

| Table | Rôle | Origine |
|---|---|---|
| `cash_desk` | Caisses inscrites (compte `A-CAISSE-<série>`, terminal, grand livre) : seules soumises à la garde de caisse ; remplie par `open_cash_session`. | 0036 |
| `cash_session` | Session de caisse d'un terminal : `OPEN`, `CLOSING`, `CLOSED` ; compté et théorique figés à la fermeture ; écriture `CASH_CLOSE` et anomalie `CASH_DIFF` ; une seule session ouverte par caisse et par terminal. | 0036 |
| `cash_session_count` | Comptage à l'aveugle (au plus 10 par session) : montant, auteur, date. | 0036 |
| `cash_session_tx` | Transactions d'espèces rattachées à leur session. | 0036 |
| `psp_configuration` | Configuration d'un fournisseur pour un organisateur et un moyen : titulaire = la plateforme, `secret_ref` (jamais un secret), statut, défaut unique, version, activation à deux. | 0037 |
| `event_psp_selection` | Configuration retenue par un événement et par moyen ; la base contrôle organisateur, statut et titulaire. | 0037 |
| `psp_topup` | Recharge PSP : configuration figée, montant, frais, statut (`PENDING`, `SUCCEEDED`, `FAILED`, `EXPIRED`, `CANCELLED`), référence de paiement, échéance, carte (empreinte, 3-D Secure), transaction `TOPUP`. | 0038 |
| `psp_event` | Notification authentifiée conservée brute (64 Kio au plus, purgée à 400 jours), état de traitement et issue. | 0038 |
| `psp_webhook_rejection` | Compteur par minute des notifications refusées, sans corps. | 0038 |
| `psp_chargeback` | Contestation d'une recharge carte : unique par configuration et identifiant, plafonnée au montant de la recharge, transaction `CHARGEBACK` (vide tant qu'une contestation tardive attend son approbation). | 0038 |
| `psp_settlement` | Virement d'un PSP vers la banque (mission MU, ADR-429) : grand livre, PSP, montant, référence bancaire (unique par grand livre et PSP), demande d'approbation, transaction `PSP_SETTLEMENT`, auteur et valideur distincts. Ajout seul, écrite par `record_psp_settlement`. | 0148 |

Extensions de tables existantes : `fee_rule.scope_type` + `PSP_CONFIGURATION` ; `anomaly.kind` + `PSP_TOPUP_NOT_CREDITED` ; `approval_request.action` + `WALLET_UNBLOCK`, `CASH_DEPOSIT` (0038) ; comptes `A-PSP-WAVE`, `A-PSP-OM`, `A-PSP-CARTE` (fonction `open_psp_accounts`) ; **`wallet.other_block`** (boolean, faux par défaut : une cause de blocage autre que la contestation est active ; tenu par le déclencheur `wallet_block_cause_guard`, que `cashless_app` n'écrit pas) (0042).

### Hors ligne : snapshots, lots, anomalies (mission 7)

| Table | Rôle | Origine |
|---|---|---|
| `offline_snapshot_entry` | Contenu d'une version de snapshot : une ligne par bracelet (entrée sans mot de passe, mot de passe chiffré sous la clé de la version, indicateur de retrait). | 0044 |
| `offline_snapshot_state` | État courant par grand livre et bracelet (empreinte de l'entrée, dernière version) ; sert à calculer un `DELTA`. | 0044 |
| `offline_snapshot_media_log` | Journal sans secret des changements d'un bracelet par version ; relu pour juger l'état à une version donnée. | 0044 |
| `offline_snapshot_key` | Clé de contenu d'une version, enveloppée pour un terminal et sa clé d'accord courante ; lue seulement par le terminal appelant (`cashless_app` ne lit pas la colonne `content_key_wrapped` de la version). | 0045 |
| `offline_snapshot_draft` | Brouillon d'une version préparé par `snapshot-content`, publié par `snapshot-signer` (`OPEN`, `READY`, `PUBLISHED`, `DISCARDED`) ; un seul brouillon ouvert par grand livre. | 0044 |
| `offline_snapshot_ack` | Historique des accusés de version par terminal (heure de la base). | 0048 |
| `offline_op_result` | Résultat rendu pour chaque opération d'un lot ; relu à la reprise après panne et à la clôture. | 0046 |
| `offline_batch_retry` | Trace d'un numéro rejeté à réessayer (`INSUFFICIENT_FUNDS_RETRY`), close à son résultat final ; alerte à 24 h. | 0046 |
| `device_journal_import` | Import à deux du journal d'un terminal révoqué : lots exportés, empreinte, synthèse, demande d'approbation, statut, résultat ; un import actif par terminal ; une demande rejetée ou expirée est annulée (`REJECTED`, fonction de `0050`). | 0046 (+0050) |
| `wallet_status_history` | Historique daté des changements de statut d'un portefeuille (écrit par déclencheur) ; sert au moment du blocage et à la cadence de 5 s. | 0047 |

Extensions de tables existantes : `offline_policy` (`CHECK offline_policy_cash_topup_off` : jamais de recharge espèces hors ligne ; portée `OPERATOR_CEILING`) (0043), `offline_snapshot` (+ `content_key_wrapped` en 0044, + `published_at` en 0048), `snapshot_signing_key` (au plus deux clés actives ou retirées par signataire, `CL054`), `offline_batch` (+ canal `IMPORT`, `size_bytes`, `import_id`) (0046), `anomaly` (+ `loss_bearer`, `detail`, `batch_id`) (0047), `approval_request.action` + `DEVICE_JOURNAL_IMPORT` ; `audit_log` : politique RESTRICTIVE d'insertion réservant les actions `SNAPSHOT_SIGNING_KEY_*` à `cashless_keyadmin` (0049) ; index sur `device_seq_registry` et `offline_batch` (0052) et sur `media_status_history`, `media_batch_status_history`, `media_assignment` (0056) ; fonctions `lock_device` (0049) et `event_device_sync_status_api` (0051). Rôles nouveaux : `cashless_snapcontent`, `cashless_snapsign`, `cashless_maint`.

### Bracelets

| Table | Rôle | Origine |
|---|---|---|
| `media_batch` | Lot de bracelets : type, quantité, index de clé, statut, politique de réutilisation, caution et préchargement ; événement nul = lot réutilisable pour tous les événements de l'organisateur ; date de commande des codes imprimés. | réf. (+0010) |
| `media_batch_transition` | Passages de statut permis pour un lot. | réf. |
| `media_batch_status_history` | Historique des statuts d'un lot. | réf. |
| `media` | Bracelet (MIFARE Ultralight EV1) : identité opaque (empreinte), UID, statut, caution, mot de passe chiffré, empreinte du code imprimé et sa version du secret (`claim_key_version`), numéro imprimé facultatif (`printed_number`). Le bracelet ne porte aucun montant. | réf. (+0010, +0097) |
| `media_transition` | Passages de statut permis pour un bracelet. | réf. |
| `media_status_history` | Historique des statuts d'un bracelet : qui, quand, pourquoi, validé par qui. | réf. |
| `media_assignment` | Rattachement d'un bracelet à un portefeuille, par devise ; historisé (un bracelet réattribuable en a plusieurs). | réf. |
| `media_identity_history` | Anciennes identités d'un bracelet réattribuable : toute lecture qui en présente une est une copie. | réf. |
| `media_tap` | Lecture d'un bracelet par un terminal : compteur de la puce (deux lectures au même compteur = deux puces), consommée par une seule écriture. | réf. |
| `tag_key` | Clé maître de dérivation des mots de passe (HMAC dans le KMS, jamais extraite), une par partenaire et par index. | réf. |
| `tag_data_key` | Clé de données qui chiffre les mots de passe stockés ; stockée chiffrée par une autre clé du KMS ; versionnée (active, déchiffrement seul, retirée). | réf. |
| `tag_key_job` | Travail de clé inscrit par une approbation (création, rotation, retrait) et exécuté par le processus qui a le droit : commande d'administration (création, désactivation dans le KMS), personnalisation (nouvelle clé de données, retrait), clés de bracelet (rechiffrement). Aucun secret (contrainte). Ne naît que d'une demande approuvée à deux (travail racine) ou d'un travail parent en cours (rechiffrement, désactivation), un seul par demande ou par parent. | 0012 (+0014, +0020) |
| `tag_key_check_run` | Compte rendu du contrôle quotidien des mots de passe stockés. | 0012 |
| `claim_code` | Code imprimé d'un bracelet (empreinte seulement) : tiré à la commande du lot, associé à une puce, invalidé à la clôture s'il ne l'a jamais été. | 0010 |
| `media_claim` | Demande de rattachement d'un bracelet approvisionné, à confirmer au guichet : 24 h, 5 essais, lecture consommée. | 0010 (+0016) |
| `claim_attempt` | Trace de chaque essai de code (rattachement ou consultation anonyme), en ajout seul ; sert aux limites d'essais. | 0010 |

### Versements, rapprochements et clôture (mission 9b)

| Table | Rôle | Origine |
|---|---|---|
| `statement_import` | Relevé importé pour un compte de la famille `ASSET` : source, empreinte SHA-256 du fichier (un fichier une seule fois par compte), date, solde de clôture, devise, nombre de lignes créées, existantes et rapprochées, auteur. Ajout seul, RLS forcée, garde de périmètre (`CL047`). | 0083 |
| `closing_step` | Étape de clôture d'un événement faite (`PITCH_FEES`, `OPERATOR_FEE`, `PLATFORM_FEE`, `OPERATOR_FEE_REGULARIZATION`, `BREAKAGE`, `DEPOSIT_FORFEIT`, `PROMO_EXPIRY`) : `DONE` ou `NOT_APPLICABLE`, auteur, date, écritures produites, résumé des montants. Clé primaire (événement, étape) : une fois par événement ; ajout seul ; RLS forcée. | 0084 |
| `account_mapping` | Table de correspondance comptable versionnée par entité (usage, type de transaction ou tous, compte de débit, compte de crédit, validité), alimente l'export comptable. Index unique sur (partenaire, entité, version, usage, type) ; versions créées par `create_account_mapping_version`. | 0088 |

Les migrations `0084` à `0087` ajoutent aussi des fonctions sans table : conditions de passage de statut et `record_closing_step` (`0084`), `create_payout_batch` et `settle_payout` (`0085`), garde de transition et dépôt de `refund_request` à quatre arguments (`0086`), fonctions `ops_*` en lecture seule pour le processus `maintenance` (`0087`).

### Contrôle, approbations, audit, API

| Table | Rôle | Origine |
|---|---|---|
| `approval_request` | Demande d'action à deux personnes : action et paramètres figés, auteur, décision par une autre personne, exécution (écriture ou résultat) ou échec ; actions de clé de bracelet ajoutées par 0011. | réf. (+0011) |
| `refund_request` | Demande de remboursement d'un portefeuille : canal (Wave, Orange Money, virement), numéro, statut, montant estimé et frais, attente du titulaire (`hold_until`, décision), approbation, écriture `WALLET_REFUND` et contre-passation d'un échec, référence ou motif ; une seule demande ouverte par portefeuille ; aucun `DELETE`. | 0081 |
| `approval_token_use` | Jetons d'approbation sur place déjà consommés (usage unique). | 0005 |
| `anomaly` | Anomalie ouverte par un contrôle (copie de bracelet, espèces dues, écart de caisse, trou de séquence…), avec montant et écriture de résolution. | réf. |
| `audit_log` | Journal d'audit chaîné : auteur, rôle, action, objet, avant et après, valideur, origine. | 0004 |
| `audit_seal` | Scellement périodique de la tête de chaîne du journal d'audit. | 0004 |
| `api_idempotency` | Registre d'idempotence de l'API : clé, empreinte de la requête, réponse enregistrée et rejouée. | 0002 |

### Alignement sur la SPEC (mission AL, dans `main` par la PR #89 le 29/12/2026 (`10684d361`))

| Table | Rôle | Origine |
|---|---|---|
| `anomaly_resolution` | Résolution d'une anomalie : forme, montant, partie débitée, demandeur et valideur distincts, écriture (aucune quand la perte reste au commerçant). En ajout seul, une par anomalie. | 0154 |
| `offline_operation_fact` | Montant et lecture de bracelet d'une opération hors ligne reçue, pour calculer une résolution. En ajout seul. | 0154 |
| `vendor_pos_authorization` | Habilitation d'un vendeur sur un point de vente : accordée par, retirée par ; l'historique est gardé. | 0155 |
| `platform_sms_policy` | Ligne unique : la plateforme autorise ou non les comptes SMS des partenaires. | 0156 |
| `psp_rejected_body` | Contenu d'une notification de paiement refusée, 64 Ko et 30 jours au plus ; aucune lecture par l'application. | 0157 |
| `psp_rejected_body_quota` | Nombre de contenus gardés par jour et par compte, 1 000 au plus. | 0157 |
| `tag_key_ref_owner` | Partenaire propriétaire de chaque référence de clé de bracelets. | 0161 |
| `anomaly_resolution_compensation` | Écriture à somme nulle qui suit une résolution postérieure au versement. | 0162 |

### Correction d'une recharge en espèces (mission RE)

| Table | Rôle | Origine |
|---|---|---|
| `cash_topup_correction` | Preuve d'une correction ou d'une annulation : recharge, inverse, bonne recharge, session, bracelet, caissier et superviseur distincts, motif. | 0165 |
| `customer_message` | File des messages WhatsApp ou SMS, sans numéro ; état gardé 30 jours. | 0166 |
| `customer_notification` | Ligne de la liste de l'application, gardée 12 mois. | 0167 |
| `customer_push_token` | Téléphone enregistré par un compte ; un jeton n'est qu'à un compte à la fois. | 0167 |
| `customer_push_delivery` | Alerte à envoyer à un téléphone, 5 essais au plus. | 0167 |

## Mise à jour

Ce document décrit le schéma à une date donnée. À régénérer quand une migration ajoute ou modifie une table du
domaine (prochaine : mission 9, ou le recalage de la section 4 sexies si la consolidation de la mission 8 ajoute une migration). Section 4 sexies (mission 8, passerelle) ajoutée au plan le 05/11/2026, recalée le 12/11/2026 sur `0058` à `0072` : 8 tables (`0058`, `0060`, `0061`, `0063`), 103 au total. Section 4 quinquies (mission 7, hors ligne) ajoutée au plan le 30/10/2026, recalée le 05/11/2026 sur `0043` à `0057` : 10 tables (`0044` à `0048`), les migrations `0049` à `0057` ne créent aucune table. Section 4 quater (mission 6 caisses et PSP) ajoutée au plan le 27/10/2026, recalée le 29/10/2026 : 10 tables (`0036` à `0038`) et la colonne `wallet.other_block` (`0042`). Section 4 ter et tables du domaine « Encaissement en ligne » ajoutées le 26/10/2026 (mission 5b, migrations `0031` à `0034`). Le bloc de chaque diagramme reste du texte :
une modification se relit dans la revue de code comme le reste.

Section 4 septies (mission 9a, remboursements) ajoutée au plan le 13/11/2026, recalée à la review et décrite en section 5 le 16/11/2026 après la consolidation (migrations `0081` et `0082` : 1 table, 109 au total avec les 5 tables de `0080`) ; prochaine régénération : mission 9b. Section 4 octies (mission 9b, versements, rapprochements et clôture) ajoutée au plan le 17/11/2026, recalée à la review le 17/11/2026 sur les migrations réelles `0083` à `0088` (`closing_step`, `statement_import`, `account_mapping`) ; description des tables en section 5 le 17/11/2026 après la consolidation sur `feat` (3 tables : `statement_import`, `closing_step`, `account_mapping`, 112 au total ; colonnes ajoutées à `payout` et `external_statement_line`) ; régénération complète à faire quand la mission 10 ajoutera des tables.
