# Data model — Personnel et droits (mission E)

Aligné sur [interfaces.md](interfaces.md) (qui prime). Une migration, `packages/ledger-sql/migrations/0128_staff_rights.sql`
(`M/0128`), scindée en `0128` et `0129_staff_login.sql` si elle dépasse 600 lignes. Aucun `.sql` généré n'est modifié.
Toute table nouvelle porte `operator_id`, `ENABLE` et `FORCE ROW LEVEL SECURITY`, politique `tenant_isolation` (modèle
`M/0080:12-20`). Aucune écriture directe par le rôle applicatif : fonctions `SECURITY DEFINER` étroites
(`search_path = public, pg_temp`), `REVOKE ALL ... FROM PUBLIC`, puis `GRANT EXECUTE` nommé dans `post-roles.sql`.
Écarts consignés : ADR-358 (portée `EVENT` par l'API seule, OP-N331), ADR-361 (`staff_session`, OP-N334), ADR-362
(`approval_token_grant`, OP-N335).

## 1. Tables nouvelles

### 1.1 `vendor_activation_code` (modèle `cashier_activation_code`, `0120:58-72`)

| Colonne | Type | Règle |
|---|---|---|
| `id` | `uuid PK` | `gen_random_uuid()` |
| `operator_id` | `uuid NOT NULL` | RLS |
| `vendor_id` | `uuid NOT NULL REFERENCES vendor(id)` | vendeur `SELF_CHOSEN` sans PIN, ou dont l'accès est renvoyé |
| `code_hmac` | `text NOT NULL` | 64 hexadécimaux : HMAC-SHA256(`VENDOR_CODE_HMAC_KEY`, `<vendor_id minuscule>:<code>`) |
| `expires_at` | `timestamptz NOT NULL` | création + 72 h |
| `attempts` | `int NOT NULL DEFAULT 0` | `CHECK (attempts BETWEEN 0 AND 5)` : le plafond est en base |
| `used_at`, `cancelled_at` | `timestamptz` | consommé ou annulé = plus ouvert |
| `created_by` | `uuid NOT NULL REFERENCES app_user(id)` | l'administrateur qui crée ou renvoie |
| `created_at` | `timestamptz NOT NULL` | `clock_timestamp()` |

Index unique partiel : un seul code ouvert par vendeur (`WHERE used_at IS NULL AND cancelled_at IS NULL`). `REVOKE ALL`
au rôle applicatif ; écritures par `vendor_code_issue`, `vendor_code_attempt`, `vendor_activate` seulement.

### 1.2 `staff_mirror_account` (compte miroir du royaume `cashless-terminal`)

| Colonne | Type | Règle |
|---|---|---|
| `user_id` | `uuid PK REFERENCES app_user(id)` | au plus un miroir par personne |
| `operator_id` | `uuid NOT NULL` | jamais NULL : une personne de la plateforme n'a pas de miroir |
| `realm` | `text NOT NULL` | `cashless-terminal` ; `UNIQUE (realm, kc_subject)` |
| `kc_subject` | `text NOT NULL` | sujet Keycloak du miroir (sujet des jetons de ce royaume) |
| `desired_enabled` | `boolean NOT NULL` | état voulu, posé par la base ; Keycloak suit |
| `synced_enabled` | `boolean` | dernier état confirmé par Keycloak (NULL : jamais synchronisé) |
| `pin_set` | `boolean NOT NULL DEFAULT false` | un PIN existe chez Keycloak (aucune empreinte en base) |
| `synced_at`, `created_at` | `timestamptz` | rapprochement par le processus `maintenance` |

`desired_enabled` est vrai seulement si la personne est `ACTIVE` et a un rôle actif `CASHIER` ou `SUPERVISOR`
(`ORGANIZER_ADMIN` seulement si research R-16 est accepté) ; recalculé par `staff_mirror_reconcile`, jamais posé
directement par l'API hors de `staff_mirror_upsert`.

### 1.3 `staff_pin_lock` (essais de PIN du caissier et du valideur, comptés d'abord en base)

| Colonne | Type | Règle |
|---|---|---|
| `user_id` | `uuid PK REFERENCES app_user(id)` | |
| `operator_id` | `uuid NOT NULL` | RLS |
| `failed_attempts` | `int NOT NULL DEFAULT 0` | `CHECK (failed_attempts BETWEEN 0 AND 5)` |
| `locked_until` | `timestamptz` | `CHECK ((failed_attempts = 5) = (locked_until IS NOT NULL))` |
| `last_attempt_at` | `timestamptz` | |

Règle : `begin_staff_pin_check` incrémente **avant** la vérification ; le 5e essai pose `locked_until = now() + 15 min`
d'avance ; `staff_pin_check_ok` remet à zéro ; un essai après l'échéance remet d'abord à zéro ; `staff_unlock` remet à zéro
sans toucher au PIN. Blocage **par personne**, valable sur tous les terminaux (SPEC §3.3). Le verrou consultatif par
terminal existant (`pin-attempt-lock.ts`, 429) reste en plus.

### 1.4 `staff_session` (session du caissier liée au terminal, ADR-361)

| Colonne | Type | Règle |
|---|---|---|
| `id` | `uuid PK DEFAULT gen_random_uuid()` | clé répliquée vers la passerelle (`interfaces.md` E11) |
| `jti` | `text UNIQUE NOT NULL` | identifiant du jeton Keycloak de la session |
| `operator_id` | `uuid NOT NULL` | RLS |
| `user_id` | `uuid NOT NULL REFERENCES app_user(id)` | le caissier |
| `device_id` | `uuid NOT NULL REFERENCES device(id)` | le seul terminal qui peut présenter ce jeton |
| `issued_at`, `expires_at` | `timestamptz NOT NULL` | `CHECK (expires_at - issued_at <= interval '12 hours')` |
| `revoked_at` | `timestamptz` | |
| `revoked_reason` | `text` | `CHECK (revoked_reason IN ('USER_DISABLED','ROLE_REVOKED','EVENT_CLOSED','ACCESS_RESENT','REPLACED'))` |

`CHECK ((revoked_at IS NULL) = (revoked_reason IS NULL))`. Une session ouverte par couple (personne, terminal) : l'ouverture
révoque la précédente (`REPLACED`) ; index unique partiel `WHERE revoked_at IS NULL`. Écriture : `staff_session_open`,
`staff_session_revoke_user` ; lecture : `staff_session_check`. Répliquée vers la passerelle sous le nom
`edge_staff_session` (mécanisme de réplication à lire au lot IC-08) ; purge à `STAFF_SESSION_RETENTION_HOURS`.

### 1.5 `approval_token_grant` (liaison du jeton d'approbation à l'action, ADR-362)

| Colonne | Type | Règle |
|---|---|---|
| `jti` | `text PK` | identifiant du jeton Keycloak |
| `operator_id` | `uuid NOT NULL` | RLS |
| `approver_id` | `uuid NOT NULL REFERENCES app_user(id)` | le valideur (sujet du jeton, résolu par le miroir) |
| `device_id` | `uuid NOT NULL REFERENCES device(id)` | terminal qui a demandé le jeton |
| `caller_user_id` | `uuid REFERENCES app_user(id)` | personne connectée sur le terminal, si elle existe |
| `act` | `text NOT NULL` | `operationId`, `CHECK (length(act) BETWEEN 1 AND 80)` |
| `act_hash` | `text NOT NULL` | `CHECK (act_hash ~ '^[0-9a-f]{64}$')` |
| `issued_at`, `expires_at` | `timestamptz NOT NULL` | `CHECK (expires_at - issued_at <= interval '5 minutes')` |

`CHECK (approver_id IS DISTINCT FROM caller_user_id)`. Ajout seul (interdiction de `UPDATE` et `DELETE`, modèle
`approval_token_use`). L'usage unique reste l'`INSERT` dans `approval_token_use` (PK `jti`, `0005_approvals.sql:13-37`) ;
`approval_token_grant_check` exige `approval_token_use.operation_id = act`. Purge à `APPROVAL_GRANT_RETENTION_HOURS`.

## 2. Tables et colonnes modifiées

- **`vendor`** : `pin_hash` nullable (NULL = à activer, `SELF_CHOSEN`). Aucun CHECK `status`/`pin_hash` ;
  `begin_vendor_pin_check` et `open_vendor_session` traitent `pin_hash IS NULL` comme un PIN faux (réponse unique, hash
  factice, essai compté). Vue `vendor_public` : `pin_set boolean`. `vendor_unlock` remet `failed_attempts` et `locked_at`
  à zéro **sans toucher à `pin_hash`**.
- **`vendor_admin_allowed(p_operator, p_merchant, p_actor)`** : sans `OPERATOR_ADMIN` ; avec l'`ORGANIZER_ADMIN` de
  l'organisateur parent d'un commerçant interne (`party.parent_id`, aucune participation `EXTERNAL`, research R-18) ;
  `MERCHANT_ADMIN` du commerçant inchangé.
- **`party` (type `MERCHANT`)** : `parent_id` écrit à `createMerchant`, rempli par la migration ; `CHECK (party_type <>
  'MERCHANT' OR parent_id IS NOT NULL)` posé après le remplissage ; index `party (parent_id)`. Un commerçant sans
  organisateur ou avec deux : la migration s'arrête (`P0001`, liste des commerçants).
- **`app_user_guard`** : `DISABLED → ACTIVE` autorisé seulement par `user_reactivate` (variable `app.reactivating` égale
  à l'`id` et `current_user` = propriétaire) ; autre chemin : `CL001`. Dernier `OPERATOR_ADMIN` actif : `CL086`.
- **`role_assignment_guard`** : retrait du dernier `OPERATOR_ADMIN` actif : `CL086`. **CHECK `role_assignment_role_scope`
  inchangé** (large, ADR-358) ; un pgTAP fige sa définition.
- **`role_assignment`** : déclencheur `INSERT` : `CASHIER` et `SUPERVISOR` actifs d'une même personne sur un même
  événement refusés (`CL089`) ; rôle d'événement sur événement `CLOSED` refusé (`CL092`) ; le passage en `CLOSED` met fin
  aux rôles `SUPERVISOR` et `CASHIER` de l'événement (audit `ROLE_REVOKED`, raison `EVENT_CLOSED`, `staff_session`
  révoquées).
- **`audit_log`** : aucune colonne. Actions nouvelles (jamais un code, un PIN ni un jeton dans `before`, `after` ni une
  raison) : `USER_ENABLED`, `CASHIER_ACTIVATED`, `CASHIER_CODE_FAILED`, `STAFF_SESSION_OPENED`, `STAFF_PIN_FAILED`,
  `STAFF_LOCKED`, `CASHIER_UNLOCKED`, `VENDOR_ACTIVATED`, `VENDOR_PIN_CHANGED`, `VENDOR_UNLOCKED`,
  `APPROVAL_TOKEN_ISSUED` ; `USER_DISABLED` et `ROLE_REVOKED` existantes (raison `MIGRATION_0128_HORS_REGLE` pour la
  migration).

## 3. Fonctions SQL et SQLSTATE

Liste, droits (`A` = `cashless_app`, `P` = `cashless_pin`, `M` = `cashless_maintenance`) et effets : `interfaces.md` §3.
Regroupement :

| Groupe | Fonctions |
|---|---|
| Droits | `user_scope_check`, `user_reactivate`, `active_operator_admins`, `retire_out_of_rule_roles` |
| Caissier | `cashier_code_attempt`, `cashier_code_consume`, `begin_staff_pin_check`, `staff_pin_check_ok`, `staff_unlock` |
| Miroir | `staff_mirror_upsert`, `staff_mirror_reconcile`, `identify_staff_mirror` |
| Session | `staff_session_open`, `staff_session_check`, `staff_session_revoke_user` |
| Vendeur | `vendor_code_issue`, `vendor_code_attempt`, `vendor_activate`, `vendor_change_pin`, `vendor_unlock` |
| Approbation | `approval_token_grant_create`, `approval_token_grant_check` |

| SQLSTATE | Cas | API |
|---|---|---|
| `CL086` | dernier `OPERATOR_ADMIN` actif d'un prestataire | 409 `CONFLICT_STATE` |
| `CL087` | code d'activation du caissier invalide ou épuisé | 401 `ACTIVATION_CODE_INVALID` |
| `CL088` | PIN du caissier ou du valideur verrouillé | 401 `STAFF_PIN_INVALID` |
| `CL089` | `CASHIER` et `SUPERVISOR` du même événement | 409 `CONFLICT_STATE` |
| `CL090` | code d'activation du vendeur invalide ou épuisé | 401 `ACTIVATION_CODE_INVALID` |
| `CL091` | liaison du jeton d'approbation absente ou différente | 403 `APPROVAL_INVALID` |
| `CL092` | rôle d'événement sur un événement `CLOSED` | 409 `CONFLICT_STATE` |

## 4. Invariants

1. **Gestion au niveau direct** : seules les actions du tableau `interfaces.md` §2 sont permises. Barrière : l'API
   (ADR-358) ; en base seulement `vendor_admin_allowed` et le dernier administrateur.
2. **Descendance** : une personne est visible si l'un de ses rôles actifs (ou sa création par l'appelant) est porté par un
   objet englobé par sa portée : prestataire (tout le prestataire) ; organisateur (portée `ORGANIZER`, événements de
   l'organisateur, commerçants dont `parent_id` est l'organisateur).
3. **`managed`** d'une personne = l'appelant gère au moins un de ses rôles actifs ; d'une attribution = il gère ce rôle ;
   **`can_disable`** = il gère **tous** ses rôles actifs, ou il est `OPERATOR_ADMIN` du prestataire de la personne ; jamais
   pour soi-même, un `PLATFORM_ADMIN` ou un dernier administrateur. Désactivation partielle : `USER_HAS_OTHER_MANAGERS`.
4. **Pas d'auto-gestion** : ni attribution, retrait, désactivation, réactivation, renvoi d'accès, déblocage ni PIN pour
   sa propre personne.
5. **Essais comptés d'abord, en base, par personne** : code d'activation (5), PIN du caissier ou du valideur (5 puis
   15 min), PIN du vendeur (5 puis blocage jusqu'au déblocage), ancien PIN du changement (essai du vendeur).
6. **Un code ouvert à la fois** par caissier et par vendeur ; un renvoi annule l'ancien ; renvoyer l'accès d'un caissier
   retire son PIN (`pin_set = false`) et révoque ses `staff_session`.
7. **Session liée au terminal** : un jeton de session n'est accepté que du terminal de sa ligne `staff_session`, non
   révoquée, non expirée (API et passerelle).
8. **Jeton d'approbation lié à l'action** : valable une fois (`approval_token_use.jti`), 5 min au plus, `(act, act_hash)`
   enregistrés à l'émission égaux à la requête reçue, valideur ≠ personne connectée, rôle du valideur revérifié à l'usage.
9. **Retrait ou désactivation = refus dès la requête suivante** : le principal est relu en base à chaque requête ;
   Keycloak n'est jamais la source de vérité des droits.
10. **Aucun secret en clair en base** : empreintes HMAC des codes, `pin_hash` argon2id du vendeur, aucun PIN de caissier
    ni de valideur (Keycloak seul).

## 5. Transitions d'état

### 5.1 Compte (`app_user.status`)

```mermaid
stateDiagram-v2
  [*] --> ACTIVE : createUser, createStaffAccount
  ACTIVE --> DISABLED : disableUser (gère tous les rôles, ou OPERATOR_ADMIN)
  DISABLED --> ACTIVE : enableUser (user_reactivate seulement)
```

Une réactivation par `UPDATE` direct est refusée (`CL001`).

### 5.2 Code d'activation (caissier, vendeur)

```mermaid
stateDiagram-v2
  [*] --> OUVERT : émis (72 h, 0 essai)
  OUVERT --> OUVERT : essai faux (attempts + 1, jusqu'à 5)
  OUVERT --> EPUISE : 5 essais faux
  OUVERT --> EXPIRE : 72 h écoulées
  OUVERT --> ANNULE : renvoi de l'accès (nouveau code)
  OUVERT --> CONSOMME : bon code, PIN posé
```

### 5.3 État d'un caissier (`DeviceConfig.cashiers[].state`)

| État | Condition en base | Sortie |
|---|---|---|
| `TO_ACTIVATE` | rôle `CASHIER` actif sur l'événement du terminal, `pin_set = false` | `activateCashier` |
| `ACTIVE` | `pin_set = true`, pas de `locked_until` futur | 5 PIN faux, désactivation, retrait du rôle |
| `LOCKED` | `locked_until > now()` (heure de fin rendue) | échéance de 15 min, ou `unlockCashier` |

Un caissier désactivé ou sans rôle sur l'événement n'est pas listé ; aucune empreinte n'est rendue.

### 5.4 État d'un vendeur (PIN)

`TO_ACTIVATE` (`pin_hash` NULL, `SELF_CHOSEN`) → `ACTIVE` (`activateVendor`) → `LOCKED` (`locked_at`, 5 PIN faux) →
`ACTIVE` (`unlockVendor`, PIN inchangé, ou `setVendorPin`). `GENERATED` : créé `ACTIVE`, PIN tiré et affiché une fois.

### 5.5 Session du caissier et jeton d'approbation

`staff_session` : `OUVERTE` → `REVOQUEE` (`USER_DISABLED`, `ROLE_REVOKED`, `EVENT_CLOSED`, `ACCESS_RESENT`, `REPLACED`) ou
`EXPIREE` (12 h). `approval_token_grant` : `EMIS` → `CONSOMME` (insert dans `approval_token_use`) ou `EXPIRE` (5 min) ;
rejeu, autre action, même personne ou liaison absente : `APPROVAL_INVALID` (`CL091`).

## 6. Migration : retrait des rôles hors règle (FR-008)

Fonction `retire_out_of_rule_roles()`, appelée une fois par la migration (propriétaire, prestataire posé ligne à ligne,
comme `create_platform_admin`) :

1. Attributions actives `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` dont l'auteur (`granted_by`) a un rôle actif
   `OPERATOR_ADMIN` du même prestataire et n'est pas `ORGANIZER_ADMIN` de l'organisateur concerné ; plus les attributions
   `SUPERVISOR` et `CASHIER` de portée `ORGANIZER`.
2. Chacune : `revoked_at = now()`, `revoked_by` = la personne elle-même (R-17, décidé par le porteur le 13/12/2026, `DM-01M9R3YPQPE78QJ1ZCB5V25SXZ`),
   une ligne `audit_log` `ROLE_REVOKED` (`actor_id` NULL, source `MIGRATION_0128`, rôle, portée), et ses `staff_session`
   révoquées.
3. Conservées : `granted_by NULL` de portée `EVENT`, et celles faites par un `ORGANIZER_ADMIN`. Fin de migration : nombre de
   lignes retirées = nombre de lignes d'audit.
4. Remplissage de `party.parent_id` (R-18) et création des miroirs : hors de cette fonction.
