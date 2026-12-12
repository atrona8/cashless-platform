# Interfaces entre lots : mission K (`profil-utilisateur-01M9MNK0`)

**Fait foi** sur les noms, signatures, codes, messages, chemins et la répartition des fichiers communs. Un écart se
signale dans la note du lot ; il ne se tranche jamais en silence. `M/` = `packages/ledger-sql/migrations/`.

## 0. Écarts au plan décidés aux tâches (orchestrateur, 12/12/2026)

- **E1 — Numéros** : la mission C (ouverte en parallèle) prend `M/0123` à `M/0125` et CL078 à CL082. K prend
  **`M/0126_user_profile.sql`** (WP02, tables) et **`M/0127_user_profile_functions.sql`** (WP03, fonctions), et
  **CL083 à CL085**. Le plan disait `0124` et CL082 : corrigé par l'orchestrateur aux tâches.
- **E2 — Code à usage unique** : on réutilise les constantes existantes de `customer-auth.service.ts:27-31` (code
  valable **300 s**, **3 demandes par 15 min** et par numéro, **5 essais**, blocage 30 min), plus strictes que
  NFR-004 (10 min, 5 par heure). Renforcement, consigné par WP01 dans l'ADR-353.
- **E3 — Lecture de la photo** : `GET …/photo` rend du **JSON** `{ media_type, data_base64 }` (et non des octets
  bruts) : le relais du back-office ne relaie que du JSON, et la forme est la même que le dépôt. `contract-delta.md`
  est corrigé en ce sens par l'orchestrateur aux tâches.
- **E4 — Personne de la plateforme** : son profil, sa photo et sa vérification de numéro passent **uniquement** par
  des fonctions `SECURITY DEFINER` (WP03) appelées par `TenantTx.withoutTenant` avec l'identifiant tiré du jeton
  (`requestPrincipal(req).userId`), jamais d'un corps ni d'un chemin. Aucune politique RLS n'est élargie aux lignes
  `operator_id IS NULL`. `PlatformTx` n'est pas utilisée (réservée aux services de plateforme : `architecture.spec.ts`).
- **E5 — Accès du personnel par fonctions** : toutes les écritures du personnel sur lui-même (profil, photo, défi de
  numéro) passent par les fonctions de §1.3, y compris pour une personne d'un prestataire : un seul chemin de code.
  La lecture par le support d'un profil du personnel d'un prestataire est un `SELECT` direct sous RLS.
- **E6 — Unicité du numéro** : « déjà pris » = vérifié par un autre compte **du même prestataire** (contrainte
  existante `UNIQUE (operator_id, phone)` pour les festivaliers ; même règle, par fonction, pour le personnel).
- **E7 — Statistiques** : population = comptes festivaliers (`wallet.customer_id IS NOT NULL`) qui ont un portefeuille
  sur le grand livre de l'événement (`ledger.scope_type = 'EVENT' AND scope_id = event_id`) ; le personnel n'y entre
  pas. `ORGANIZER_ADMIN` et `OPERATOR_ADMIN` lisent (liste validée par le porteur, `DM-01M9MQ08S21VQCBJQ9D0NP6RSR`) ;
  ADR-355 le consigne.
- **E8 — Dernière activité** (purge) : colonne `last_activity_at` sur les deux tables de profil, posée par toute
  écriture du profil et par la lecture de son propre profil (au plus une écriture par jour). La purge prend en plus,
  pour un festivalier, `max(wallet.last_activity_at)` de ses portefeuilles et `max(customer_refresh_token.created_at)`.

- **E9 — Aucun oracle des numéros (renforcement, orchestrateur, 12/12/2026, après WP03)** : « numéro déjà vérifié par
  un autre compte » (CL084, `PHONE_UNAVAILABLE`) n'est révélé **qu'à la confirmation**, c'est-à-dire à qui a reçu le
  code sur ce numéro. La demande de code (festivalier `requestMyPhoneChange`, personnel `staff_phone_challenge_create`)
  répond pareil que le numéro soit libre ou pris (le code part ; la limite de 3 par 15 min s'applique) ; la
  confirmation revérifie et lève CL084. Modèle : la connexion (« Même chemin, numéro connu ou non »,
  `customer-auth.service.ts`).
- **E10 — Photo sur profil anonymisé** : déposer une photo crée ou remet à jour la ligne de profil (`last_activity_at`,
  `anonymized_at = NULL`), pour le festivalier (WP06) comme pour le personnel (`staff_photo_put`, WP03) : une photo
  sans ligne de profil échapperait à la purge.

- **E11 — Rien de personnel dans le registre d'idempotence (renforcement, orchestrateur, 12/12/2026, après WP06)** :
  `api_idempotency` garde la réponse de chaque écriture idempotente et n'a aucune purge. Toute écriture de la mission
  répond donc **204 sans corps** : `putMyProfile`, `putMyStaffUserProfile` (comme les dépôts de photo),
  `confirmMyPhoneChange`, `confirmStaffPhoneVerification` ; les demandes de code ne rendent que `{ challenge_id,
  expires_in }`. Le client relit par GET. L'absence de purge du registre (lacune antérieure) est signalée au porteur.
- **E12 — `updated_at`** = date du dernier changement d'un champ du profil ; la pose de `last_activity_at` seule ne le
  change pas (garde de `0126`).
- **E13 — `customer_id` dans la recherche par numéro (décision du porteur, 12/12/2026, après WP10)** :
  `CustomerSearchResult` gagne `customer_id` (`uuid`, `null` admis, ajout rétrocompatible), rempli **seulement si
  l'appelant est `OPERATOR_ADMIN`** (le seul rôle de la recherche qui lit le profil), `null` pour `ORGANIZER_ADMIN`
  et `SUPERVISOR` (aucun élargissement : ils ne voient que `customer_ref` masqué). Une recherche qui trouve plusieurs
  comptes est impossible (numéro unique par prestataire) ; aucun résultat : `null`. Le back-office affiche le lien
  « Profil » de la fiche festivalier si `customer_id` est présent. Test : `null` pour les deux autres rôles.

## 1. Base

### 1.1 `M/0126_user_profile.sql` (WP02)

Toutes les tables : `operator_id`, RLS `ENABLE` + `FORCE`, politique `tenant_isolation` (modèle `M/0080:12-20`).

- `customer_profile (customer_id uuid PK REFERENCES customer_identity(customer_id), operator_id uuid NOT NULL,
  birth_date date, sex text, city text, district text, updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(), anonymized_at timestamptz)`.
- `staff_profile` : mêmes colonnes, `user_id uuid PK REFERENCES app_user(id)`, `operator_id uuid` (NULL = personne
  de la plateforme).
- CHECK communs : `sex IN ('FEMALE','MALE','UNDISCLOSED')` ou NULL ; `length(city) BETWEEN 1 AND 80` ou NULL ; idem
  `district` ; `birth_date >= DATE '1900-01-01'` ; après anonymisation (`anonymized_at IS NOT NULL`) tous les champs
  du profil sont NULL.
- Garde (déclencheur `BEFORE INSERT OR UPDATE`) : `birth_date <= current_date` sinon **CL083** ; `operator_id` égal à
  celui de `customer_identity` (resp. `app_user`), sinon **CL085**.
- `profile_photo (owner_type text CHECK IN ('CUSTOMER','APP_USER'), owner_id uuid, operator_id uuid, media_type text
  CHECK IN ('image/jpeg','image/png'), ciphertext bytea NOT NULL CHECK (octet_length(ciphertext) <= 2097152 + 64),
  kid text NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY (owner_type, owner_id))`.
  `operator_id` NULL seulement si `owner_type = 'APP_USER'` (CHECK).
- `staff_phone_challenge (id uuid PK, operator_id uuid, user_id uuid NOT NULL REFERENCES app_user(id), phone text
  CHECK E.164, channel text CHECK IN ('AUTO','SMS','WHATSAPP'), code_hash bytea CHECK 32 octets, created_at,
  expires_at, attempts int 0..5, consumed_at, invalidated_at)` ; index `(user_id, created_at)`.
- `app_user` : `ADD COLUMN phone_verified_at timestamptz` ; déclencheur qui remet `phone_verified_at` à NULL quand
  `phone` change sans que `phone_verified_at` change dans la même mise à jour.
- `otp_challenge` : contrainte `otp_challenge_purpose_check` refaite `NOT VALID` avec `('LOGIN','PHONE_CHANGE')` ;
  `otp_challenge_purpose_subject` refaite : `LOGIN` ⇒ `subject_id IS NULL`, `PHONE_CHANGE` ⇒ `subject_id IS NOT NULL`
  (= `customer_id`). Dernières définitions : `M/0081:106-109`, `M/0104:252-253` (vérifier qu'aucune migration plus
  récente ne les redéfinit).
- Aucune colonne de média ni de bracelet dans ces tables (FR-014).

### 1.2 Codes

| SQLSTATE | Sens | `ProblemCode` (WP06 le mappe dans `sqlstate-map.ts`) |
|---|---|---|
| CL083 | date de naissance future | `PROFILE_BIRTH_DATE_INVALID` (422) |
| CL084 | numéro déjà vérifié par un autre compte du prestataire | `PHONE_UNAVAILABLE` (409) |
| CL085 | prestataire du profil différent de celui du compte | `VALIDATION_FAILED` (422) |

### 1.3 `M/0127_user_profile_functions.sql` (WP03)

Toutes `SECURITY DEFINER SET search_path = public` (sauf mention), lignes ≤ 100 caractères.

- `staff_profile_get(p_user_id uuid, p_operator_id uuid) RETURNS TABLE (birth_date date, sex text, city text,
  district text, has_photo boolean, phone text, phone_verified boolean, updated_at timestamptz)` : vérifie que
  `app_user.operator_id IS NOT DISTINCT FROM p_operator_id` (sinon aucune ligne) ; pose `last_activity_at` (au plus
  une fois par jour) ; aucune ligne de profil → valeurs NULL.
- `staff_profile_put(p_user_id, p_operator_id, p_birth_date date, p_sex text, p_city text, p_district text)` :
  même vérification, `INSERT … ON CONFLICT DO UPDATE`, `anonymized_at` remis à NULL.
- `staff_photo_put(p_user_id, p_operator_id, p_media_type text, p_ciphertext bytea, p_kid text)`,
  `staff_photo_get(p_user_id, p_operator_id) RETURNS TABLE (media_type text, ciphertext bytea, kid text)`,
  `staff_photo_delete(p_user_id, p_operator_id) RETURNS boolean`.
- `staff_phone_challenge_create(p_user_id, p_operator_id, p_phone text, p_channel text, p_code_hash bytea,
  p_ttl_seconds int) RETURNS uuid` : **ne** vérifie **pas** si le numéro est pris (E9) ; invalide les défis vivants de la personne ; limite
  3 par 15 min et par personne : au-delà, rend NULL et l'API répond `OTP_RATE_LIMITED` (aucun SQLSTATE nouveau).
- `staff_phone_challenge_check(p_user_id, p_operator_id, p_challenge_id uuid, p_code_hash bytea) RETURNS text` :
  `'OK'` (consommé : `app_user.phone` et `phone_verified_at` posés dans la même transaction), `'INVALID'` (essai
  compté), `'BLOCKED'`. L'essai faux compté survit (l'API appelle dans une transaction propre, comme
  `verifyChallenge`).
- `customer_phone_apply(p_operator_id, p_customer_id, p_phone) RETURNS void` (**WP07 cycle 2**, DEFINER, chemin
  figé) : pose `customer_identity.phone` et `verified_at` pour ce seul compte ; CL084 sur numéro pris (message fixe, sans
  titulaire), CL085 sur compte inconnu chez ce prestataire ; `EXECUTE` à `cashless_app` seul (aucun UPDATE de table).
- `event_audience_stats(p_event_id uuid) RETURNS TABLE (age_band text, sex text, count int, masked boolean)`
  (**`SECURITY INVOKER`**, sous la RLS du prestataire de l'appelant) : 6 tranches × 3 sexes = **18 lignes toujours**,
  `count` NULL et `masked` vrai si 1 ≤ n ≤ 4 ; n = 0 rendu 0, non masqué ; âge à `event.starts_at::date` (date UTC ; `starts_at` NULL :
  date du jour) ; profils incomplets ou anonymisés exclus. Tranches : `UNDER_18`,
  `18_24`, `25_34`, `35_44`, `45_54`, `55_PLUS`.
- `purge_expired_profiles(p_batch int DEFAULT 500) RETURNS int` : accordée à `cashless_maint` seul ; prouver par pgTAP
  qu'elle traverse la RLS forcée (sinon s'arrêter et le signaler) ; échéance = `rules->>'retention_days'` du dernier
  `jurisdiction_profile` du pays du prestataire (`party.country_code`), défaut **395** ; met les champs à NULL,
  `anonymized_at`, supprime `profile_photo` et les défis de numéro de la personne ; `FOR UPDATE SKIP LOCKED`.
- **Droits (`post-roles.sql`, section « Mission K », WP03 seul)** : `cashless_app` : `SELECT, INSERT, UPDATE` sur
  `customer_profile` ; `SELECT, INSERT, DELETE` sur `profile_photo` ; `SELECT` sur `staff_profile` (lecture du support)
  ; **aucun** droit direct sur `staff_phone_challenge` ; `EXECUTE` sur les fonctions `staff_*`,
  `customer_phone_apply` et `event_audience_stats` ; `cashless_maint` : `EXECUTE` sur `purge_expired_profiles` seulement. Révoquer `PUBLIC`.

## 2. Contrat (WP04)

Liste et noms : `contracts/contract-delta.md` (23 opérations, ajouts seulement), avec E3 (photo en JSON). Schémas :
`UserProfile`, `StaffUserProfile` (= `UserProfile` + `phone`, `phone_verified`), `UserProfileUpdate`,
`ProfilePhoto` (`media_type`, `data_base64`, dépôt et lecture), `PhoneChangeRequest` (`phone`, `channel`),
`PhoneChallenge` (`challenge_id`, `expires_in`), `PhoneChallengeConfirm` (`challenge_id`, `code`), `AudienceStats`.

- Codes `ProblemCode` nouveaux : `PROFILE_BIRTH_DATE_INVALID`, `PROFILE_PHOTO_INVALID`, `PHONE_UNAVAILABLE` ;
  messages fr et en dans `apps/api/src/http/messages.fr.json` et `messages.en.json` **par WP04, dans le même commit**
  (le `satisfies` de `language.ts` ne rougit jamais).
- Écritures : `Idempotency-Key` obligatoire ; corps de dépôt de photo ≤ 3 Mio (`maxBodyBytes` côté relais, limite propre
  à la route côté API).
- `contract-baseline.json` : ajouts déclarés ; `npm run generate` ; `apps/back-office/src/lib/api/types.ts` complété
  des 23 opérations (leçon de la 14h) ; `apps/back-office/src/generated/operation-roles.ts` régénéré.
- Aucun paramètre `phone`, `birth_date`, `sex`, `city`, `district` en `in: path` ou `in: query`.

## 3. Serveur

### 3.1 Coffre (WP05) — `apps/api/src/profile/vault/`

- `checkProfilePhoto(base64: string): { bytes: Buffer; mediaType: 'image/jpeg' | 'image/png' }` : base64 strict,
  octets magiques, ≤ 2 097 152 octets décodés (vérifié sur la longueur base64 avant décodage) ; erreur nommée
  `ProfilePhotoRejectedError` (message fixe).
- `ProfilePhotoVault.seal(clear: Buffer, owner: PhotoOwner) → { ciphertext: Buffer; kid: string }`,
  `open(ciphertext, kid, owner) → Buffer` ; `PhotoOwner = { type: 'CUSTOMER' | 'APP_USER'; id: string;
  operatorId: string | null }` ; AES-256-GCM, `iv(12) ‖ chiffré ‖ tag(16)`, AAD
  `CASHLESS/PROFILE-PHOTO/v1|<operatorId ?? 'platform'>|<type>|<id>`.
- `config.ts` : `profileKeyring`, `profileActiveKid` (`PROFILE_KEYRING`, `PROFILE_ACTIVE_KID`), fonction dupliquée de
  `smtpKeyring()` (`config.ts:895`), clé de test `TEST_PROFILE_KEY` ; production : obligatoires, clé de test refusée.
  `apps/api/test/support/tls.ts` : ajouter les deux variables à `DEVICE_PRODUCTION`.
- Module global `ProfileVaultModule` (processus public seulement).

### 3.2 Profil par soi-même (WP06) — `apps/api/src/profile/self/`

- `/me/profile*` : `@CustomerAuth()` (`customer-app/me.controller.ts`), `TenantTx.run(customer.operatorId, …)`, accès
  direct à `customer_profile` et `profile_photo` ; `/staff/me/profile*` : jeton du personnel, fonctions `staff_*`
  (E4, E5) par `TenantTx.withoutTenant`.
- `complete` : festivalier = `birth_date` et `sex` non NULL ; personnel = en plus `phone_verified`.
- WP06 possède `apps/api/src/errors/sqlstate-map.ts` (CL083 à CL085).

### 3.3 Téléphone (WP07) — `apps/api/src/profile/phone/` et `customer-auth`

- Festivalier : `ChallengePurpose` = `'LOGIN' | 'PHONE_CHANGE'` (`customer-auth.service.ts:57`) ; `createChallenge`
  avec `purpose: 'PHONE_CHANGE'`, `subject_id = customer_id`, `perAddressLimit: false` ; confirmation =
  `verifyChallengeOnly` puis, dans la transaction de l'appelant, `consumeChallenge` + mise à jour de
  `customer_identity.phone` ; conflit d'unicité → `PHONE_UNAVAILABLE` (message neutre). Le numéro n'est jamais rendu
  dans la réponse de confirmation au-delà de `phone` du profil.
- Personnel : `staff_phone_challenge_create` / `_check` (§1.3), code par `randomInt`, empreinte HMAC comme
  `customer-auth.service.ts` (`codeHash`), envoi par `OTP_SENDER`.

### 3.4 Support et statistiques (WP08) — `apps/api/src/profile/support/`, `apps/api/src/profile/stats/`

- `OPERATOR_ADMIN` : `TenantAccess.actor(req, ['OPERATOR_ADMIN'])` puis `read` ; `PLATFORM_ADMIN` : contrôleur
  `@Controller('operators/:operator_id')`, `actor(req, ['PLATFORM_ADMIN'])` (le prestataire du chemin vient de
  `IdentityTenantContext`). Profil du personnel : `app_user.operator_id = actor.operatorId` (jamais une personne de la
  plateforme). Inconnu ou autre prestataire : `404 NOT_FOUND`.
- Audit : `AuditAction` += `'PROFILE_VIEWED'`, `'PROFILE_PHOTO_VIEWED'` (`audit/audit.service.ts`) ;
  `object_type` `'CUSTOMER'` ou `'APP_USER'`, `object_id`, `operator_id` = prestataire lu, `before`/`after` NULL ;
  ligne écrite dans la même transaction que la lecture.
- Statistiques : `actor(req, ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN'])`, `assertOrganizerScope` sur l'organisateur de
  l'événement, `event_audience_stats`.

### 3.5 Purge (WP09) — `apps/api/src/profile/purge/`

- `ProfilePurgeWorker` (nom `profile-purge`), registre du processus `maintenance` (modèle
  `notifications/closing-reminders.worker.ts`), intervalle 3 600 s, `SELECT purge_expired_profiles(500)` en boucle
  jusqu'à 0, sous `cashless_maint`.

## 4. Fichiers communs (retouches hors carte admises, une ligne chacune, à citer dans la note)

| Fichier | Lot | Retouche |
|---|---|---|
| `apps/api/src/app.module.ts` | WP05, WP06, WP07, WP08 | importer son module |
| `apps/api/src/processes/maintenance.module.ts` | WP09 | importer `ProfilePurgeModule` |
| `apps/api/src/audit/audit.service.ts` | WP08 | deux actions de l'union |
| `apps/api/test/support/tls.ts` | WP05 | variables de production |
| `apps/back-office/src/generated/audit-codes.ts` | WP10 | régénéré après WP08 (WP10 dépend donc de WP08) |
