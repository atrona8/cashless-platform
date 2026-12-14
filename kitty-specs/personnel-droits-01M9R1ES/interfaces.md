# Interfaces entre lots : mission E (`personnel-droits-01M9R1ES`)

**Fait foi** sur les noms, signatures, codes, messages, chemins, rôles et la répartition des fichiers communs. Un écart se
signale dans la note du lot ; il ne se tranche jamais en silence. `M/` = `packages/ledger-sql/migrations/`.
Les `IC-xx` renvoient aux préoccupations de `plan.md`. Le fragment OpenAPI correspondant est `contracts/openapi-additions.yaml` ; en cas de différence, ce fichier prime.

## 0. Écarts au plan décidés ici (planificateur, 13/12/2026)

- **E1 — Numéros** (révisé aux tâches, 13/12/2026, pour que chaque lot possède son fichier) : `M/0128_staff_rights.sql`
  (droits, WP02), `M/0129_staff_login.sql` (connexion du personnel, WP03), `M/0130_edge_staff_session.sql`
  (réplication vers la passerelle, WP11) ; la mission C prend `0123` à `0125`. SQLSTATE **`CL086` à `CL092`** (C :
  `CL078` à `CL081` ; jamais `CL065` à `CL070`, OP-N219). Mappage :
  `CL086` dernier `OPERATOR_ADMIN` actif (409 `CONFLICT_STATE`), `CL087` code d'activation du caissier invalide ou épuisé
  (401 `ACTIVATION_CODE_INVALID`), `CL088` PIN du caissier ou du valideur verrouillé (401 `STAFF_PIN_INVALID`),
  `CL089` `CASHIER` et `SUPERVISOR` du même événement (409 `CONFLICT_STATE`), `CL090` code d'activation du vendeur
  invalide ou épuisé (401 `ACTIVATION_CODE_INVALID`), `CL091` liaison du jeton d'approbation absente ou différente
  (403 `APPROVAL_INVALID`), `CL092` rôle d'événement sur événement `CLOSED` (409 `CONFLICT_STATE`).
- **E2 — Créer un caissier avec son rôle (FR-006)** : aucune opération ni champ ajouté à `createUser`. Le relais du
  back-office **enchaîne** `createUser` (sans rôle), `grantRole` (`CASHIER`, portée `EVENT`) puis `resendCashierAccess`
  (qui émet le code, rendu une fois). Chaque appel est jugé par l'API ; un échec au milieu laisse un compte sans code,
  réparé par « renvoyer l'accès ». ORG-12 affiche le code de la dernière étape.
- **E3 — Réponses de secret** : toute réponse qui contient un PIN, un code d'activation ou un jeton est **transitoire**
  (`@Idempotent({ transient: true })`) : jamais conservée dans `api_idempotency`, jamais rejouée ; un renvoi de la même
  clé reçoit `409 CONFLICT_STATE` (NFR-002).
- **E4 — Le terminal n'a jamais le PIN d'un tiers** : le PIN du superviseur est saisi **sur le terminal** (SPEC 3.4) et
  transmis à l'API sur le canal du terminal authentifié ; l'API le passe à Keycloak et ne le garde ni ne le journalise.
  Limite assumée par la décision du royaume dédié (`DM-01M9R2F4…`) ; tout journal d'accès masque les corps de ces routes.
- **E5 — Fichiers à ne pas dupliquer** : la règle « qui gère qui » vit **seulement** dans `role-rules.ts` (API). Le
  back-office ne la recopie plus ; il lit `managed` et `can_disable` (research R-27).
- **E6 — Décisions du porteur du 13/12/2026 appliquées** : session du caissier **liée au terminal en base**
  (`staff_session`, vérifiée par l'API et par la passerelle `edge_staff_session`, `DM-01M9R3AMPG3NAB82S41Q6VV0QX`,
  ADR-361) ; jeton d'approbation **lié à l'action en base** (`approval_token_grant`, ADR-362) ; PIN dans le royaume
  `cashless-terminal` par *direct grant* (ADR-360) ; compte de service élargi (ADR-359) ; portée `EVENT` par l'API
  seule (ADR-358). Points ouverts : OP-N331 à OP-N335, dans le même ordre.
- **E7 — Hors périmètre de E** : `OFFLINE_LIMITS_CHANGE` et les réglages `enrollment_*` sont reportés à la mission G
  (`DM-01M9R3AW0PA4QB2FAYBDA2VMR8`) ; aucune opération, migration ni écran de E ne les touche.
- **E8 — Le compte miroir de l'`ORGANIZER_ADMIN` valideur** (research R-16) et le **second compte de service** du
  royaume `cashless-terminal` (R-14) sont **tranchés** (porteur, 13/12/2026, `DM-01M9R3Y835642XRJSP512S325Q`, `DM-01M9R3YFDDBRMMWMZQAGHPH3SD`, `DM-01M9R3YPQPE78QJ1ZCB5V25SXZ`) : pas de compte miroir
  d'`ORGANIZER_ADMIN`, le valideur sur terminal est un `SUPERVISOR` seul (OP-N336) ; compte `cashless-terminal-admin`
  distinct, extension d'ADR-359 ; auteur du retrait par migration = la personne elle-même (R-17) ; le compte de service du royaume ne fait que la liste fermée du 5.

- **E9 — PIN du superviseur (décision du porteur, 13/12/2026, aux tâches, `DM-01M9RHY1R4K37NDP6RW866BXBG`)** : même parcours que le caissier, sans
  opération nouvelle. `resendCashierAccess` émet le code pour une personne qui a un rôle `CASHIER` **ou** `SUPERVISOR`
  actif sur un événement de l'organisateur ; `activateCashier` active l'une ou l'autre ; `DeviceConfig.cashiers` liste
  les caissiers **et** les superviseurs de l'événement du terminal, avec un champ `role` (`CASHIER` | `SUPERVISOR`) ;
  descriptions du contrat élargies (rétrocompatible, WP01). Mêmes règles : 5 essais, 72 h, usage unique, PIN fort,
  compte miroir créé au premier code (WP03, WP07, WP08). `createStaffSession` reste réservé au rôle `CASHIER`.
- **E10 — `X-Staff-Authorization` (orchestrateur, application du plan)** : après E, un jeton présenté dans cet en-tête
  n'est accepté que s'il est émis par le royaume `cashless-terminal` (client `cashless-terminal-session`) **et** que
  `staff_session_check(jti, terminal appelant)` rend la personne. Plus aucun jeton du royaume `cashless` dans cet
  en-tête, sans période de double acceptation ; les tests existants qui en forgeaient changent exprès (nommés dans la
  note de WP08). Vérification du jeton : `verifyStaffSession` dans `oidc-verifier.ts` (WP10), consommée par WP08.
- **E11 — `staff_session` a une clé `uuid`** : colonne `id uuid PK DEFAULT gen_random_uuid()`, `jti text UNIQUE NOT
  NULL` (data-model 1.4 ajusté), pour que la réplication vers la passerelle (`edge_reference_change.entity_id uuid`)
  porte `id` ; `entity_kind` gagne `STAFF_SESSION` (WP11). Pas de `md5(jti)::uuid`.
- **E12 — Noms et emplacements** : rôle de maintenance = `cashless_maint` (nom du code ; « `cashless_maintenance` » du
  §3 est une coquille) ; `TerminalIdentity` et son module Nest dans `apps/api/src/identity/staff-accounts/`
  (`terminal-identity.ts`, `terminal-identity.module.ts`, WP06), importé par WP05, WP07, WP08, WP10 ; `canDisable`
  fonction pure dans `role-rules.ts` (WP04), utilisée par WP05 ; copie du catalogue des réglages du back-office :
  WP01 (et non WP13).
- **E13 — `setBy` du catalogue** : `vendor_pin_mode` est réglé par l'organisateur (événement) et le `MERCHANT_ADMIN`
  (participation), sans double validation (research R-24, conforme à la SPEC) : WP01 élargit le type `setBy` au
  `MERCHANT_ADMIN` pour cette seule clé, avec un test qui échoue si une autre clé le reçoit. Pas de réglage
  `staff_session_max_minutes` : 12 h est une constante du code (plan.md l. 172 corrigé).
- **E14 — Émetteur du royaume des terminaux à la passerelle** : la passerelle vérifie le jeton de session contre
  l'émetteur et le JWKS du royaume `cashless-terminal` (variables de la passerelle, WP11), puis la liaison
  `edge_staff_session`.

- **E15 — Contrainte `MERCHANT ⇒ parent_id` (décision du porteur, 13/12/2026, `DM-01M9RKTC556XZ4C6CE2M4DEFK3`)** :
  WP02 remplit `party.parent_id` sans poser le CHECK ; WP14 le pose dans `M/0131_merchant_parent_check.sql` après avoir
  corrigé les générateurs (`gen_tests.py`, `gen_golden.py`) et les fixtures. Pendant la mission, `createMerchant` est
  la seule barrière ; rien n'est fusionné dans `main` sans la contrainte.

## 1. Contrat : opérations

Toutes `x-process: public` sauf mention ; erreurs habituelles `400`, `401`, `403`, `404`, `422 VALIDATION_FAILED`,
`429 RATE_LIMITED`. **Réauth** = `@RequireRecentAuth()` (`401 REAUTH_REQUIRED`, avant l'idempotence). `Idem` = en-tête
`Idempotency-Key` obligatoire ; `transitoire` = réponse jamais conservée (E3).

### 1.1 Opérations ajoutées (8)

| operationId | Méthode et chemin | x-roles | Authentification | Réauth | Idem |
|---|---|---|---|---|---|
| `enableUser` | `POST /operators/{operator_id}/users/{user_id}/enable` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` | personne (back-office) | oui | oui |
| `activateCashier` | `POST /cashiers/{cashier_id}/activate` | `DEVICE` | terminal du guichet (`deviceMtls`, `deviceToken`, `deviceSignature`) | non (terminal) | oui, transitoire |
| `createStaffSession` | `POST /staff-sessions` | `DEVICE` | terminal du guichet | non | oui, transitoire |
| `createApprovalToken` | `POST /approval-tokens` | `DEVICE` | terminal (+ session du caissier ou du vendeur si ouverte) | non | oui, transitoire |
| `activateVendor` | `POST /vendors/{vendor_id}/activate` | `DEVICE` | terminal de caisse ou TPE | non | oui, transitoire |
| `changeVendorPin` | `POST /vendors/{vendor_id}/pin-change` | `VENDOR`, `DEVICE` | terminal + session du vendeur | non | oui, transitoire |
| `unlockVendor` | `POST /vendors/{vendor_id}/unlock` | `ORGANIZER_ADMIN`, `MERCHANT_ADMIN`, `SUPERVISOR`, `DEVICE` | personne, ou terminal + `X-Approval-Token` | oui (personne) | oui |
| `unlockCashier` | `POST /cashiers/{cashier_id}/unlock` | `ORGANIZER_ADMIN`, `SUPERVISOR`, `DEVICE` | personne, ou terminal + `X-Approval-Token` | oui (personne) | oui |

#### `enableUser`

- Corps : aucun. Réponse `200` : `StaffUser` (la personne réactivée, `managed`, `can_disable`). Audit `USER_ENABLED`.
- Droit : mêmes conditions que `disableUser` (1.2) ; la réactivation rend les rôles dont `revoked_at` est NULL **et** dont
  la portée est encore valide (événement non `CLOSED`) ; elle ne ressuscite aucun rôle retiré.
- Effets : `user_reactivate` (base), puis `setEnabled(true)` sur le royaume `cashless` (si compte) et rapprochement du
  miroir. Erreurs : `403` hors droit (identique, sans oracle), `409 CONFLICT_STATE` déjà active.
- SQLSTATE : `CL001` si la fonction n'est pas le chemin.

#### `activateCashier` (research R-26, un seul appel)

- Corps `CashierActivation` : `{ code: string (8 chiffres), pin: string (6 chiffres) }`. Chemin : `cashier_id` =
  l'identifiant listé dans `DeviceConfig.cashiers` (état `TO_ACTIVATE`).
- Réponse `204` sans corps (rien de personnel dans l'idempotence). Ordre : terminal valide et mode `TOPUP_DESK` ;
  forme du PIN ; `PIN_TOO_WEAK` (`422`, **avant** de compter l'essai de code) ; `cashier_code_attempt` (compte, `CL087`
  au 6e) ; empreinte recalculée et `timingSafeEqual` ; pose du PIN dans Keycloak (`setPassword`, non temporaire) ;
  `cashier_code_consume` (code consommé) ; `staff_mirror` `pin_set = true` ; audit `CASHIER_ACTIVATED`.
- Refus : `401 ACTIVATION_CODE_INVALID`, **même corps** pour code faux, expiré, annulé, épuisé, inconnu, caissier d'un
  autre événement, désactivé ou déjà activé (calcul d'empreinte factice).

#### `createStaffSession`

- Corps `StaffSessionCreate` : `{ cashier_id: uuid, pin: string (6 chiffres) }`. Réponse `201` `StaffSession` :
  `{ access_token: string, token_type: "Bearer", expires_at: date-time }` (12 h au plus), **transitoire**. Le jeton
  passe ensuite dans `X-Staff-Authorization` (`staffBearer`, déjà au contrat).
- Ordre : terminal valide, mode `TOPUP_DESK`, événement du terminal ; `begin_staff_pin_check` ; direct grant sur
  `cashless-terminal-session` ; vérification de signature, émetteur, `sub` = miroir du caissier ; `staff_pin_check_ok` ;
  `staff_session_open(jti, caissier, terminal, expiration ≤ 12 h)` écrit la liaison au terminal (ADR-361). Chaque requête
  portant `X-Staff-Authorization` est acceptée **seulement** si `staff_session_check(jti, terminal appelant)` rend la
  personne : session absente, révoquée, expirée ou d'un autre terminal : `401`. La passerelle fait la même vérification
  sur `edge_staff_session` (répliquée ; mécanisme à lire au lot IC-04, IC-05, research R-11).
- Révocation : `staff_session_revoke_user(user, raison)` ferme les sessions de la personne à la désactivation du
  compte, au retrait de son dernier rôle `CASHIER` de l'événement, au passage de l'événement en `CLOSED` et à
  `resendCashierAccess` ; elle n'est jamais le seul garde (le principal est relu en base à chaque requête).
- Refus : `401 STAFF_PIN_INVALID`, même corps pour PIN faux, inconnu, verrouillé, désactivé, sans rôle `CASHIER` sur
  l'événement du terminal, à activer. `429 RATE_LIMITED` si un essai du même terminal est en cours (verrou existant).
- Effet : audit `STAFF_SESSION_OPENED` (jamais le jeton ni le PIN). Un verrouillage écrit `STAFF_LOCKED`.

#### `createApprovalToken`

- Corps `ApprovalTokenCreate` : `{ approver_id: uuid, pin: string, operation_id: string, act_hash: string (64
  hexadécimaux) }` ; le terminal calcule `act_hash` = SHA-256 de la requête canonique JCS (méthode, chemin, corps, sans
  le jeton ; SPEC 3.4, research R-29) ; l'API enregistre `act` = `operation_id` et `act_hash` dans
  `approval_token_grant` à l'émission. Réponse `201` : `{ approval_token: string, expires_at: date-time }`,
  **transitoire**.
- Droit : `approver_id` est un `SUPERVISOR` actif de l'événement du terminal (jamais un `ORGANIZER_ADMIN` sur
  terminal : R-16 tranché, OP-N336) ; différent de la personne connectée sur le terminal (session du
  caissier ou du vendeur) ; `operation_id` dans la liste fermée de `APPROVAL_OPERATIONS` (4.3).
- Refus : `403 APPROVAL_INVALID` (même corps pour PIN faux, verrouillé, valideur sans droit, valideur = appelant,
  opération hors liste), `422 VALIDATION_FAILED` (forme). Audit `APPROVAL_TOKEN_ISSUED` (valideur, opération, jti ;
  jamais le jeton ; `act_hash` réduit à ses 8 premiers caractères).

#### `activateVendor`

- Corps `VendorActivation` : `{ code: string (8 chiffres), pin: string (6 chiffres) }`. Réponse `204`. Même ordre que
  `activateCashier` : `PIN_TOO_WEAK` puis `vendor_code_attempt` (`CL090`), `timingSafeEqual`, hachage argon2id **par le
  processus `vendor-pin`** (`/hash`), `vendor_activate` (pose `pin_hash`, consomme le code). Refus `401
  ACTIVATION_CODE_INVALID` (même corps). Audit `VENDOR_ACTIVATED`.
- Seul un vendeur de l'état `TO_ACTIVATE` du point de vente du terminal est activable.

#### `changeVendorPin`

- Corps `VendorPinChange` (renommé `VendorPinSelfChange` pour éviter la collision avec l'ancien schéma) :
  `{ old_pin: string, new_pin: string }`. Réponse `204`.
- Conditions : session de vendeur ouverte sur ce terminal pour ce vendeur. `old_pin` est vérifié par le processus
  `vendor-pin` (route interne `/change`) **avec compte d'essai** (`begin_vendor_pin_check`) : un ancien PIN faux compte
  comme un essai faux (5 = blocage) ; `new_pin` passe `PIN_TOO_WEAK`, doit différer de l'ancien ; les autres sessions
  du vendeur se ferment (`PIN_CHANGED`). Refus `401 VENDOR_PIN_INVALID` (même corps que `openVendorSession`).
  Audit `VENDOR_PIN_CHANGED`.

#### `unlockVendor`

- Corps : aucun. Réponse `200` `Vendor`. Lève `locked_at` et remet `failed_attempts` à 0 **sans toucher à `pin_hash`**
  (`vendor_unlock`). Droits : voir 2 (ORGANIZER_ADMIN d'un commerçant interne, MERCHANT_ADMIN du commerçant,
  SUPERVISOR de l'événement du vendeur) ; **jamais** la personne bloquée (un vendeur ne se débloque pas lui-même) ;
  `404` hors périmètre.
- Voie terminal (`DEVICE`) : `X-Approval-Token` **obligatoire** (`403 APPROVAL_REQUIRED` s'il manque, `403
  APPROVAL_INVALID` si invalide) ; `act` = `unlockVendor` ; valideur = `sub` du jeton, `SUPERVISOR` seul
  (OP-N336). Audit `VENDOR_UNLOCKED` (auteur ou valideur, jamais de PIN).

#### `unlockCashier`

- Même forme sur `cashier_id`. `staff_unlock` remet `staff_pin_lock` à zéro et efface le blocage de force brute de
  Keycloak (`clearBruteForce`) ; le PIN reste. Droits : `ORGANIZER_ADMIN` de l'organisateur de l'événement du caissier,
  `SUPERVISOR` de cet événement (au back-office depuis un identifiant connu, ou sur terminal par jeton) ; jamais la
  personne bloquée ; `404` hors périmètre. Audit `CASHIER_UNLOCKED`.

### 1.2 Opérations existantes modifiées

| operationId | Modification |
|---|---|
| `listUsers` | `x-roles` inchangés ; filtre = **descendance entière** (invariant 2) ; chaque `StaffUser` gagne `managed` (bool), `can_disable` (bool) ; chaque attribution `role_assignments[].managed` (bool) (R-27) ; première page < 1 s à 2 000 personnes |
| `getUser` | idem ; gagne `recent_audit` : les 10 dernières lignes d'audit concernant la personne (action, date, auteur affiché, sans `before` ni `after`) ; hors descendance : `404` identique à une personne inconnue |
| `createUser` | inchangé hors réauth ; **sans** rôle (E2) ; `@RequireRecentAuth` ajouté |
| `createStaffAccount` | `@RequireRecentAuth` ajouté ; ne crée plus de compte pour un caissier (E2) ; mot de passe provisoire inchangé pour les administrateurs |
| `disableUser` | `x-roles` `[PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN]` ; refus nommé `403 USER_HAS_OTHER_MANAGERS` si le gestionnaire ne gère pas tous les rôles (sans les lister) ; jamais soi-même ; `409 CONFLICT_STATE` dernier `OPERATOR_ADMIN` actif ou dernier `PLATFORM_ADMIN` ; ferme l'accès Keycloak (`setEnabled(false)`, comptes `cashless` et `cashless-terminal`) et révoque ses `staff_session` (`staff_session_revoke_user`) |
| `grantRole`, `revokeRole` | `x-roles` `[PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; matrice 2 ; `SUPERVISOR` et `CASHIER` : portée `EVENT` seule, `422 VALIDATION_FAILED` sinon ; `409 CONFLICT_STATE` (`CL089`) ; `@RequireRecentAuth` ajouté |
| `createMerchant` | `x-roles` `[ORGANIZER_ADMIN]` (retire `OPERATOR_ADMIN`) ; écrit `party.parent_id` ; `@RequireRecentAuth` |
| `createVendor` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; `VendorCreate.pin` **retiré** (ADR-307) ; réponse `201` `VendorCreated` = `Vendor` + `pin` (mode `GENERATED`, tiré par le serveur, une fois) ou `activation_code` et `activation_expires_at` (`SELF_CHOSEN`) ; transitoire |
| `setVendorPin` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; **réinitialisation** sans PIN dans le corps (`VendorPinChange.pin` retiré, R-28) : `GENERATED` tire un PIN (rendu une fois), `SELF_CHOSEN` émet un code ; lève le blocage, ferme les sessions ; transitoire |
| `setVendorStatus` | `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; réactiver ne débloque pas (`unlockVendor`) |
| `resendCashierAccess` | inchangé de forme ; **retire le PIN** (`deleteCredential` du miroir, `pin_set = false`), annule le code ouvert, envoie selon `cashier_access_method` (`IN_PERSON` : code rendu une fois ; `SMS` ou `EMAIL` : envoyé, **non rendu**) |
| `listTerminalVendors` | chaque vendeur gagne `state` : `ACTIVE`, `TO_ACTIVATE` ou `LOCKED` |
| `getDeviceConfig` | gagne `cashiers` : `[{ cashier_id, display_name, state: ACTIVE | TO_ACTIVATE | LOCKED, locked_until?: date-time }]` (caissiers `CASHIER` de l'événement du terminal ; jamais d'empreinte) ; seulement pour un terminal de guichet |
| `listUsers` du relais du back-office | `getUser`, `disableUser`, `enableUser`, `unlockVendor`, `unlockCashier` s'ajoutent à `operations.ts` ; `activateCashier`, `createStaffSession`, `createApprovalToken`, `activateVendor`, `changeVendorPin` **ne sont pas relayées** (terminal seul) |

### 1.3 Retraits et ajouts de contrat à déclarer (`contract-baseline.json`)

- `admitted_additions` : les 8 opérations, les schémas `CashierActivation`, `StaffSessionCreate`, `StaffSession`,
  `ApprovalTokenCreate`, `ApprovalTokenIssued`, `VendorActivation`, `VendorPinSelfChange`, `VendorCreated`,
  `VendorSecretIssued`, `CashierState`, `DeviceCashier`, `UserAuditEntry` ; les champs `managed`, `can_disable`,
  `recent_audit`, `cashiers`, `state` ; les `ProblemCode` `STAFF_PIN_INVALID`, `ACTIVATION_CODE_INVALID`,
  `USER_HAS_OTHER_MANAGERS`.
- `admitted_removals` (citant ADR-307, ligne « Décision du porteur : 13/12/2026 ADR-307 ») : `VendorCreate.pin` ;
  `VendorPinChange.pin` (R-28).
- Empreintes recalculées (`apply.mjs --repin`) : `createMerchant`, `createVendor`, `setVendorPin`, `setVendorStatus`,
  `grantRole`, `revokeRole`, `disableUser`.
- `roles.json` : une entrée par opération ajoutée (source = fichier:ligne du contrôle) ; `apps/back-office/src/generated/
  operation-roles.ts` régénéré par `scripts/gen-operation-roles.mjs`.

## 2. Table « qui gère qui »

**G** = gère (lister, créer ou inviter, attribuer, retirer, renvoyer l'accès, débloquer, PIN) ; **L** = lecture seule
(boutons absents, `403` si tenté) ; **—** = invisible (`404`/`403` sans oracle). « Désactiver » dépend de `can_disable`
(1.2 : tous les rôles gérés, ou `OPERATOR_ADMIN` du prestataire de la personne). Personne ne se gère soi-même.

| Administrateur ↓ / Rôle visé → | `OPERATOR_ADMIN` | `ORGANIZER_ADMIN` | `PERSONALIZER` | `SUPERVISOR` (`EVENT`) | `CASHIER` (`EVENT`) | `MERCHANT_ADMIN` | Vendeur (fiche) | `PLATFORM_ADMIN` |
|---|---|---|---|---|---|---|---|---|
| `PLATFORM_ADMIN` | G | L | L | L | L | L | L | commande d'exploitation seule (C-006) |
| `OPERATOR_ADMIN` | G (autres que soi) | G | G | L | L | L | L | — |
| `ORGANIZER_ADMIN` | — | L (les siens) | — | G | G | G (ses commerçants) | G si interne, L si externe | — |
| `SUPERVISOR` | — | — | — | — | débloquer seulement | — | débloquer seulement | — |
| `MERCHANT_ADMIN` | — | — | — | — | — | G (son commerçant, autres que soi) | G (son commerçant) | — |

Compléments :
- **Création** : `OPERATOR_ADMIN` crée un organisateur et son premier `ORGANIZER_ADMIN`, `OPERATOR_ADMIN`,
  `PERSONALIZER` ; **jamais** un commerçant, un vendeur, un caissier, un superviseur, un `MERCHANT_ADMIN`.
  `ORGANIZER_ADMIN` crée un commerçant (`createMerchant`), invite le premier `MERCHANT_ADMIN` d'un commerçant externe,
  crée les vendeurs d'un commerçant **interne**. `MERCHANT_ADMIN` crée ses vendeurs et invite d'autres `MERCHANT_ADMIN`
  de son commerçant.
- **Désactiver, réactiver** : `OPERATOR_ADMIN` sur toute personne de son prestataire (hors soi, hors `PLATFORM_ADMIN`,
  hors dernier `OPERATOR_ADMIN` actif) ; `PLATFORM_ADMIN` sur toute personne dont **tous** les rôles sont
  `OPERATOR_ADMIN` ; les autres si `can_disable`.
- **Vendeur** (`vendor`, pas `app_user`) : « G » = `createVendor`, `setVendorPin`, `setVendorStatus`, `unlockVendor`,
  habilitation par point de vente ; `OPERATOR_ADMIN` lit via `listVendors` seulement.
- **Portée** : `SUPERVISOR` et `CASHIER` : `EVENT` seule, un événement à la fois, de l'organisateur de l'administrateur,
  événement non `CLOSED` ; `ORGANIZER` refusée (`422`). Une personne n'est pas `CASHIER` et `SUPERVISOR` du même
  événement (`409`).
- **Hors règle** : `VENDOR`, `CUSTOMER` non attribuables par `grantRole` (C-006).
- Tableau implémenté dans `role-rules.ts` (`GRANTERS`, `ROLE_SCOPES`, `canManage(caller, targetRole, scope)`),
  testé par `role-rules-bounds.spec.ts` (ADR-358, OP-N331) et par la matrice complète de SC-001.

## 3. Fonctions SQL (`M/0128`)

Toutes `SECURITY DEFINER`, `SET search_path = public, pg_temp`, `REVOKE ALL ... FROM PUBLIC`. `A` = `GRANT EXECUTE` à
`cashless_app`, `P` = à `cashless_pin` (processus `vendor-pin`), `M` = à `cashless_maint`. Aucune ne prend d'identité
d'appelant sans la recouper avec `app.operator_id` ; celles qui prennent `p_actor` le **revérifient** en base
(renforcement, modèle `vendor_admin_allowed`).

| Fonction | Rôle | Droit | Effet, erreurs |
|---|---|---|---|
| `user_scope_check(p_caller uuid, p_target uuid) → text` | A | A | `'MANAGES'`, `'READS'` ou `'NONE'` (une requête, même temps) |
| `user_reactivate(p_user uuid, p_actor uuid)` | A | A | `DISABLED → ACTIVE` via la variable `app.reactivating` ; `CL001` si déjà active ; vérifie que `p_actor` gère ou est `OPERATOR_ADMIN` |
| `active_operator_admins(p_operator uuid) → int` | appui | — | compte des `OPERATOR_ADMIN` actifs ; utilisée par les gardes (`CL086`) |
| `retire_out_of_rule_roles() → int` | migration | propriétaire | retire et audite les rôles hors règle ; rend le nombre ; `EXECUTE` à personne d'autre |
| `cashier_code_attempt(p_user uuid) → TABLE(code_id uuid, code_hmac text)` | A | A | compte l'essai (`FOR UPDATE`), `CL087` au 6e ; rend l'empreinte du code ouvert (ou NULL) |
| `cashier_code_consume(p_user uuid, p_code_id uuid, p_actor uuid)` | A | A | `used_at` ; `CL087` si déjà consommé ou annulé |
| `vendor_code_issue(p_vendor uuid, p_hmac text, p_actor uuid)` | A | A | annule l'ouvert, insère (72 h) ; auteur revérifié (`vendor_admin_allowed`) |
| `vendor_code_attempt(p_vendor uuid) → TABLE(code_id uuid, code_hmac text)` | A | A | comme caissier ; `CL090` |
| `vendor_activate(p_vendor uuid, p_code_id uuid, p_pin_hash text)` | P | P | pose `pin_hash` (si NULL), consomme le code ; `CL090` |
| `vendor_change_pin(p_vendor uuid, p_new_hash text)` | P | P | remplace `pin_hash`, ferme les autres sessions (`PIN_CHANGED`) ; l'ancien PIN a été vérifié par `begin_vendor_pin_check` |
| `vendor_unlock(p_vendor uuid, p_actor uuid)` | A | A | `failed_attempts = 0`, `locked_at = NULL`, `pin_hash` intact ; interdit si `p_actor` = la personne du vendeur |
| `begin_staff_pin_check(p_user uuid, p_device uuid) → text` | A | A | compte l'essai ; rend `'OK'` ou `'REFUSED'` (verrouillé, désactivé, sans rôle sur l'événement du terminal) sans distinguer ; `CL088` |
| `staff_pin_check_ok(p_user uuid)` | A | A | remet à zéro |
| `staff_unlock(p_user uuid, p_actor uuid)` | A | A | `failed_attempts = 0`, `locked_until = NULL` ; `p_actor` ≠ `p_user` ; auteur revérifié |
| `staff_mirror_upsert(p_user uuid, p_kc_subject text, p_enabled boolean, p_pin_set boolean)` | A | A | crée ou met à jour la ligne miroir |
| `staff_mirror_reconcile() → TABLE(user_id uuid, desired_enabled boolean, pin_set boolean)` | M | M | lignes à rapprocher (état voulu ≠ synchronisé) |
| `identify_staff_mirror(p_issuer text, p_subject text)` | A | A | comme `identify_person` pour un sujet du royaume `cashless-terminal` |
| `staff_session_open(p_jti text, p_user uuid, p_device uuid, p_expires timestamptz)` | A | A | écrit `staff_session` (durée ≤ 12 h, une session ouverte par terminal et par personne : l'ancienne est révoquée) ; la passerelle reçoit la ligne par `edge_staff_session` |
| `staff_session_check(p_jti text, p_device uuid) → uuid` | A | A | rend le `user_id` si la session existe, n'est ni révoquée ni expirée et appartient à ce terminal ; sinon NULL (l'API répond `401`) |
| `staff_session_revoke_user(p_user uuid, p_reason text) → int` | A | A | révoque les sessions ouvertes de la personne (raisons : `USER_DISABLED`, `ROLE_REVOKED`, `EVENT_CLOSED`, `ACCESS_RESENT`) ; rend le nombre |
| `approval_token_grant_create(p_jti text, p_approver uuid, p_device uuid, p_caller uuid, p_act text, p_act_hash text, p_expires timestamptz)` | A | A | écrit `approval_token_grant` ; `CL091` si l'approbateur n'a pas le rôle ou si valideur = appelant |
| `approval_token_grant_check(p_jti text, p_act text, p_act_hash text) → uuid` | A | A | rend `approver_id` si la ligne existe, n'est pas expirée et que `act` et `act_hash` égalent ceux de la requête reçue, sinon `CL091` ; l'usage unique reste l'`INSERT` de `approval_token_use` |

Modifiées : `app_user_guard`, `role_assignment_guard` (dernier `OPERATOR_ADMIN`, `CL086`), `vendor_admin_allowed`,
`begin_vendor_pin_check` et `open_vendor_session` (`pin_hash IS NULL` = PIN faux), `create_vendor` (`p_pin_hash`
facultatif : NULL en `SELF_CHOSEN`), `set_vendor_pin`. Tests : `tests_staff_rights.sql` (nouveau),
`tests_execute_grants.sql`, `tests_14m_rights.sql`, `tests_identity.sql`, `tests_vendors.sql`, `tests_approvals.sql`.

## 4. API : fichiers et messages

### 4.1 Répartition des fichiers communs

| Fichier | Lot | Contenu |
|---|---|---|
| `apps/api/src/identity/users/role-rules.ts` | IC-01 | `GRANTERS`, `ROLE_SCOPES`, `canManage`, `descendance` |
| `apps/api/src/identity/users/users.service.ts`, `users.controller.ts` | IC-01, IC-03 | droits, liste, fiche, désactivation, réactivation |
| `apps/api/src/identity/staff-accounts/identity-accounts.ts` | IC-03, IC-05 | `setEnabled`, `resetPassword` (royaume `cashless`) ; client `cashless-terminal` (autre classe, même dossier) |
| `apps/api/src/identity/staff-session/` | IC-04, IC-05 | `staff-session.controller.ts`, `.service.ts`, `terminal-client.ts` |
| `apps/api/src/identity/cashier-access/` | IC-04, IC-05 | `activate.service.ts`, `cashier-code.ts` (empreinte, existant) |
| `apps/api/src/approval/issue/` | IC-06 | `approval-token.controller.ts`, `.service.ts`, `approval-binding.ts` |
| `apps/api/src/identity/oidc-verifier.ts` | IC-05, IC-06 | second émetteur, liaison de la base |
| `apps/api/src/common/pin-rules.ts` | IC-04, IC-05 | `assertStrongPin`, `drawPin` (research R-19) |
| `apps/api/src/vendors/`, `apps/api/src/vendor-pin/` | IC-04 | activation, changement, tirage, déblocage |
| `apps/api/src/errors/sqlstate-map.ts`, `apps/api/src/http/language.ts` | IC-01 (contrat), IC-02 | `CL086` à `CL092`, messages fr et en des 3 `ProblemCode` |
| `apps/api/src/audit/audit.service.ts` | IC-01 et suivants | actions du `data-model.md` 2.5 |
| `apps/api/src/config/config.ts` | IC-05 et suivants | variables du 6 |

### 4.2 Codes d'erreur nouveaux (`ProblemCode`)

| Code | Statut | Sens | Messages |
|---|---|---|---|
| `STAFF_PIN_INVALID` | 401 | session du caissier refusée ; réponse unique (PIN faux, inconnu, verrouillé, désactivé, sans rôle, à activer) | fr, en |
| `ACTIVATION_CODE_INVALID` | 401 | code d'activation refusé ; réponse unique (caissier et vendeur) | fr, en |
| `USER_HAS_OTHER_MANAGERS` | 403 | désactivation refusée : la personne a des rôles hors de la gestion de l'appelant ; sans les lister | fr, en |

Réutilisés : `PIN_TOO_WEAK` (422), `APPROVAL_REQUIRED` et `APPROVAL_INVALID` (403), `REAUTH_REQUIRED` (401),
`CONFLICT_STATE` (409), `VALIDATION_FAILED` (422), `VENDOR_PIN_INVALID` (401), `FORBIDDEN` (403). `satisfies` de
`language.ts` fait échouer le typecheck si un message manque.

### 4.3 Opérations qui acceptent `X-Approval-Token` (liste fermée `APPROVAL_OPERATIONS`)

`releaseMedia` et `reversePayment` (existantes) ; `unlockVendor` et `unlockCashier` (nouvelles). Les autres
opérations du 3.4 de la SPEC (`closeCashSession`, achat « Autre », sortie de liste noire) **ne sont pas** dans E ;
ajouter une opération à la liste sans ADR fait échouer `approval-grant-bounds.spec.ts` (ADR-362, OP-N335).

## 5. Keycloak : actions appelées (liste fermée, ADR-359 et research R-14)

| Royaume | Client | Actions autorisées | Test |
|---|---|---|---|
| `cashless` | `cashless-staff-admin` (service) | `create`, `removeCreated`, **`setEnabled`**, **`resetPassword`** | `staff-accounts.spec.ts` : toute autre requête échoue ; refus de toute cible `PLATFORM_ADMIN` |
| `cashless-terminal` | `cashless-terminal-admin` (service, R-14, décidé : compte distinct) | `createUser`, `setEnabled`, `setPassword` (PIN non temporaire), `deleteCredential`, `getBruteForceStatus`, `clearBruteForce` | `terminal-admin-bounds.spec.ts` : liste fermée |
| `cashless-terminal` | `cashless-terminal-session` | direct grant (`grant_type=password`) | jeton d'accès 12 h au plus |
| `cashless-terminal` | `cashless-terminal-approval` | direct grant | jeton d'accès 5 min |

L'interface TypeScript : `TerminalIdentity` (`createMirror`, `setEnabled`, `setPin`, `clearPin`, `clearBruteForce`,
`passwordGrant(client, username, pin)`), implémentations `KeycloakTerminalIdentity` (réelle) et `FakeTerminalIdentity`
(`isFake = true`, refusée en production, test dans `production-guard.spec.ts`).

## 6. Variables d'environnement nouvelles (garde de production, C-004)

Toutes lues par `config.ts` ; en `NODE_ENV=production` le démarrage est **refusé** dans les cas de la dernière colonne,
un test par variable (modèle `production-guard.spec.ts`).

| Variable | Rôle | Refus de démarrage en production |
|---|---|---|
| `TERMINAL_IDENTITY_MODE` | `real` ou `fake` (défaut `fake` hors production) | `fake`, ou absente |
| `OIDC_TERMINAL_ISSUER`, `OIDC_TERMINAL_JWKS_URI` | émetteur et clés du royaume `cashless-terminal` | absentes, non `https`, ou égales à `OIDC_ISSUER` |
| `OIDC_TERMINAL_SESSION_AUDIENCE` | audience de la session (défaut `cashless-api`) | vide |
| `TERMINAL_IDP_BASE` | base des points d'accès (jetons, administration) | absente ou non `https` |
| `TERMINAL_SESSION_CLIENT_ID`, `TERMINAL_SESSION_CLIENT_SECRET` | client de la session | secret absent, de moins de 32 caractères, ou égal à un autre secret du processus |
| `TERMINAL_APPROVAL_CLIENT_ID`, `TERMINAL_APPROVAL_CLIENT_SECRET` | client de l'approbation | idem |
| `TERMINAL_ADMIN_CLIENT_ID`, `TERMINAL_ADMIN_CLIENT_SECRET` | compte de service du royaume (R-14, décidé) | idem |
| `VENDOR_CODE_HMAC_KEY` | clé de l'empreinte des codes du vendeur (32 octets au moins) | absente, clé de test, ou égale à `CASHIER_CODE_HMAC_KEY` ou à tout autre secret HMAC |
| `STAFF_SESSION_RETENTION_HOURS` | purge de `staff_session` (défaut 36 : 12 h de durée plus 24 h) | inférieure à 12 |
| `APPROVAL_GRANT_RETENTION_HOURS` | purge de `approval_token_grant` (défaut 24) | inférieure à 1 |

Existantes réutilisées : `OIDC_ISSUER`, `OIDC_APPROVAL_AUDIENCE`, `APPROVAL_TOKEN_MAX_SECONDS` (300),
`CASHIER_CODE_HMAC_KEY`, `IDENTITY_ADMIN_BASE`, `VENDOR_PIN_*`. Envoi du code par SMS ou e-mail : les canaux et les
gardes de faux existants (aucune variable nouvelle ; un test par canal prouve le refus du faux en production).

## 7. Back-office : forme

- `features/staff/staff-screen.tsx` : lit `managed`, `can_disable`, `role_assignments[].managed` ; boutons Désactiver,
  Réactiver, Retirer le rôle, Renvoyer l'accès, Débloquer **seulement** si l'API l'autorise ; `role-scope.ts` ne contient
  plus `GRANTERS` (E5), seulement les libellés.
- Test de cohérence des écrans (à créer) : pour chaque couple (administrateur, cible) de 2, la présence d'un bouton
  égale l'autorisation de l'API (FR-018).
- ORG-12 : `screen-map.json` `classement: "servi"`, `route` non nulle, `manques` vidé ; le code d'activation vit en
  mémoire de la page, jamais dans l'adresse, `localStorage`, `sessionStorage` ni journal ; effacé à la fermeture.
- `features/vendors/pin-dialog.tsx` : plus de saisie de PIN ; affiche le PIN tiré ou le code d'activation, une fois.
- i18n : fr, en, es, it, pt pour chaque texte (`i18n-translations.test.ts` échoue sinon).
