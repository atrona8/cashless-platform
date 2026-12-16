# WP16 : delta de `packages/contracts/openapi.yaml` (MCH-08, ADR-380, OP-N351)

Conception seule, rien n'est écrit dans le dépôt. Tous les chemins sont relatifs à la racine du dépôt.

## 0. Constats qui conditionnent le delta

1. **Le paramètre de chemin du commerçant s'appelle `merchant_id`** (composant `#/components/parameters/MerchantId`), pas
   `merchantId`. Le chemin existant est `/merchants/{merchant_id}/admins` ; les ajouts restent sous lui.
2. **ADR-380 est inexact sur un point.** Il écrit que `grantRole` et `revokeRole` « excluent le `MERCHANT_ADMIN` ». Le contrat
   dit le contraire : `grantRole` et `revokeRole` ont `x-roles: [PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]`
   (openapi.yaml l.8767 et l.8822, `roles.json` l.206-215, matrice `people.cases.ts` « MERCHANT_ADMIN → MERCHANT_ADMIN de son
   commerçant »). Seules `createStaffInvitation`, `sendUserInvitation`, `disableUser` (et `createStaffAccount`) l'excluent. Le
   retrait par le `MERCHANT_ADMIN` est donc **déjà possible** par `revokeRole` (garde `managingRole`, mais aucune garde du dernier
   administrateur), et l'invitation est impossible (le `MERCHANT_ADMIN` ne peut pas créer la personne). Voir `questions.md` Q2.
3. **La liste du relais** est fermée (232 opérations après WP06, 235 avec WP16).
4. **La garde de stabilité** (`tools/contract-stability/check.mjs`) n'admet que des ajouts listés avec empreinte. Ici :
   - `/paths/~1merchants~1{merchant_id}~1admins` est déjà une entrée `kind: path` (ajout de la 14m). Lui ajouter un `post`
     change son empreinte : **l'entrée est re-épinglée**, pas ajoutée. Idem `/components/schemas/MerchantAdmin`
     (`kind: schema`, ajout de la 14m) : ajouter des propriétés et les mettre dans `required` est donc permis, c'est un
     schéma entièrement nouveau depuis la référence `d2a7c538` (le refus « pas d'ajout à `required` » ne vise que les schémas
     de la référence, comme `Event`).
   - Nouvelles entrées : 2 chemins (`…/admins/{assignment_id}/invitation`, `…/admins/{assignment_id}/remove`) et 1 schéma
     (`MerchantAdminInvite`). Décompte attendu : **+3 entrées**, 2 re-épinglées (à mesurer, pas à deviner).
   - Les empreintes se calculent avec `canonical` et `sha256Hex` exportés par `check.mjs` (sous-arbre du candidat), pas à la
     main. Le fichier `contract-baseline.json` ne change que sur une ligne `Décision du porteur : 16/12/2026 ADR-380` (regex de
     `check-baseline-decision.mjs`) : le texte actuel d'ADR-380 dit « Acceptée par le porteur le 16/12/2026 », ce qui **ne
     correspond pas** à la regex. WP16 met donc la ligne dans le message du commit qui touche le fichier (WP15 possède
     `DECISIONS_ADR.md` et pourra ajouter la ligne à l'ADR).
5. **Aucun nouveau `ProblemCode`.** Tous les codes utilisés existent déjà avec leurs messages fr et en dans
   `apps/api/src/http/messages.fr.json` et `messages.en.json` (le `satisfies` de `language.ts` l'impose ; `NOT_FOUND`, `FORBIDDEN`, `USER_HAS_OTHER_MANAGERS`, `CONFLICT_STATE`, `VALIDATION_FAILED`,
   `REAUTH_REQUIRED`, `IDEMPOTENCY_KEY_REUSED`, `SERVICE_UNAVAILABLE`). Le refus du dernier administrateur est un
   `409 CONFLICT_STATE` au `detail` précis (comme `disableUser` pour le dernier `OPERATOR_ADMIN`). Un code dédié
   (`LAST_ADMIN`) coûterait une valeur d'énumération épinglée, une ligne de description, une bande de contrat et deux
   messages, pour un cas que l'écran évite déjà par `can_remove` (voir `questions.md` Q11).
6. **Aucune migration nécessaire** (détail dans `WP16-admins-commercant.md`, section « Base »). Pas de `0135`.

## 1. Choix d'identifiant : `assignment_id` seul

`listMerchantAdmins` ne rendait « ni identifiant de personne » (décision de la 14m, ADR-338). Les trois opérations nouvelles se
désignent par **l'identifiant de l'attribution `MERCHANT_ADMIN`** (`assignment_id`, composant `AssignmentId` existant), pas par
`user_id`. Raisons :
- on n'expose pas d'identifiant de personne au `MERCHANT_ADMIN` (donnée interne, jamais nécessaire) ;
- l'attribution est précisément ce que « retirer un administrateur » révoque ;
- la relance retrouve la personne côté serveur à partir de l'attribution ;
- l'attribution porte déjà sa portée (commerçant) : le contrôle « cette attribution est un `MERCHANT_ADMIN` actif de CE commerçant »
  est une seule requête, et une attribution d'un autre commerçant, révoquée ou inconnue donne le même `404`.

## 2. YAML proposé

### 2.1 `GET /merchants/{merchant_id}/admins` (existant, `listMerchantAdmins`) : description et schéma de réponse

`x-roles: [MERCHANT_ADMIN]` et `x-process: public` inchangés. Description remplacée par :

```yaml
      description: |
        Administrateurs actifs du commerçant (MCH-08) : nom affiché, date d'attribution, identifiant de l'attribution
        (`assignment_id`, à passer aux opérations de relance et de retrait) et trois indicateurs calculés par le serveur
        (`is_self`, `can_remove`, `can_resend_invitation`), jamais déduits par l'écran. Aucun e-mail, téléphone, sujet ni
        identifiant de personne. Rôle : `MERCHANT_ADMIN` du commerçant ; un autre commerçant, ou hors portée : `404` neutre.
        Pagination par curseur ; curseur invalide : `422 VALIDATION_FAILED`.
```

Schéma `MerchantAdmin` (remplace l'existant, `additionalProperties: false` conservé) :

```yaml
    MerchantAdmin:
      type: object
      additionalProperties: false
      description: |
        Administrateur actif d'un commerçant. Nom affiché, date d'attribution et identifiant de l'attribution seulement
        (jamais e-mail, téléphone, sujet ni identifiant de personne), avec ce que l'appelant peut faire sur cette ligne.
      required: [assignment_id, display_name, granted_at, is_self, can_remove, can_resend_invitation]
      properties:
        assignment_id:
          type: string
          format: uuid
          description: Attribution `MERCHANT_ADMIN` active ; identifiant des opérations `resendMerchantAdminInvitation` et `removeMerchantAdmin`.
        display_name:
          type: string
        granted_at:
          $ref: '#/components/schemas/Timestamp'
        is_self:
          type: boolean
          description: La ligne est celle de l'appelant (aucune action sur soi-même).
        can_remove:
          type: boolean
          description: |
            `removeMerchantAdmin` serait accepté sur cette ligne (règle « qui gère qui » de la mission E, jamais soi-même,
            et il resterait au moins un autre administrateur actif). Calculé par la même fonction que l'opération.
        can_resend_invitation:
          type: boolean
          description: |
            `resendMerchantAdminInvitation` serait accepté (même droit que `sendUserInvitation` : la personne a une adresse
            e-mail, un compte du serveur d'identité de l'API, n'est pas l'appelant et n'a pas d'autre rôle que l'appelant ne
            gère pas). Ne dit rien de l'état réel de l'invitation (le serveur d'identité ne le rend pas).
```

Justification, propriété par propriété :
- `assignment_id` : voir §1. Obligatoire (les trois opérations en dépendent) ; un schéma entièrement ajouté depuis la référence peut
  avoir une propriété de plus dans `required`.
- `is_self` : l'écran affiche « (vous) » sans comparer d'identifiants qu'il n'a pas. N'ouvre aucune information (l'appelant sait qui il est).
- `can_remove`, `can_resend_invitation` : même convention que `managed` et `can_disable` de `StaffUser` (mission E, E5 : « le
  back-office lit, il ne recopie pas »). Booléens, pas de raison détaillée (pas d'oracle sur les autres rôles de la personne).
- Pas de `status` : seules les personnes `ACTIVE` sont listées (requête inchangée), donc il serait toujours `ACTIVE`.

### 2.2 `POST /merchants/{merchant_id}/admins` : inviter par lien (`inviteMerchantAdmin`)

À ajouter sous le `get` existant du même chemin.

```yaml
    post:
      tags: [Organisation]
      operationId: inviteMerchantAdmin
      x-roles: [MERCHANT_ADMIN]
      x-process: public
      summary: Inviter un administrateur du commerçant par un lien
      description: |
        Crée, en une seule transaction, le compte de la personne (sans mot de passe), la personne et son attribution
        `MERCHANT_ADMIN` sur le commerçant du chemin, puis envoie à `email` un lien valable 72 heures pour choisir le mot de
        passe (ADR-375, ADR-380). Le rôle et la portée sont fixés par le chemin : un champ `role`, `scope_type` ou `scope_id`
        du corps est ignoré. Même effet que `createStaffInvitation` suivi de `grantRole`, sans ouvrir ces opérations au
        `MERCHANT_ADMIN`. `email` obligatoire (sinon `422`). Rôle : `MERCHANT_ADMIN` du commerçant ; un autre commerçant,
        un commerçant inconnu ou d'un autre prestataire : `404 NOT_FOUND` identique. Un compte existe déjà pour cette adresse :
        `409 CONFLICT_STATE`, sans dire où. Envoi impossible : `503 SERVICE_UNAVAILABLE`, rien n'est créé (le compte créé est
        supprimé, aucun lien n'est parti). Le lien n'est envoyé qu'après l'attribution du rôle. Exige une réauthentification
        récente (`auth_time` de moins de 300 secondes) : sinon `401 REAUTH_REQUIRED`, avant tout effet. Journalisé
        (`USER_CREATED`, `ROLE_GRANTED`, `USER_INVITATION_SENT`, rôle exercé `MERCHANT_ADMIN`).
      parameters:
        - $ref: '#/components/parameters/MerchantId'
        - $ref: '#/components/parameters/IdempotencyKey'
        - $ref: '#/components/parameters/RequestId'
        - $ref: '#/components/parameters/AcceptLanguage'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/MerchantAdminInvite'
            example:
              display_name: Awa Ndiaye
              email: awa.ndiaye@festival.test
      responses:
        '201':
          description: Compte créé, administrateur attribué et invitation envoyée.
          headers:
            X-Request-Id:
              $ref: '#/components/headers/X-Request-Id'
            Idempotency-Replayed:
              $ref: '#/components/headers/Idempotency-Replayed'
            Location:
              description: '`/v1/merchants/{merchant_id}/admins`'
              schema:
                type: string
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/MerchantAdmin'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '403':
          $ref: '#/components/responses/Forbidden'
        '404':
          $ref: '#/components/responses/NotFound'
        '409':
          $ref: '#/components/responses/Conflict'
        '422':
          $ref: '#/components/responses/Unprocessable'
        '503':
          $ref: '#/components/responses/ServiceUnavailable'
```

Schéma de la requête, nouveau :

```yaml
    MerchantAdminInvite:
      type: object
      required: [display_name, email]
      description: |
        Personne à inviter comme administrateur du commerçant du chemin. L'identifiant de connexion est l'e-mail. Tout champ
        inconnu est ignoré (comme `StaffAccountCreate`) ; ni rôle, ni portée, ni téléphone : l'invitation se fait par lien.
      properties:
        display_name:
          type: string
          minLength: 1
          maxLength: 200
        email:
          type: string
          format: email
          maxLength: 320
```

Justification :
- **`201` et `MerchantAdmin`** : la réponse est la ligne telle que la liste la rendrait ; aucun mot de passe, aucun login, aucun
  `user_id` (≠ `createStaffInvitation` qui rend `StaffUser` et `login`). La réponse n'est donc pas transitoire : elle est enregistrée et
  rejouée par l'idempotence (`Idempotency-Replayed`).
- **`email` obligatoire, pas de `phone`** : l'invitation est par lien (décision du porteur). Pas de repli par mot de passe provisoire (un
  secret rendu à un `MERCHANT_ADMIN`, plus large que ce qu'a décidé le porteur ; voir Q8).
- **`409` pour l'adresse connue** : voir Q5 (oracle d'existence de compte) ; message identique quelle que soit la cause.
- **`Idempotency-Key` obligatoire** : composant `IdempotencyKey` existant (UUID pour les autres que les terminaux).
- **`x-process: public`** : toutes les opérations du personnel du même tag l'ont (150 occurrences).
- **Réauth** : phrase type reprise telle quelle (même texte que 20 autres opérations) ; l'API pose `@RequireRecentAuth()`.

### 2.3 `POST /merchants/{merchant_id}/admins/{assignment_id}/invitation` : relancer (`resendMerchantAdminInvitation`)

Nouveau chemin.

```yaml
  /merchants/{merchant_id}/admins/{assignment_id}/invitation:
    post:
      tags: [Organisation]
      operationId: resendMerchantAdminInvitation
      x-roles: [MERCHANT_ADMIN]
      x-process: public
      summary: Renvoyer le lien d'invitation à un administrateur du commerçant
      description: |
        Le serveur d'identité renvoie, à l'adresse du compte, un lien valable 72 heures pour choisir le mot de passe. Même
        droit et mêmes refus que `sendUserInvitation` (jamais soi-même : `403` ; personne qui a un autre rôle que l'appelant ne
        gère pas : `403 USER_HAS_OTHER_MANAGERS` ; sans e-mail : `422` ; compte d'un autre serveur d'identité : `409` ; envoi
        impossible : `503`), appliqués à la personne de l'attribution `assignment_id`. Sans limite de fréquence (ADR-375).
        `assignment_id` doit être une attribution `MERCHANT_ADMIN` active du commerçant du chemin, sinon `404 NOT_FOUND`
        identique (autre commerçant, attribution retirée, personne désactivée, identifiant inconnu). Exige une
        réauthentification récente (`auth_time` de moins de 300 secondes) : sinon `401 REAUTH_REQUIRED`, avant tout effet.
        Journalisé (`USER_INVITATION_SENT`).
      parameters:
        - $ref: '#/components/parameters/MerchantId'
        - $ref: '#/components/parameters/AssignmentId'
        - $ref: '#/components/parameters/IdempotencyKey'
        - $ref: '#/components/parameters/RequestId'
        - $ref: '#/components/parameters/AcceptLanguage'
      responses:
        '200':
          description: Invitation envoyée.
          headers:
            X-Request-Id:
              $ref: '#/components/headers/X-Request-Id'
            Idempotency-Replayed:
              $ref: '#/components/headers/Idempotency-Replayed'
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/MerchantAdmin'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '403':
          $ref: '#/components/responses/Forbidden'
        '404':
          $ref: '#/components/responses/NotFound'
        '409':
          $ref: '#/components/responses/Conflict'
        '422':
          $ref: '#/components/responses/Unprocessable'
        '503':
          $ref: '#/components/responses/ServiceUnavailable'
```

Justification : chemin d'action sur l'attribution (`…/invitation`, comme `…/users/{user_id}/invitation` de `sendUserInvitation`) ; pas de
corps ; `200` (même statut que `sendUserInvitation`) ; la réponse est la ligne de liste (même schéma).

### 2.4 `POST /merchants/{merchant_id}/admins/{assignment_id}/remove` : retirer (`removeMerchantAdmin`)

Nouveau chemin.

```yaml
  /merchants/{merchant_id}/admins/{assignment_id}/remove:
    post:
      tags: [Organisation]
      operationId: removeMerchantAdmin
      x-roles: [MERCHANT_ADMIN]
      x-process: public
      summary: Retirer un administrateur du commerçant
      description: |
        Retire (révoque) l'attribution `MERCHANT_ADMIN` de la personne sur ce commerçant : elle perd l'accès à l'espace du
        commerçant. Son compte et ses autres rôles ne changent pas (aucune désactivation). Même règle que `revokeRole`
        (« qui gère qui » de la mission E ; jamais sa propre attribution : `403`). Retirer le dernier administrateur actif du
        commerçant : `409 CONFLICT_STATE` (deux retraits simultanés laissent toujours un administrateur). `assignment_id` doit être
        une attribution `MERCHANT_ADMIN` active du commerçant du chemin, sinon `404 NOT_FOUND` identique (autre commerçant,
        déjà retirée, personne désactivée, identifiant inconnu). Exige une réauthentification récente (`auth_time` de moins
        de 300 secondes) : sinon `401 REAUTH_REQUIRED`, avant tout effet. Journalisé (`ROLE_REVOKED`, rôle exercé `MERCHANT_ADMIN`).
      parameters:
        - $ref: '#/components/parameters/MerchantId'
        - $ref: '#/components/parameters/AssignmentId'
        - $ref: '#/components/parameters/IdempotencyKey'
        - $ref: '#/components/parameters/RequestId'
        - $ref: '#/components/parameters/AcceptLanguage'
      responses:
        '200':
          description: Administrateur retiré (la ligne telle qu'elle était, tous les indicateurs d'action à `false`).
          headers:
            X-Request-Id:
              $ref: '#/components/headers/X-Request-Id'
            Idempotency-Replayed:
              $ref: '#/components/headers/Idempotency-Replayed'
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/MerchantAdmin'
        '400':
          $ref: '#/components/responses/BadRequest'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '403':
          $ref: '#/components/responses/Forbidden'
        '404':
          $ref: '#/components/responses/NotFound'
        '409':
          $ref: '#/components/responses/Conflict'
```

Justification :
- **`POST …/remove` et non `DELETE`** : `revokeRole` est un `POST …/revoke` ; le relais traite le `POST` sans `upstream`, sans
  nouvelle forme de requête (`DELETE` ne sert qu'à `removeClosedDay`). Moins de surface au relais.
- **Révocation du rôle, pas désactivation de la personne** : la personne peut tenir d'autres rôles (autre commerçant) que le
  `MERCHANT_ADMIN` ne gère pas ; `canDisable` l'aurait refusé de toute façon. Voir Q3.
- **`404` pour une attribution déjà retirée** (au lieu du `409` de `revokeRole`) : la liste ne montre que les actives, donc une
  attribution retirée est « introuvable » exactement comme une inconnue (une seule branche, pas d'oracle).
- **`409` dernier administrateur** : un seul code, `CONFLICT_STATE`, `detail` précis.

## 3. Ce que le serveur réutilise (aucune règle recopiée)

| Besoin | Réutilisé | Où | Ajout de WP16 |
|---|---|---|---|
| Qui est le commerçant de l'appelant (404 avant toute requête) | `MerchantsService.assertInScope` | `apps/api/src/merchants/merchants.service.ts` | aucun |
| Prestataire, rôle exercé, audit | `TenantAccess.actor(req, ['MERCHANT_ADMIN'])` | `organization/tenant/tenant-access.ts` | aucun |
| Réauth récente | `@RequireRecentAuth()` | `identity/recent-auth.guard.ts` | posé sur les 3 routes |
| Clé d'idempotence, transaction métier | `@Idempotent({ scope: 'bo:' })` + `IdempotentTransaction` | `idempotency/idempotent.decorator.ts` | non transitoire (aucun secret rendu) |
| Création du compte et de la personne | `UsersService.create`, `accounts.create` | `identity/users/users.service.ts` | `createInvitation` scindée en deux temps (compte et personne / envoi) pour que le lien parte **après** l'attribution |
| Attribution du rôle | `UsersService.grant` (portée, jamais soi-même, `canManage`, `ROLE_GRANTED`) | idem | aucun |
| Envoi du lien | `UsersService.deliverInvitation` (`USER_INVITATION_SENT`) | idem | aucun |
| Relance : règles de refus | `UsersService.sendInvitation` | idem | les contrôles de précondition passent dans une fonction pure `invitationBlock(user, dto)` partagée avec le calcul de `can_resend_invitation` |
| Retrait | `UsersService.revoke` (`managingRole`, jamais soi-même, `ROLE_REVOKED`, `revoked_by`) | idem | garde du dernier administrateur **avant** l'appel (verrou + décompte), voir WP16 |
| `can_remove`, `can_resend_invitation` | `UsersService.describe` → `manages` (`role-rules.ts`), `canDisable` | idem | `activeAssignments` lu une fois par page |
| Compensation d'échec | `accounts.removeCreated` (comme `UsersController.createInvitation`) | `identity/staff-accounts/identity-accounts.ts` | aucun |
| SQL | tables `app_user`, `role_assignment` ; `user_scope_check` (déjà `MANAGES` pour `MERCHANT_ADMIN` → `MERCHANT_ADMIN` de son commerçant, 0128 l.331-334) | `packages/ledger-sql/migrations/0128_staff_rights.sql` | aucun |

## 4. Fichiers de contrat dérivés (à régénérer, jamais à la main)

- `packages/contracts/generated/**` et `packages/contracts/dart/**` : `npm run generate` puis `npm run check -w @cashless/contracts`.
- `apps/back-office/src/generated/operation-roles.ts` : `npm run gen:roles -w @cashless/back-office` (ajoute les 3 opérations, rôle `MERCHANT_ADMIN`).
- `tools/contract-stability/x-roles/roles.json` : 3 entrées (`roles: ["MERCHANT_ADMIN"]`, `source` = contrôleur et ligne, `note` « ADR-380, mission AU, WP16 ») ; `apply.mjs` ordre canonique ; `x-roles.test.mjs` vert.
- `tools/contract-stability/contract-baseline.json` : 2 empreintes re-épinglées (`/paths/~1merchants~1{merchant_id}~1admins`, `/components/schemas/MerchantAdmin`) et 3 entrées ajoutées ; ligne `Décision du porteur : 16/12/2026 ADR-380` dans le message du commit.
- `tools/contract-stability/check.test.mjs` : décompte des différences admises relevé de la mesure (+3), commentaire « mission AU, WP16, ADR-380 ».
- Bande de contrat `apps/api/test/unit/contracts/audit-au-merchant-admins-strip.ts` : retire le `post` de `/merchants/{merchant_id}/admins`, les deux chemins ajoutés et le schéma `MerchantAdminInvite`. Elle doit s'appliquer **avant** `withoutMission14m` (qui retire tout le chemin et contrôle que seules ses opérations y sont : « opération en trop dans les chemins retirés »). `MerchantAdmin` n'a pas à être restauré : `withoutMission14m` retire le schéma entier. Elle entre dans les chaînes `withoutAuditAu4(withoutAuditAu3(withoutAuditAu1(...)))` de `mission-e-contract.spec.ts`, `contract-step1-2.0.spec.ts`, `contract-additions-9b.spec.ts`, `contract-refund-removal.spec.ts`, `device-keys-503.spec.ts`, `receive-psp-webhook-12b1.spec.ts`.

## 5. Relais du back-office (3 opérations à ajouter, WP06 les a closes à 232)

`apps/back-office/src/server/bff/operations.ts` (liste fermée ; commentaire d'en-tête « 235 opérations ») :

```ts
inviteMerchantAdmin: post('/merchants/{merchant_id}/admins', ['merchant_id']),
resendMerchantAdminInvitation: post(
  '/merchants/{merchant_id}/admins/{assignment_id}/invitation',
  ['merchant_id', 'assignment_id'],
  'none',
),
removeMerchantAdmin: post(
  '/merchants/{merchant_id}/admins/{assignment_id}/remove',
  ['merchant_id', 'assignment_id'],
  'none',
),
```

(`post()` pose `idempotent` et `write` : clé obligatoire, garde de réauth du relais avant le corps ; `listMerchantAdmins` est déjà relayée.) Aussi :
`apps/back-office/src/lib/api/types.ts` (`BffOperationId` : +3 noms, commentaire « 235 »), `test/server/bff/added-au-merchant-admins.ts` (nouvelle liste
de 3, forme de `added-au.ts`), `operations-list.test.ts` (232 → 235 et la 236e fictive), `operations-contract.test.ts` / `contract-match.test.ts`
(rien à éditer si elles lisent les listes ; sinon ajouter la liste).

## 6. Ce qui n'est PAS dans le delta (volontairement)

- Aucun `x-roles` modifié sur `grantRole`, `revokeRole`, `createStaffInvitation`, `sendUserInvitation`, `disableUser`, `enableUser`.
- Aucun nouveau `ProblemCode`, aucun nouvel en-tête, aucun nouveau paramètre ni composant de réponse.
- Aucune opération pour les autres rôles (`OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PLATFORM_ADMIN`) : ils ont déjà PLT-03, OPE-04, ORG-07 (`createStaffInvitation` + `grantRole`, `EntityAdmins`). Voir Q1.
- Aucun champ de statut d'invitation (« en attente » / « acceptée ») : le serveur d'identité ne le rend pas (`identity-accounts.ts`), et un champ à ajouter au contrat serait un autre ajout à soumettre.
