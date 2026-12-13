---
work_package_id: WP09
title: "Purge et balayages transverses"
dependencies: [WP06, WP07, WP08]
requirement_refs:
- FR-013
- FR-010
- FR-014
- NFR-001
- NFR-003
- SC-003
- SC-005
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
subtasks: [T040, T041, T042, T043]
phase: Phase 5 - Transverse et interface
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
execution_mode: code_change
owned_files: [apps/api/src/profile/purge/**, apps/api/test/integration/profile/purge/**, apps/api/test/integration/profile/no-profile-data-in-logs.spec.ts, apps/api/test/integration/end-to-end/x-roles-cases/profile.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/profile.cases.ts]
authoritative_surface: apps/api/src/profile/purge/
create_intent: [apps/api/src/profile/purge/profile-purge.worker.ts, apps/api/test/integration/profile/purge/profile-purge.spec.ts, apps/api/test/integration/profile/no-profile-data-in-logs.spec.ts, apps/api/test/integration/end-to-end/x-roles-cases/profile.cases.ts, apps/api/test/integration/end-to-end/backoffice-isolation-cases/profile.cases.ts]
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
tags: []
tracker_refs: []
---
# Work Package Prompt: WP09 : Purge et balayages transverses

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E8), §1.3 (`purge_expired_profiles`), §3.5 ; `<M>/spec.md` FR-013, NFR-001, NFR-003 ;
- travailleur : `apps/api/src/notifications/closing-reminders.worker.ts` (registre, rôle `cashless_maint`),
  `apps/api/src/topups/poller/psp-event-purge.worker.ts` (intervalle, alarme), `apps/api/src/processes/maintenance.module.ts`,
  `apps/api/src/processes/worker.ts` ; tests `apps/api/test/integration/maintenance/purge.spec.ts`, `process-guard.spec.ts` ;
- balayages : `apps/api/test/integration/end-to-end/x-roles-cases/registry.ts` (en-tête : règle de choix des appels,
  lecture des 403 ; un fichier `*.cases.ts` déposé suffit) et un fichier de cas récent (`mission-14k.cases.ts`) ;
  `backoffice-isolation-cases/registry.ts` et un cas (`kyc-list.cases.ts`) ; `x-roles-matrix.spec.ts`,
  `backoffice-isolation.spec.ts` ;
- les fixtures de WP06 (`apps/api/test/integration/profile/profile-fixtures.ts`).

## Objective

Le processus `maintenance` purge les profils échus ; les 23 opérations de la mission entrent dans la matrice `x-roles`
et le balayage d'isolement ; un test transverse prouve qu'aucune donnée du profil n'atteint les journaux.

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP06, WP07, WP08 : `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Retouche hors carte admise : `apps/api/src/processes/maintenance.module.ts` (importer `ProfilePurgeModule`). Si un
  test d'architecture du processus `maintenance` liste ses modules, ajoute la ligne et cite-la dans la note.
- Le matrix et le balayage sont longs et partagent la base : lance-les **seuls, en série**, sur ta base, une fois.
- Si le matrix exige une liste d'opérations de la mission (comme `MISSION_11B_OPERATIONS`), suis la consigne du
  `CLAUDE.md` (« Les balayages d'isolement ne cassent pas… ») : ajoute un fichier support, sans toucher aux listes
  des autres missions, et signale-le.

## Subtask T040 : `ProfilePurgeWorker`

- Nom `profile-purge`, intervalle par défaut 3 600 s (variable d'environnement facultative comme
  `psp-event-purge`), `SELECT purge_expired_profiles(500)` répété tant que le résultat vaut 500, sous le pool
  `cashless_maint` ; aucune donnée lue ni journalisée hors du nombre traité.

## Subtask T041 : test de la purge

- `profile-purge.spec.ts` : profil de festivalier échu (dernière activité vieillie au-delà de 395 jours, aucun
  portefeuille ni jeton récent) → anonymisé, photo supprimée ; profil récent intact ; festivalier au profil ancien mais
  portefeuille actif récent → intact ; personnel échu → anonymisé ; `retention_days = 30` sur le profil de législation
  du pays → appliqué ; passage `--once` du processus (modèle `maintenance/purge.spec.ts`).
- Mutation : remplace l'échéance par 0 dans un test (tout est purgé : un test doit rougir).

## Subtask T042 : cas `x-roles` et d'isolement

- `x-roles-cases/profile.cases.ts` : un cas par opération (23), rôles autorisés joués, rôles refusés (403) ; routes
  `/me/*` : `external` ou jeton festivalier selon la règle du registre ; corps valides par `schema-body`.
- `backoffice-isolation-cases/profile.cases.ts` : lectures du support et statistiques entre prestataires A et B
  (404), `PLATFORM_ADMIN` sur le bon et le mauvais chemin.
- `x-roles-matrix.spec.ts` et `backoffice-isolation.spec.ts` verts (et `media-isolation.spec.ts` si le registre
  l'exige).

## Subtask T043 : aucune donnée du profil dans les journaux

- `no-profile-data-in-logs.spec.ts` : capture la sortie du journal de l'application (mécanisme des tests existants :
  chercher un test qui inspecte les journaux, par exemple autour de `request-id` ou du coffre d'IBAN) pendant un
  parcours complet (PUT profil avec une date et une ville marquées, dépôt de photo, lecture du support, refus 422,
  changement de numéro) ; échoue si la date, la ville, le quartier, un fragment base64 de la photo ou le numéro
  apparaissent. Contrôle positif : la même capture contient bien l'`X-Request-Id` du parcours.

## Definition of Done

- Tests du lot verts ; matrix et isolement verts (série) ; `maintenance/process-guard.spec.ts` vert ; typecheck à 0.
- Commit, `mark-status T040 … T043`, `align-lane`, `move-task --to for_review`.

## Reviewer Guidance

- Toutes les opérations ont-elles un cas, avec les rôles refusés joués ? La purge peut-elle toucher un profil actif ?
  Le test des journaux a-t-il un contrôle positif (sinon il passe à vide) ?
