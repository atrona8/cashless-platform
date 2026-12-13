---
work_package_id: WP06
title: "Profil par soi-même : festivalier et personnel"
dependencies: [WP03, WP04, WP05]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-006
- NFR-002
- NFR-005
- SC-001
- SC-002
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
subtasks: [T025, T026, T027, T028, T029, T030]
phase: Phase 4 - Serveur
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
owned_files: [apps/api/src/profile/self/**, apps/api/src/errors/sqlstate-map.ts, apps/api/test/unit/errors/sqlstate-map.spec.ts, apps/api/test/integration/profile/self/**, apps/api/test/integration/profile/profile-fixtures.ts]
authoritative_surface: apps/api/src/profile/self/
create_intent: [apps/api/src/profile/self/profile-self.module.ts, apps/api/src/profile/self/customer-profile.controller.ts, apps/api/src/profile/self/staff-user-profile.controller.ts, apps/api/src/profile/self/profile-self.service.ts, apps/api/src/profile/self/profile.dto.ts, apps/api/test/integration/profile/profile-fixtures.ts, apps/api/test/integration/profile/self/customer-profile.spec.ts, apps/api/test/integration/profile/self/staff-profile.spec.ts]
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP06 : Profil par soi-même : festivalier et personnel

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E3, E4, E5), §1.2, §1.3 (fonctions `staff_*`), §3.1, §3.2 ; `<M>/spec.md` récits 1 et 2 ;
  `<M>/contracts/contract-delta.md` ; le contrat fusionné (`openapi.yaml`, opérations `*MyProfile*`, `*MyStaff*`) ;
- festivalier : `apps/api/src/customer-app/me.controller.ts` (`@CustomerAuth()`, `requestCustomer`, `@Idempotent`,
  `IdempotentTransaction`) et `me.service.ts` (lecture sous `TenantTx.run(customer.operatorId, …)`) ;
- personnel : `apps/api/src/staff-profile/staff-profile.controller.ts` et `.service.ts` (garde globale du personnel,
  `requestPrincipal`, personne de la plateforme sans ligne lisible) ; `apps/api/src/db/tenant-tx.ts` (`run`,
  `withoutTenant`) ;
- une route PUT idempotente récente et une route à corps borné (chercher `maxBodyBytes` ou `PAYLOAD_TOO_LARGE` dans
  `apps/api/src`) ; `apps/api/src/errors/sqlstate-map.ts` et son test ;
- le coffre de WP05 (`apps/api/src/profile/vault/`).

## Objective

Le festivalier (`/me/profile*`) et le personnel (`/staff/me/profile*`, personne de la plateforme comprise) lisent et
modifient leur profil, déposent, lisent et suppriment leur photo, et voient `complete`. Rien ne bloque un compte au
profil incomplet.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP03, WP04, WP05 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouche hors carte admise : `apps/api/src/app.module.ts` (importer `ProfileSelfModule`).
- `profile-fixtures.ts` (créer un festivalier, une personne d'un prestataire, une personne de la plateforme, un PNG
  1×1, un JPEG minimal) est **à toi** ; WP07, WP08 et WP09 l'importeront sans le modifier : garde-le simple et stable.
- Identité : **toujours** celle du jeton (`requestCustomer(req).customerId`, `requestPrincipal(req).userId` et
  `.operatorId`) ; aucun identifiant de compte dans un corps ou un chemin.
- Personnel : **uniquement** les fonctions `staff_*` par `TenantTx.withoutTenant` (E4, E5). N'utilise pas
  `PlatformTx` (`test/unit/architecture.spec.ts`).
- Photo : la lecture rend `{ media_type, data_base64 }` (E3) ; la limite de 3 Mio du corps est propre aux deux routes
  de dépôt, le reste de l'API garde sa limite.

## Subtask T025 : `/me/profile`

- GET : profil ou valeurs NULL, `has_photo`, `complete`, `updated_at` ; pose `last_activity_at` (au plus une fois par
  jour, E8) dans la même transaction.
- PUT : `birth_date`, `sex` obligatoires, `city`, `district` facultatifs (chaîne vide → 422) ; `INSERT … ON CONFLICT
  DO UPDATE` ; `anonymized_at` remis à NULL ; date future → `PROFILE_BIRTH_DATE_INVALID` (par CL083) ; validation de
  forme avant la base (`422 VALIDATION_FAILED`). Idempotent (`Idempotency-Key`).

## Subtask T026 : `/me/profile/photo`

- PUT : `checkProfilePhoto`, comparaison du `media_type` annoncé aux octets (différent → `PROFILE_PHOTO_INVALID`),
  `seal` avec le propriétaire `{ type: 'CUSTOMER', id, operatorId }`, `INSERT … ON CONFLICT DO UPDATE` sur
  `profile_photo`. Rejet : rien ne change (transaction).
- GET : `open` puis JSON ; aucune photo → 404. DELETE : `204` même sans photo.
- Jamais d'octet de photo dans un journal ni une erreur (attrape `ProfilePhotoRejectedError` et rends le code fixe).

## Subtask T027 : `/staff/me/profile`

- GET et PUT par `staff_profile_get` / `staff_profile_put` avec `(userId, operatorId)` du jeton ; `complete` =
  date + sexe + `phone_verified`. Une personne désactivée : 404 (aucune ligne). Le jeton d'un festivalier est refusé
  par la garde globale (vérifie-le par test) ; le jeton du personnel est refusé sur `/me/*`.

## Subtask T028 : `/staff/me/profile/photo`

- Comme T026 par `staff_photo_put/get/delete`, propriétaire `{ type: 'APP_USER', id, operatorId }`
  (`operatorId` NULL pour la plateforme : AAD `platform`).

## Subtask T029 : `sqlstate-map.ts`

- CL083 → `PROFILE_BIRTH_DATE_INVALID` 422, CL084 → `PHONE_UNAVAILABLE` 409, CL085 → `VALIDATION_FAILED` 422 ; le
  test du fichier à jour.

## Subtask T030 : tests d'intégration

- `customer-profile.spec.ts`, `staff-profile.spec.ts` (base `cashless_kwp06`) : scénarios d'acceptation des récits 1
  et 2 (`spec.md`), plus : jeton croisé refusé ; profil d'un autre compte jamais atteint (deux comptes, deux jeux) ;
  personne de la plateforme lit et écrit le sien ; photo trop lourde (`413`), GIF (`422`), `media_type` menteur
  (`422`), photo précédente intacte après un rejet ; suppression puis lecture 404 ; rejeu idempotent du PUT ; un
  compte sans profil utilise `/me/wallets` normalement (SC-002).
- Mutations : retire la vérification du `media_type` annoncé ; retire la pose de `last_activity_at` (un test doit
  rougir) ; rétablis.

## Definition of Done

- Tests du lot verts ; `test/unit/errors/sqlstate-map.spec.ts` et `test/integration/transverse/errors.spec.ts` verts ;
  `test/unit/architecture.spec.ts` vert ; typecheck à 0.
- Commit, `mark-status T025 … T030`, `align-lane`, `move-task --to for_review`.

## Reviewer Guidance

- Un identifiant venu d'ailleurs que du jeton ? Une photo d'un compte servie à un autre ? La personne de la
  plateforme passe-t-elle par une politique élargie au lieu des fonctions ? Un message d'erreur cite-t-il une valeur ?
