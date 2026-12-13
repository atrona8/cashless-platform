---
work_package_id: WP08
title: "Lecture du support et statistiques"
dependencies: [WP03, WP04, WP05, WP06]
requirement_refs:
- FR-007
- FR-008
- FR-009
- FR-010
- FR-011
- FR-012
- NFR-001
- NFR-003
- NFR-005
- C-004
- SC-003
- SC-004
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
subtasks: [T035, T036, T037, T038, T039]
phase: Phase 4 - Serveur
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
owned_files: [apps/api/src/profile/support/**, apps/api/src/profile/stats/**, apps/api/test/integration/profile/support/**, apps/api/test/integration/profile/stats/**]
authoritative_surface: apps/api/src/profile/support/
create_intent: [apps/api/src/profile/support/profile-support.module.ts, apps/api/src/profile/support/profile-support.controller.ts, apps/api/src/profile/support/operator-profile-support.controller.ts, apps/api/src/profile/support/profile-support.service.ts, apps/api/src/profile/stats/audience-stats.module.ts, apps/api/src/profile/stats/audience-stats.controller.ts, apps/api/src/profile/stats/audience-stats.service.ts, apps/api/test/integration/profile/support/profile-support.spec.ts, apps/api/test/integration/profile/stats/audience-stats.spec.ts]
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP08 : Lecture du support et statistiques

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E3, E7), §1.3 (`event_audience_stats`), §3.4 ; `<M>/spec.md` récits 4 et 5, FR-007 à
  FR-012 ; ADR-355 si WP01 l'a écrit ;
- accès : `apps/api/src/organization/tenant/tenant-access.ts` (`actor`, `read`, `assertOrganizerScope`),
  `apps/api/src/identity/identity-tenant-context.ts` (prestataire du chemin pour `PLATFORM_ADMIN`, 404 sinon),
  `apps/api/src/cash-sessions/desk-debt.controller.ts` et le contrôleur de `getOperatorDeskDebt` (ADR-350, même
  forme sous `/operators/:operator_id`) ;
- audit : `apps/api/src/audit/audit.service.ts` (union `AuditAction`, `record`, `auditContext`) et une lecture déjà
  auditée (chercher `RECEIPT_VIEWED` si la mission C est dans la lane, sinon `_READ'` ou `EXPORTED` dans
  `apps/api/src`) ;
- photo : `apps/api/src/profile/vault/` (WP05) ; fixtures : `apps/api/test/integration/profile/profile-fixtures.ts`
  (WP06, à importer sans la modifier).

## Objective

`OPERATOR_ADMIN` lit le profil et la photo d'un festivalier ou d'un membre du personnel de son prestataire ;
`PLATFORM_ADMIN` fait de même en désignant le prestataire dans le chemin ; chaque lecture laisse une ligne d'audit
sans valeur du profil ; l'organisateur et le prestataire lisent la grille anonymisée d'un événement.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP03, WP04, WP05, WP06 : `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouches hors carte admises : `apps/api/src/app.module.ts` (deux modules), `apps/api/src/audit/audit.service.ts`
  (`'PROFILE_VIEWED'`, `'PROFILE_PHOTO_VIEWED'` dans l'union).
- **Droit nouveau sur données sensibles** (C-004) : aucun rôle de plus que le contrat ; aucune politique de base
  élargie ; une personne de la plateforme n'est **jamais** lue par ces routes (`app_user.operator_id =
  actor.operatorId`, jamais NULL).
- Inconnu, d'un autre prestataire, profil vide : distingue seulement « compte inconnu ou hors prestataire » (404) de
  « compte connu sans profil » (200 avec valeurs NULL) ; la photo absente rend 404.

## Subtask T035 : lecture `OPERATOR_ADMIN`

- `@Controller()` avec `customers/:customer_id/profile(+/photo)` et `users/:user_id/profile(+/photo)` ;
  `access.actor(req, ['OPERATOR_ADMIN'])`, `access.read(actor, …)` ; `requireUuid` sur les paramètres.
- Lecture par `SELECT` direct sous RLS (`customer_profile` joint à `customer_identity` ; `staff_profile` joint à
  `app_user` pour `phone`, `phone_verified`) ; photo par `profile_photo` puis `open` du coffre.
- La lecture **ne** pose **pas** `last_activity_at` (seul l'utilisateur la pose).

## Subtask T036 : lecture `PLATFORM_ADMIN`

- `@Controller('operators/:operator_id')`, mêmes quatre lectures, `actor(req, ['PLATFORM_ADMIN'])` ; le service est
  partagé avec T035 (le prestataire vient d'`actor.operatorId`). Un `OPERATOR_ADMIN` qui vise son propre prestataire
  dans le chemin est refusé par `x-roles` (403) : vérifie que c'est bien le comportement, sinon signale-le.

## Subtask T037 : audit

- Ligne écrite **dans la même transaction** que la lecture : `action` `PROFILE_VIEWED` ou `PROFILE_PHOTO_VIEWED`,
  `object_type` `'CUSTOMER'` ou `'APP_USER'`, `object_id`, `operator_id` = prestataire lu, rôle exercé, `request_id`,
  `before`/`after` **NULL**. Pas de ligne si 404. La lecture par l'utilisateur lui-même (WP06) n'en écrit pas.

## Subtask T038 : statistiques

- `GET events/:event_id/audience-stats` : `actor(req, ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN'])`, organisateur de
  l'événement lu sous RLS puis `assertOrganizerScope` ; `event_audience_stats` ; aucune ligne → 404 ; réponse
  `AudienceStats` (`age_reference_date`, `min_cell_size: 5`, 18 cellules, **aucun total**).

## Subtask T039 : tests de borne

- `profile-support.spec.ts` : `OPERATOR_ADMIN` de A lit un festivalier et un membre du personnel de A (200, une ligne
  d'audit chacun, sans valeur du profil : lire `before`/`after`) ; de B → 404 sans ligne d'audit ; personne de la
  plateforme → 404 ; `PLATFORM_ADMIN` avec `/operators/A/…` → 200 audité avec `operator_id = A` ; sans chemin
  (`/customers/…`) → 403 ; `ORGANIZER_ADMIN`, `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`, `PERSONALIZER`, jeton
  festivalier → 403 ou 401 ; photo lue = octets déposés (WP06).
- `audience-stats.spec.ts` : jeu du récit 5 (12 femmes 18-24, 3 hommes 25-34) → 12 visible, 3 masqué ; organisateur
  d'un autre organisateur → 403 ; autre prestataire → 404 ; aucune clé `total` dans le corps.
- Mutations : retire l'écriture d'audit ; remplace `actor.operatorId` par une valeur du corps ; retire le masquage
  côté réponse (la base masque déjà : le test doit lire la réponse HTTP).

## Definition of Done

- Tests du lot verts ; `test/unit/architecture.spec.ts` vert ; typecheck à 0. Commit, `mark-status T035 … T039`,
  `align-lane`, `move-task --to for_review`. **À faire relire par une personne** : `profile-support.service.ts`.

## Reviewer Guidance

- Une lecture croisée entre prestataires, une personne de la plateforme lue, une lecture sans audit, une valeur dans
  l'audit, une case masquée déductible ? Un rôle de plus que le contrat ?
