---
work_package_id: WP16
title: Administrateurs du commerçant par le MERCHANT_ADMIN (MCH-08, ADR-380)
dependencies: [WP05, WP06, WP10]
requirement_refs:
- FR-002
- FR-003
- NFR-003
- NFR-004
- NFR-005
- C-002
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
subtasks: [T071, T072, T073, T074, T075, T076, T077, T078, T079]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-16T00:00:00Z'
  agent: claude
  action: Prompt written by hand (decision du porteur 16/12/2026, ADR-380, OP-N351) ; T047 de WP10 transféré ici
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/merchants/
create_intent: [apps/api/src/merchants/merchant-admins.controller.ts, apps/api/src/merchants/merchant-admins.service.ts, apps/api/src/identity/users/merchant-admin-rules.ts, apps/api/test/integration/merchant-admins/merchant-admins-write.spec.ts, apps/api/test/integration/merchant-admins/merchant-admins-race.spec.ts, apps/api/test/unit/merchants/merchant-admin-rules.spec.ts, apps/api/test/unit/contracts/audit-au-merchant-admins-strip.ts, apps/api/test/unit/contracts/audit-au-merchant-admins-contract.spec.ts, apps/api/test/support/mission-au-merchant-admins-operations.ts, apps/api/test/integration/end-to-end/x-roles-cases/merchant-admins.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/merchant-admins-au.cases.ts, apps/back-office/test/server/bff/added-au-merchant-admins.ts, apps/back-office/src/features/merchant-admins/invite-merchant-admin-dialog.tsx, apps/back-office/src/features/merchant-admins/merchant-admin-actions.tsx, apps/back-office/test/ui/merchant-admins/merchant-admins-write.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/merchants/**, apps/api/src/identity/users/users.service.ts, apps/api/src/identity/users/users.module.ts, apps/api/src/identity/users/merchant-admin-rules.ts, apps/api/test/integration/merchants-14m/merchant-reads.spec.ts, apps/api/test/integration/merchant-admins/**, apps/api/test/unit/merchants/**, apps/api/test/support/mission-au-merchant-admins-operations.ts, apps/api/test/integration/end-to-end/x-roles-cases/merchant-admins.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/merchant-admins-au.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts, apps/back-office/src/lib/api/types.ts, apps/back-office/src/features/merchant-admins/**, 'apps/back-office/src/app/[locale]/(staff)/merchant/admins/**', apps/back-office/test/ui/merchant-admins/**]
role: implementer
tags: []
---
# Work Package Prompt: WP16 : Administrateurs du commerçant par le MERCHANT_ADMIN (MCH-08, ADR-380)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.

**Décisions du porteur du 16/12/2026 (ADR-380, OP-N351), à appliquer, pas à rouvrir** (détail : `<M>/wp16-questions.md`) :
- **Q1** : `x-roles: [MERCHANT_ADMIN]` seul pour les trois opérations.
- **Q2** : `grantRole` et `revokeRole`, déjà ouverts au `MERCHANT_ADMIN` (mission E), restent tels quels ; le texte d'ADR-380 est corrigé.
- **Q3** : retirer = révoquer l'attribution `MERCHANT_ADMIN` de ce commerçant seulement ; le compte et ses autres rôles restent.
- **Q5** : `409` de l'invitation accepté avec un message neutre et identique ; réauth récente, clé d'idempotence, audit.
- **Q6** : garde du dernier administrateur dans l'API (verrou de transaction par commerçant + décompte), aucune migration.
- Autres questions (Q4, Q7 à Q11) : la recommandation s'applique.

À lire :
- `docs/DECISIONS_ADR.md` ADR-380 (fin du fichier), ADR-375 (invitation par lien), ADR-346 ; `docs/POINTS_OUVERTS.md` OP-N351.
- `<M>/wp16-contrat.md` (copie de `contrat.md`) : **fait foi pour le delta de contrat**, avec ce que le serveur réutilise.
- `<M>/interfaces.md` A1, A2, A5, §3 (ligne MCH-08) ; `<M>/spec.md` FR-002, FR-003, C-002, cas limites « Dernier administrateur »,
  « Écriture concurrente ».
- Contrat : `packages/contracts/openapi.yaml` (`listMerchantAdmins` l.14564, schémas `MerchantAdmin`, `MerchantAdminPage`, paramètres
  `MerchantId`, `AssignmentId`, `IdempotencyKey` ; modèle d'opérations « personnes » : `createStaffInvitation`, `sendUserInvitation`,
  `revokeRole` l.8590-8860) ; `tools/contract-stability/` (`check.mjs`, `contract-baseline.json`, `x-roles/roles.json`, `apply.mjs`,
  `check.test.mjs`).
- API : `apps/api/src/merchants/` (controller, service, module : `assertInScope`), `apps/api/src/identity/users/users.service.ts`
  (`createInvitation`, `sendInvitation`, `deliverInvitation`, `grant`, `revoke`, `describe`, `activeAssignments`, `scopeOf`),
  `role-rules.ts` (`manages`, `managingRole`, `canDisable` : **ne pas modifier**), `users.controller.ts` (modèle de compensation
  `removeCreated`), `user-lifecycle.controller.ts` (modèle de route idempotente à réauth), `vendors.controller.ts` (route de
  commerçant idempotente), `organization/tenant/tenant-access.ts`, `identity/recent-auth.guard.ts`.
- Base (lecture seule) : `packages/ledger-sql/migrations/0128_staff_rights.sql` (`user_scope_check` l.309-360, `role_assignment_guard`,
  verrou `operator-admins:`), `0134_audit_corrections.sql` (rien à y ajouter).
- Tests existants : `apps/api/test/integration/merchants-14m/merchant-reads.spec.ts`, `x-roles-cases/people.cases.ts`,
  `x-roles-cases/lectures-14m.cases.ts`, `backoffice-isolation-cases/lectures-14m.cases.ts`,
  `backoffice-isolation.spec.ts`, `apps/api/test/unit/contracts/mission-14m-strip.ts` et `audit-au4-strip.ts` (modèle de bande).
- Back-office : `src/features/merchant-admins/` (écran en lecture seule, messages), `src/features/staff/entity-admins.tsx`,
  `new-member-dialog.tsx`, `resend-invitation-dialog.tsx` (modèles de dialogues et de textes), `src/components/write-dialog.tsx`,
  `src/lib/api/use-write.ts`, `src/features/merchant-space/use-merchant-space.ts`, `src/server/bff/operations.ts`,
  `test/ui/merchant-admins/merchant-admins.test.tsx`, `test/server/bff/added-au.ts` et `operations-au.test.ts` (modèles).

## Fichiers hors carte admis (exception A15, décision du 16/12/2026)

Ces chemins appartiennent à WP05 (contrat) ou à WP06 (relais), tous deux **approuvés** ; WP16 en dépend et les modifie
en retouche hors carte, justifiée dans la note du lot (Spec Kitty refuse qu'un lot nouveau les possède : leurs lanes
seraient fusionnées). Ne touche à rien d'autre hors de `owned_files`.

- `packages/contracts/openapi.yaml`
- `packages/contracts/generated/**`
- `packages/contracts/dart/**`
- `tools/contract-stability/contract-baseline.json`
- `tools/contract-stability/x-roles/roles.json`
- `tools/contract-stability/check.test.mjs`
- `apps/back-office/src/generated/operation-roles.ts`
- `apps/api/test/unit/contracts/audit-au-merchant-admins-strip.ts`
- `apps/api/test/unit/contracts/audit-au-merchant-admins-contract.spec.ts`
- `apps/api/test/unit/contracts/mission-e-contract.spec.ts`
- `apps/api/test/unit/contracts/contract-step1-2.0.spec.ts`
- `apps/api/test/unit/contracts/contract-additions-9b.spec.ts`
- `apps/api/test/unit/contracts/contract-refund-removal.spec.ts`
- `apps/api/test/unit/contracts/device-keys-503.spec.ts`
- `apps/api/test/unit/contracts/receive-psp-webhook-12b1.spec.ts`
- `apps/back-office/src/server/bff/operations.ts`
- `apps/back-office/test/server/bff/**`

## Objective

Le `MERCHANT_ADMIN` invite (par lien), relance et retire les administrateurs de **son** commerçant depuis MCH-08, par trois
opérations **dédiées** sous `/merchants/{merchant_id}/admins`, sans ouvrir aucune opération générique (FR-002, FR-003, ADR-380).
`listMerchantAdmins` rend l'identifiant de l'attribution et trois indicateurs d'action calculés par le serveur. Les trois
opérations appellent les **mêmes services** que les opérations génériques (`UsersService`), avec une portée restreinte au
commerçant de l'appelant : aucune règle de droit n'est recopiée.

## Constats de la conception (à garder en tête)

1. Le paramètre de chemin est `merchant_id` (snake_case). Les opérations se désignent par `assignment_id` (composant `AssignmentId`),
   pas par `user_id` : aucun identifiant de personne n'est rendu.
2. **Contrairement à ADR-380**, `grantRole` et `revokeRole` ont déjà `MERCHANT_ADMIN` dans `x-roles` (mission E). Tu n'y touches pas
   (Q2, option A) ; ne te sers d'aucune des deux dans l'écran ni dans les opérations dédiées si ce n'est via `UsersService`.
3. Le « dernier administrateur » n'est atteignable que par deux retraits simultanés (l'appelant ne peut pas se retirer) : la garde est
   un verrou consultatif de transaction par commerçant plus un décompte, prouvée par un vrai test de concurrence.
4. **Migration : aucune.** Les fonctions SQL existantes suffisent avec la portée commerçant : `user_scope_check` donne déjà `MANAGES`
   (MERCHANT_ADMIN → MERCHANT_ADMIN de son commerçant, 0128 l.331-334), `role_assignment_guard` accepte l'attribution et la révocation,
   l'insertion de `app_user` et de `role_assignment` passe par la RLS du prestataire sans test de rôle. La garde du dernier administrateur
   est faite par l'API (Q6, option A). **Si tu constates qu'une migration serait nécessaire, arrête-toi et signale-le : A6 (une seule
   migration, `0134`) l'interdit sans accord.**
5. Le relais du back-office doit gagner **trois** opérations (liste fermée de 232 à 235). A2 dit « WP06 seul » : ceci est une exception
   décidée par le porteur (ADR-380), que l'orchestrateur reporte dans `interfaces.md`.

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json` (nouvelle lane, après les lanes de
  WP05, WP06 et WP10 : WP16 réécrit des fichiers qu'ils possèdent). Lance d'abord `merge-deps.sh <lettre>` et vérifie que les trois lots
  sont fusionnés dans la lane.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP16 --agent claude --mission corrections-audit-01M9XGQ7`.
- Écris d'abord les tests (T074, T075, T078) : ils doivent **échouer** avant le code (liste dans « Tests »).

## Sous-tâches

### T071 : contrat et fichiers dérivés

- Applique `<M>/wp16-contrat.md` à `packages/contracts/openapi.yaml` : description et schéma `MerchantAdmin` (4 propriétés de plus),
  `post` de `/merchants/{merchant_id}/admins` (`inviteMerchantAdmin`), chemins `…/{assignment_id}/invitation`
  (`resendMerchantAdminInvitation`) et `…/{assignment_id}/remove` (`removeMerchantAdmin`), schéma `MerchantAdminInvite`. Chaque opération :
  `x-roles: [MERCHANT_ADMIN]`, `x-process: public`, paramètres `MerchantId`, `AssignmentId` (sauf l'invitation), `IdempotencyKey`,
  `RequestId`, `AcceptLanguage`, phrase de réauth type, réponses du contrat. **Rien d'autre ne change** (aucun `x-roles` existant,
  aucun `ProblemCode`).
- `npm run generate` puis `npm run check -w @cashless/contracts` (TypeScript et Dart) ; `npm run gen:roles -w @cashless/back-office`.
  Jamais à la main.
- `x-roles/roles.json` : 3 entrées (ordre canonique, `apply.mjs`) ; `node --test tools/contract-stability/x-roles/x-roles.test.mjs`.
- `contract-baseline.json` : re-épingle `/paths/~1merchants~1{merchant_id}~1admins` et `/components/schemas/MerchantAdmin`, ajoute
  deux chemins et `MerchantAdminInvite`, avec les empreintes calculées par `canonical` et `sha256Hex` de `check.mjs` (jamais à la main) ;
  `check.test.mjs` : décompte relevé par la mesure, commentaire « mission AU, WP16, ADR-380 ». **Le message du commit contient la ligne
  `Décision du porteur : 16/12/2026 ADR-380`** (regex de `check-baseline-decision.mjs`).
- Bande de contrat `audit-au-merchant-admins-strip.ts` (retire `post` du chemin existant, les deux chemins, `MerchantAdminInvite`) ;
  ajoute-la à la chaîne `withoutAuditAu4(withoutAuditAu3(withoutAuditAu1(...)))` des six spécifications listées dans `owned_files`,
  **avant** `withoutMission14m` (qui retire le chemin entier et refuse une opération en trop). Test de la bande :
  `audit-au-merchant-admins-contract.spec.ts` (voir « Tests »).

### T072 : briques de `UsersService` (aucune règle recopiée)

Dans `apps/api/src/identity/users/users.service.ts`, sans changer le comportement des routes existantes (leurs tests restent verts) :

- **Scinder `createInvitation`** en deux temps : (1) `registerInvitedAccount(client, operatorId, input, actor, accounts, onCreated)` =
  la création du compte sans mot de passe et de la personne (aujourd'hui la première moitié) ; (2) l'envoi (`deliverInvitation`).
  `createInvitation` appelle les deux dans le même ordre qu'avant. Nouvelle méthode
  `inviteWithRole(client, operatorId, input, target: {role, scopeType, scopeId}, actor, accounts, onCreated)` :
  `registerInvitedAccount` → `grant` (même méthode que `grantRole`, qui juge portée, soi-même, `canManage`) → **`deliverInvitation` en
  dernier**. Ainsi un refus de `grant` annule tout avant qu'un lien soit parti, et un échec d'envoi (`503`) annule l'attribution aussi.
- **`invitationBlock(user, dto): null | 'DISABLED' | 'FOREIGN_ISSUER' | 'NO_EMAIL' | 'HAS_OTHER_MANAGERS' | 'SELF'`**, fonction pure
  (dans `merchant-admin-rules.ts`) : `sendInvitation` s'en sert pour choisir l'erreur (mêmes codes et mêmes `detail` qu'aujourd'hui), la
  liste s'en sert pour `can_resend_invitation`. Une seule règle.
- **Garde du dernier administrateur**, dans `merchant-admin-rules.ts` : `lockMerchantAdmins(client, merchantId)`
  (`pg_advisory_xact_lock(hashtextextended('merchant-admins:' || $1, 0))`) et `activeAdminsExcluding(client, merchantId, assignmentId)`
  (attributions `MERCHANT_ADMIN` de la portée `MERCHANT` non retirées, personnes `ACTIVE`, hors la cible). Fonction pure
  `canRemoveLastGuard(count)`.
- `users.module.ts` : exporte `UsersService` et `IDENTITY_ACCOUNTS` (aujourd'hui rien n'est exporté) ; `MerchantsModule` importe `UsersModule`.

### T073 : API des administrateurs du commerçant

Nouveaux `apps/api/src/merchants/merchant-admins.controller.ts` et `merchant-admins.service.ts` ; `MerchantsController` perd la route
`GET admins` (déplacée, même chemin) et `merchantAdminDto` ; `MerchantsService.admins` est remplacé.

- Les quatre routes : `actor = access.actor(req, ['MERCHANT_ADMIN'])` ; `requireUuid(merchantId)` ; `assertInScope` **avant toute lecture
  et avant tout calcul d'empreinte** (hors portée, inconnu, autre prestataire : le même `404`).
- `GET` : lignes (`ra.id`, `ra.user_id`, personne, `m.parent_id`) comme avant ; `activeAssignments` **une fois par page** ;
  `describe` ; `is_self` ; `can_remove = managed(attribution) && !is_self && actifs ≥ 2` (même fonction que l'opération, nombre d'actifs
  lu sur le commerçant entier, pas sur la page) ; `can_resend_invitation = invitationBlock(...) === null`. Le DTO ne rend **que**
  `assignment_id`, `display_name`, `granted_at`, `is_self`, `can_remove`, `can_resend_invitation` (liste blanche, jamais `SELECT *` ni
  `user_id`, e-mail, téléphone, sujet).
- `POST /merchants/:merchant_id/admins` : `@RequireRecentAuth()`, `@Idempotent({ scope: 'bo:' })` (réponse **non** transitoire : aucun
  secret) ; corps `parseStaffAccountCreate`-compatible mais **e-mail obligatoire** (`422` sinon, rien créé), `role`, `scope_type`,
  `scope_id`, `phone` ignorés ; `inviteWithRole(MERCHANT_ADMIN, MERCHANT, merchantId)` ; compensation `accounts.removeCreated` comme
  `UsersController.createInvitation` ; `201`, en-tête `Location`, réponse = la ligne de liste.
- `POST …/:assignment_id/invitation` : `@RequireRecentAuth()`, `@Idempotent`, `@HttpCode(200)` ; `findAdminAssignment(client, actor,
  merchantId, assignmentId)` (attribution `MERCHANT_ADMIN` active, portée `MERCHANT` = le commerçant, `operator_id`, personne `ACTIVE`,
  sinon le **même** `404` que l'inconnue) puis `UsersService.sendInvitation` (mêmes refus que `sendUserInvitation`).
- `POST …/:assignment_id/remove` : `@RequireRecentAuth()`, `@Idempotent`, `@HttpCode(200)` ; `findAdminAssignment` ; `lockMerchantAdmins` ;
  `activeAdminsExcluding = 0` → `409 CONFLICT_STATE` ; `UsersService.revoke` (jamais soi-même, `managingRole`, `ROLE_REVOKED`,
  `revoked_by`) ; réponse = la ligne avec `can_remove` et `can_resend_invitation` à `false`.
- Audit : **aucun code nouveau** (`USER_CREATED`, `ROLE_GRANTED`, `USER_INVITATION_SENT`, `ROLE_REVOKED`, rôle exercé `MERCHANT_ADMIN`) ;
  donc `apps/back-office/src/generated/audit-codes.ts` (WP03) n'est pas touché.
- **Aucune** opération générique n'est ouverte : `x-roles` de `grantRole`, `revokeRole`, `createStaffInvitation`, `sendUserInvitation`,
  `disableUser`, `enableUser` inchangés.

### T074 : tests de l'API (voir « Tests »)

### T075 : balayages `x-roles` et isolement

- `x-roles-cases/merchant-admins.cases.ts` : un cas par opération (personne et attribution fraîches à chaque appel, comme `people.cases.ts`).
- `backoffice-isolation-cases/merchant-admins-au.cases.ts` : un cas par opération sur un commerçant de A, appelé par le personnel de B.
- `apps/api/test/support/mission-au-merchant-admins-operations.ts` : liste figée des 3 opérations ; `backoffice-isolation.spec.ts` les
  ajoute à `swept` et à sa garde d'effectif (cas orphelin = échec). **Rappel de la consigne du projet** : ces listes d'exclusion sont
  tenues à la main ; ne retire aucune opération d'une liste existante.

### T076 : relais du back-office

Les 3 `post(...)` de `<M>/wp16-contrat.md` §5 dans `operations.ts` (`write`, `idempotent`, `body: 'none'` pour la relance et le retrait ; corps
JSON pour l'invitation), `BffOperationId` dans `src/lib/api/types.ts`, `added-au-merchant-admins.ts`, `operations-list.test.ts` (235, et la
236e fictive), `operations-contract.test.ts`. Ne touche à aucune autre entrée. **Fichier à faire relire par une personne** (liste fermée).

### T077 : écran MCH-08

Réécris `merchant-admins-screen.tsx` (route `merchant/admins` inchangée, aucune route nouvelle) :
- Liste : nom, date, mention « (vous) » si `is_self`, colonne d'actions.
- « Inviter un administrateur » (bouton visible si `can('inviteMerchantAdmin')`) : `invite-merchant-admin-dialog.tsx` (nom, e-mail ; erreurs de
  champ ; `useWrite` et `ReauthPrompt` comme `new-member-dialog.tsx`, **sans** mot de passe provisoire ni repli) ; succès : « Invitation envoyée à
  {email} » ; `409` : texte neutre (Q5) ; `503` : « envoi impossible, rien n'a été créé ».
- « Renvoyer l'invitation » : bouton si `row.can_resend_invitation && can('resendMerchantAdminInvitation')` ; confirmation (WriteDialog) qui dit
  ce qui part (un lien valable 72 heures, à l'adresse du compte).
- « Retirer » : bouton si `row.can_remove && can('removeMerchantAdmin')` ; confirmation destructive qui dit les conséquences (perd l'accès à
  l'espace du commerçant ; son compte et ses autres droits restent ; peut être invité de nouveau). Succès : relis la liste.
- Bandeau d'avertissement quand la liste est complète (`!hasMore`) et qu'il n'y a qu'un administrateur actif (l'appelant) : « vous êtes le seul
  administrateur actif, invitez-en un second » ; aucun bouton de retrait n'existe alors.
- **Les boutons suivent `can_remove`, `can_resend_invitation` et `operation-roles.ts` : l'écran ne recopie aucune règle.** `409` : relire la
  liste et garder le dialogue lisible (jamais écraser en silence) ; `404` : « Administrateur introuvable » (toute cause) et relecture ;
  `401 REAUTH_REQUIRED` : invite de réauthentification, la saisie reste.
- Textes dans `src/features/merchant-admins/messages.*.json` (fr, en, es, it, pt) et `messages.ts` ; ne touche pas `src/i18n/**` (WP08).
- Vérifie les quatre emplacements de FR-002 (PLT-03, OPE-04, ORG-07, MCH-08) comme le demandait T047 et note ce qui manquait (le
  `EntityAdmins` des trois premiers existe, A1).

### T078 : tests d'interface et textes (voir « Tests »)

### T079 : revérifications, mutations, note du lot

Exécute la liste de « Definition of Done », les mutations de « Ce que le relecteur doit tenter de casser », et écris la note du lot : texte à
consigner par WP15 (risque, bornes, test), fichiers à faire relire, réponses aux questions, et la correction d'ADR-380 sur `grantRole` et
`revokeRole` (Q2).

## Tests (écrits d'abord, ils doivent échouer avant le code)

API, `apps/api/test/integration/merchant-admins/merchant-admins-write.spec.ts` (identité de test : l'`IDENTITY_ACCOUNTS` factice qui compte les
comptes créés, supprimés et les liens envoyés ; mise en place comme `merchant-reads.spec.ts`) :
1. **Invitation** : `201` ; une personne (`created_by` = l'appelant), une attribution `MERCHANT_ADMIN` / `MERCHANT` / ce commerçant, un seul lien
   envoyé, trois lignes d'audit (`USER_CREATED`, `ROLE_GRANTED`, `USER_INVITATION_SENT`) avec le rôle exercé `MERCHANT_ADMIN` ; la réponse ne
   contient ni `user_id`, ni e-mail, ni sujet, ni login, ni mot de passe.
2. Un corps qui porte `role: 'OPERATOR_ADMIN'`, `scope_type`, `scope_id` d'un autre commerçant : ignorés, seule l'attribution du chemin existe.
3. Sans e-mail, avec téléphone seul : `422`, **rien** créé (ni personne, ni compte factice).
4. Envoi du lien en échec : `503`, ni personne, ni attribution, compte factice supprimé, **aucun lien envoyé**. Refus du `grant` (forcé) : tout
   annulé et **aucun lien envoyé** (l'ordre « lien en dernier » est prouvé).
5. Adresse déjà connue : `409 CONFLICT_STATE`, même corps quelle que soit la cause.
6. Réauth périmée (`auth_time` trop ancien) : `401 REAUTH_REQUIRED` pour chacune des trois, **avant tout effet** (aucune ligne écrite, la clé
   d'idempotence reste libre).
7. Idempotence : même clé deux fois → un seul effet et `Idempotency-Replayed: true` ; même clé avec un autre corps →
   `IDEMPOTENCY_KEY_REUSED` ; sans clé → `400`.
8. **Portée** : autre commerçant du même prestataire, commerçant d'un autre prestataire, commerçant inconnu, identifiant mal formé → `404` au **corps
   identique**, aucune ligne écrite, aucun lien envoyé ; `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER` : `403`, aucun effet.
9. **Relance** : `200`, un lien, `USER_INVITATION_SENT` ; soi-même `403` ; attribution d'un autre commerçant, retirée, de personne désactivée,
   inconnue → `404` identique ; personne qui a un autre rôle non géré → `403 USER_HAS_OTHER_MANAGERS` ; sans e-mail `422` ; autre
   serveur d'identité `409`.
10. **Retrait** : `200`, `revoked_at` et `revoked_by` posés, la personne reste `ACTIVE`, ses autres rôles intacts, `ROLE_REVOKED` ; elle disparaît
    de la liste ; soi-même `403` ; déjà retirée `404` ; rejeu de la même clé : même réponse.
11. **Liste** : `assignment_id`, `is_self`, `can_remove`, `can_resend_invitation` ; liste blanche exacte des clés (le test échoue si une clé de plus
    apparaît : e-mail, téléphone, `user_id`, sujet) ; `can_remove` faux pour soi-même et quand il n'y a qu'un autre administrateur actif ; autre
    commerçant `404`.

`merchant-admins-race.spec.ts` (**vrai parallélisme**, deux connexions) : A et B administrateurs du même commerçant, A retire B et B retire A en
même temps (deux fois sur trois rondes de clés différentes) : exactement une réussite et un `409 CONFLICT_STATE` ; il reste toujours ≥ 1 administrateur
actif. Idem avec trois administrateurs : jamais zéro.

Unitaires : `merchant-admin-rules.spec.ts` (`invitationBlock` : un cas par raison et l'ordre ; garde du dernier ; la liste et la relance donnent le
même verdict pour les mêmes entrées) ; `audit-au-merchant-admins-contract.spec.ts` : la bande restitue le contrat d'avant (égal à la version
sans les ajouts), les 3 opérations ont `x-roles: ['MERCHANT_ADMIN']`, `Idempotency-Key`, la phrase de réauth, `MerchantAdmin` est
`additionalProperties: false` et ses clés sont exactement les 6 attendues, `MerchantAdminInvite` n'a ni `role`, ni `scope_*`, ni `phone` ; les
`x-roles` de `grantRole`, `revokeRole`, `createStaffInvitation`, `sendUserInvitation`, `disableUser` sont **inchangés** (valeurs figées dans le test).

Balayages : `x-roles-cases` (aucun autre rôle n'est admis, le `MERCHANT_ADMIN` l'est) et `backoffice-isolation` (le personnel de B reçoit `403`
ou `404`, aucun identifiant de A dans la réponse, l'état de A ne bouge pas : personnes, rôles, audit). Garde d'effectif : 3 opérations de plus.

Relais : `operations-list.test.ts` (235), `operations-au-merchant-admins` (chaque opération correspond au contrat : chemin, méthode, paramètres, clé,
corps), `route-write.test.ts` : refus sans réauth récente.

Interface (`test/ui/merchant-admins/merchant-admins-write.test.tsx`) : liste avec « (vous) » ; invitation réussie (e-mail et nom envoyés, aucun rôle
dans le corps) ; champs obligatoires ; `409` neutre ; `503` ; réauth ; renvoi réussi ; retrait confirmé avec ses conséquences ; boutons absents quand
`can_remove` / `can_resend_invitation` sont faux et quand `operation-roles.ts` ne donne pas l'opération au rôle actif ; bandeau « seul administrateur » ;
`404` « introuvable » ; `409` avec relecture ; états vide, chargement, erreur, lecture seule (NFR-004) ; cinq langues (clés présentes) ; aucun
mot de passe provisoire n'est jamais affiché.

## Points de sécurité du lot

- **Écart consigné** : ADR-380, OP-N351 (droits élargis du `MERCHANT_ADMIN`, ajout rétrocompatible). WP15 consigne ; cette note donne le texte.
  Risque : un compte `MERCHANT_ADMIN` compromis fait entrer un complice (invitation) ou retire les autres administrateurs (pas le dernier).
  Bornes testées : portée (`404` identique), `x-roles`, réauth récente, clé d'idempotence, dernier administrateur, audit.
- **Écarts tranchés par le porteur le 16/12/2026** : Q5 (oracle d'existence de compte à l'invitation, message neutre), Q4 (relance sans
  limite), Q2 (`grantRole`/`revokeRole` inchangés). Tout autre écart : au porteur avant le code.
- **Aucun faux en production** : l'identité (`IDENTITY_ACCOUNTS`) est celle des routes existantes ; ne crée aucun faux nouveau. Le test existant qui
  refuse un faux en production reste vert.
- **Aucun secret rendu** : pas de mot de passe provisoire, de login, de sujet ni de lien dans une réponse, un journal, un audit ou l'écran.
- **Fuite minimale à nommer** : `can_resend_invitation` à `false` et `403 USER_HAS_OTHER_MANAGERS` disent « cette personne a un autre rôle » à un
  administrateur de son commerçant (déjà le cas de `can_disable` en E). Accepté, consigné dans la note.
- **Fichiers à faire relire par une personne** : `openapi.yaml`, `roles.json`, `contract-baseline.json`, `merchant-admins.controller.ts`,
  `merchant-admins.service.ts`, `users.service.ts`, `merchant-admin-rules.ts`, `operations.ts` (relais).
- Aucune migration, aucun droit de base, aucune clé : rien à faire relire côté `ledger-sql`.

## Ce que le relecteur doit tenter de casser

Un `MERCHANT_ADMIN` d'un autre commerçant ou d'un autre prestataire qui invite, relance ou retire (réponse différente de l'inconnu ? effet ?) ;
un `404` dont le corps diffère selon la cause ; une opération qui accepte un autre rôle ; une invitation qui donne un autre rôle ou une autre
portée par le corps ; un lien envoyé alors que l'attribution a échoué ; un compte factice qui reste après un échec ; une double invitation par
la même clé ; une réauth périmée qui laisse une trace ; un retrait de soi-même ; un retrait simultané de deux administrateurs qui laisse zéro ;
un `x-roles` modifié ailleurs (`grantRole`, `revokeRole`, `createStaffInvitation`, `sendUserInvitation`, `disableUser`) ; une clé de plus dans
`MerchantAdmin` (e-mail, `user_id`) ; un fichier généré modifié à la main ; une bande de contrat absente d'une chaîne ; une règle de droit
recopiée côté écran ; un bouton affiché pour un rôle que `x-roles` refuse ; une clé de texte manquante ; une migration ajoutée.

**Mutations à prouver** (chacune doit rendre au moins un test rouge, à consigner dans la note) :
1. `assertInScope` / portée de `findAdminAssignment` retirée → huit et neuf des tests d'écriture et le balayage d'isolement rouges.
2. Verrou ou décompte du dernier administrateur retiré → `merchant-admins-race.spec.ts` rouge.
3. `@RequireRecentAuth()` retiré d'une des trois routes → test 6 rouge.
4. `deliverInvitation` remis avant `grant` → test 4 rouge.
5. `x-roles` élargi à `ORGANIZER_ADMIN` → `x-roles-cases` et le test de contrat rouges.
6. `email` ajouté au DTO de la liste → test 11 rouge.
7. Le corps de l'invitation lu pour `role` → test 2 rouge.

## Definition of Done

- T071 à T079 faits ; aucune migration ; `x-roles` des opérations génériques inchangés (test).
- Verts : `node tools/contract-stability/check.mjs`, `node --test tools/contract-stability/*.test.mjs tools/contract-stability/x-roles/x-roles.test.mjs`,
  `npm run check -w @cashless/contracts`, `npm run typecheck` de l'API et du back-office (lire le **code de sortie**, jamais à travers `| tail`),
  `npm run lint`, `apps/api/test/unit/contracts` entier, les suites ciblées de l'API (`merchant-admins`, `merchants-14m`, `identity`,
  `x-roles-matrix`, `backoffice-isolation`, en série, sur la base du lot), `npx jest test/ui/merchant-admins test/ui/i18n-* test/server/bff
  --runInBand` du back-office (jest du back-office après tout ajout au contrat), `npm run i18n:status -w @cashless/back-office`.
- Les sept mutations prouvées ; note du lot écrite (consignation pour WP15, relectures, réponses aux questions, correction d'ADR-380 sur `grantRole`
  et `revokeRole`, quatre emplacements de FR-002).
- Note pour WP07 : aucune route nouvelle (`merchant/admins` existe). Note pour WP14 et WP15 : un scénario MCH-08 (inviter, relancer, retirer) est à
  ajouter aux scénarios de `MERCHANT_ADMIN`, et `consignation-au.spec.ts` vérifie la présence d'ADR-380 et d'OP-N351.
- Commit `feat(WP16): …` avec la ligne `Décision du porteur : 16/12/2026 ADR-380`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.

