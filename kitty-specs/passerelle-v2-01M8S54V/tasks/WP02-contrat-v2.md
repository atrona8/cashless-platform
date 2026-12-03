---
work_package_id: WP02
title: Contrat marqué V2
dependencies: []
requirement_refs:
- FR-004
- FR-007
- C-003
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-passerelle-v2-01M8S54V
base_commit: 4afccf0fb5d4c2d2a5bcd2a07fc04dbf0078362c
created_at: '2026-12-02T07:16:00.557857+00:00'
subtasks: [T006, T007, T008, T009, T010]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent: [apps/api/test/unit/contracts/contract-gateway-v2.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [packages/contracts/openapi.yaml, packages/contracts/generated/**, packages/contracts/dart/**, tools/contract-stability/contract-baseline.json, apps/api/test/unit/contracts/contract-gateway-v2.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 : Contrat marqué V2

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §3 (fait foi) et §2.1 ;
- `<M>/contracts/api-changes.md` ; `<M>/plan.md` décisions D3 et D5 ; `<M>/spec.md` FR-004, FR-007, C-003 ;
- `packages/contracts/openapi.yaml` : `requestDebitAuthorityChange` (l. ~6994), `getCurrentEdgeHandover` (~7070),
  `ackEdgeHandover` (~7105), `releaseEdgeHandover` (~7154), `getEdgeReplicationFeed` (~7214), `submitEdgeSyncBatch`
  (~7282) ; une opération qui porte déjà `x-release: V2` (l. ~4969) comme modèle ; `ProblemCode` (puces de statut et
  enum) ; `cash_topup_offline` (l. ~587, 4129, 4216, 4304, 4392, 14211-14270) ;
- `tools/contract-stability/check.mjs` et un exemple d'entrée de `contract-baseline.json` (ajout avec décision,
  description réécrite, ADR-215) ;
- `packages/contracts/package.json` (scripts de génération TypeScript et Dart).

## Objective

Marquer V2 dans le contrat les opérations de la passerelle sans en retirer aucune ; documenter le refus
`422 GATEWAY_V2_ONLY` de la bascule vers une passerelle ; marquer obsolète `cash_topup_offline` (toujours faux, champ
gardé et toujours obligatoire, D5) ; inscrire chaque changement dans la baseline de stabilité avec sa décision ;
régénérer les types.

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- **Rien de plus que `interfaces.md` §3.** Aucun chemin, aucune opération, aucun champ, aucune valeur d'enum retirés
  ou renommés. Seuls ajouts : `x-release`, textes de description, une réponse `422`, une valeur de `ProblemCode`,
  `deprecated: true`.
- `requestDebitAuthorityChange` sert aussi la reprise forcée vers le central (V1) : **pas** de `x-release: V2` sur
  l'opération ; sa description dit que la cible `EDGE` est réservée à la V2 et refusée par `422 GATEWAY_V2_ONLY`.
- `getDebitAuthority` : inchangé.
- Le contrat est stable (consigne du porteur du 05/11/2026) : ces ajouts sont autorisés par ADR-307 et D3 ; tout
  autre changement que tu jugerais utile est à signaler, pas à faire.

## Subtask T006 — `x-release: V2` et descriptions

- Sur les cinq opérations de la passerelle (`interfaces.md` §3) : `x-release: V2` à la même place que dans les
  opérations qui le portent déjà ; une phrase ajoutée en tête de description : « Réservée à la V2 (SPEC 2.0, ADR-304) :
  le processus `edge` ne démarre pas en V1. »
- Sur `requestDebitAuthorityChange` : phrase ajoutée sur la cible `EDGE` (voir arbitrages).

## Subtask T007 — `GATEWAY_V2_ONLY`

- `ProblemCode` : valeur `GATEWAY_V2_ONLY` ajoutée à l'enum et à la liste des puces de statut (`422`), avec une
  phrase « passerelle locale reportée en V2 (ADR-304) ; SQLSTATE CL070 ».
- `requestDebitAuthorityChange` : réponse `422` (si elle existe déjà pour d'autres codes, ajoute le code à sa
  description ; sinon ajoute la réponse partagée de `components/responses` qui convient, comme les autres opérations).

## Subtask T008 — `cash_topup_offline` obsolète

- Dans chaque schéma de la politique hors ligne qui déclare `cash_topup_offline` : `deprecated: true` et description
  `Toujours faux. Recharge en espèces hors ligne retirée (SPEC 2.0, ADR-307).` ; `required` inchangé ; les phrases
  existantes « `cash_topup_offline: true` est refusé » restent.

## Subtask T009 — Baseline et types générés

- `contract-baseline.json` : inscris chaque ajout et chaque description réécrite selon le format existant, avec la
  décision `ADR-307, ADR-308 (mission A, décisions D3 et D5 du porteur du 01/12/2026)`. ADR-308 sera écrit par WP06 :
  c'est attendu.
- Régénère les types TypeScript (`packages/contracts/generated/`) et Dart (`packages/contracts/dart/`) par les
  scripts du paquet ; ne les édite jamais à la main.
- `node tools/contract-stability/check.mjs` et `node --test tools/contract-stability/*.test.mjs` verts.

## Subtask T010 — Test du contrat de la mission

- `apps/api/test/unit/contracts/contract-gateway-v2.spec.ts` (modèle : un `contract-additions-*.spec.ts` existant) :
  1. les cinq opérations portent `x-release: V2` ; `requestDebitAuthorityChange` et `getDebitAuthority` non ;
  2. `GATEWAY_V2_ONLY` est dans `ProblemCode` et dans les réponses `422` de `requestDebitAuthorityChange` ;
  3. `cash_topup_offline` est `deprecated` et toujours `required` partout où il l'était ;
  4. **diff contre `main`** (lecture de `git show main:packages/contracts/openapi.yaml`, ou une copie figée dans le
     test si `git` n'est pas disponible au test) : aucune opération, aucun chemin, aucun champ, aucune valeur d'enum
     retirés.
- Mutation : retire `x-release` d'une opération → cas 1 rouge ; retire un champ → cas 4 rouge.

## Validation

- `npx jest test/unit/contracts/contract-gateway-v2.spec.ts` (depuis `apps/api`, pas de base nécessaire) ;
  les autres `test/unit/contracts/*.spec.ts` restent verts.
- `npm run typecheck` à la racine (types générés compatibles avec l'API et la passerelle).

## Definition of Done

- Contrat, baseline, types régénérés, test commités ; `check.mjs` vert ; aucun retrait.
- Compte rendu : liste exacte des lignes du contrat changées ; fichiers à faire relire : `contract-baseline.json`.

## Reviewer Guidance

- `git diff main -- packages/contracts/openapi.yaml` : seulement des ajouts de §3. Un champ retiré ou un `required`
  changé est bloquant.
- Types générés : régénère-les toi-même et compare.
- `check.mjs` vert avec la baseline ; chaque entrée cite la décision.
