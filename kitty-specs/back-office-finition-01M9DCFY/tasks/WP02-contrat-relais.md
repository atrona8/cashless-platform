---
work_package_id: WP02
title: Contrat élargi, relais BFF et consignation
dependencies: []
requirement_refs:
- C-001
- FR-001
- FR-004
- FR-007
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 19b1501d0db4cbc3b6fc3d9fe25067e4b9e37dd8
created_at: '2026-12-09T14:21:20.536879+00:00'
subtasks: [T006, T007, T008, T009, T010, T011]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/unit/contracts/mission-14k-strip.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/src/generated/**
- packages/contracts/dart/**
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- apps/back-office/src/generated/operation-roles.ts
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/test/server/bff/**
- apps/api/test/unit/contracts/mission-14k-strip.ts
- apps/api/test/unit/contracts/mission-14*-strip.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/registry.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/registry.ts
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
- docs/POINTS_OUVERTS.md
- docs/DECISIONS_ADR.md
role: implementer
tags: []
---
# Work Package Prompt: WP02 — Contrat élargi, relais BFF et consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md` (source), `<M>/contracts/interfaces-lots.md` § 1, § 2, § 8
- `<M>/plan.md` « Droits des opérations ajoutées »
- mission 14i, pour la forme : `apps/api/test/unit/contracts/mission-14i-strip.ts`, ses lignes dans `contract-baseline.json`, ADR-328 et OP-N290 à N295
- `packages/contracts/openapi.yaml` : `createPlatformAdmin`, `revokeRole`, `KycVerification`, `requestCashDeposit`, `VendorPage`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Écrire au contrat les quatre opérations décidées au plan, les inscrire partout où le dépôt fige le contrat, ouvrir au relais du back-office toutes les opérations dont la mission a besoin, et nommer l'écart (OP, ADR).

## Subtasks

### T006 — Contrat

Quatre opérations et cinq schémas exactement comme `contract-additions.md` (chemins, `x-roles`, paramètres, réponses,
erreurs, `x-process: public`, `IdempotencyKey` sur le retrait, description qui dit « réauthentification récente exigée »
et « refus sur soi-même et sur le dernier administrateur »). `KycVerificationPage` réutilise `KycVerification` **sans
champ ajouté**. Aucun `ProblemCode` nouveau.

### T007 — Stabilité et x-roles

`contract-baseline.json` : les ajouts avec `Décision du porteur : 09/12/2026 ADR-330`. `node tools/contract-stability/x-roles/apply.mjs`.
Lancer les trois étapes du job : `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs`, et
`(cd tools/contract-stability && node --test check.test.mjs check-baseline-decision.test.mjs x-roles/x-roles.test.mjs)`.

### T008 — Types générés

`npm run generate` (types TypeScript et Dart du contrat) puis `npm run gen:roles -w @cashless/back-office` ;
`git diff --exit-code` doit rester propre après une seconde génération. `npm run typecheck` (code de sortie).

### T009 — Relais BFF

`server/bff/operations.ts` : toutes les opérations du § 2 des interfaces (chemins, `pathParams`, `query`,
`idempotent`, `write`, `body` — `importDeviceJournal` : corps JSON ; `importAccountStatement` existe déjà). Mettre à jour
le commentaire du nombre d'opérations. Tests : `test/server/bff/contract-match.test.ts` (et voisins) verts ; ajouter un
cas par opération nouvelle si le test les énumère.

### T010 — Tests figés et balayages

Créer `mission-14k-strip.ts` (modèle `mission-14i-strip.ts`) et l'appliquer aux tests de contrat figés des missions
passées qui en ont besoin (motif des 14f à 14i) ; ajouter les quatre opérations aux listes d'exclusion des balayages
(`backoffice-isolation-cases/registry.ts`, `operator-console-isolation-cases/registry.ts`) **seulement** si les
balayages les rencontrent avant leurs cas (WP03, WP04 écrivent les cas) : la règle du tableau de `CLAUDE.md`. Lancer
`npx jest test/unit/contracts test/integration/end-to-end/backoffice-isolation.spec.ts test/integration/end-to-end/operator-console-isolation.spec.ts --runInBand` (API, base du lot) : les opérations sans implémentation doivent être attendues
comme non servies, pas casser les balayages.

### T011 — Consignation (règle 3)

`docs/DECISIONS_ADR.md` : **ADR-330** (risque : lecture des identifications et des dépôts par l'administrateur du
prestataire et de l'organisateur ; raison : écrans OPE-15, ORG-21, ORG-23 ; mission qui le lève : aucune, écart
accepté ; test de borne : isolement et `x-roles` de WP04 ; retrait plateforme : renforcement). `docs/POINTS_OUVERTS.md` :
**OP-N297** (lectures élargies), **OP-N298** (relecture native es, it, pt avant production), **OP-N299** (fichiers à faire
relire par une personne : § 8 des interfaces). `consignation.spec.ts` : borne portée à 299 avec le commentaire de la
mission. Ne pas toucher `PRD.md` ni `PROMPTS-A-ENVOYER.md` (déjà faits).

## Owned files

- `packages/contracts/openapi.yaml`
- `packages/contracts/src/generated/**`
- `packages/contracts/dart/**`
- `tools/contract-stability/contract-baseline.json`
- `tools/contract-stability/x-roles/roles.json`
- `apps/back-office/src/generated/operation-roles.ts`
- `apps/back-office/src/server/bff/operations.ts`
- `apps/back-office/test/server/bff/**`
- `apps/api/test/unit/contracts/mission-14k-strip.ts`
- `apps/api/test/unit/contracts/mission-14*-strip.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/registry.ts`
- `apps/api/test/integration/end-to-end/operator-console-isolation-cases/registry.ts`
- `apps/api/test/integration/invariants-cloture/consignation.spec.ts`
- `docs/POINTS_OUVERTS.md`
- `docs/DECISIONS_ADR.md`

## Definition of Done

- Trois étapes de `tools/contract-stability` à 0 ; génération sans écart ; typecheck à 0
- Relais : toutes les opérations du § 2, tests du relais verts
- Tests figés et balayages verts ; ADR-330, OP-N297 à N299, borne 299
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
