---
work_package_id: WP17
title: "Recette de bout en bout"
dependencies: ["WP15", "WP16"]
requirement_refs:
- SC-001
- SC-002
- SC-003
- SC-004
- SC-005
- SC-006
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T068, T069, T070]
phase: Phase 4 - Clôture
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/passation-bo14m/
create_intent:
- docs/passation-bo14m/recette-14m.md
execution_mode: planning_artifact
model: sonnet
owned_files:
- 'docs/passation-bo14m/recette-14m.md'
role: implementer
tags: []
---
# Work Package Prompt: WP17 — Recette de bout en bout

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/quickstart.md`, `<M>/spec.md` (critères de réussite)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP17 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP15, WP16.

## Objective

Recette de bout en bout : voir les sous-tâches ; exigences SC-001, SC-002, SC-003, SC-004, SC-005, SC-006.

## Subtasks

### T068 — Parcours

Dérouler `quickstart.md` sur la démonstration (API, back-office, terminal simulé) ; noter chaque critère SC avec sa
preuve (capture ou sortie).

### T069 — Batterie

Lint, typecheck, Jest complet de l'API (`SKIP_LATENCY=1`) et du back-office, pgTAP, sur une base **neuve** ; contrôle du
contrat ; `i18n:status`.

### T070 — Rapport

`docs/passation-bo14m/recette-14m.md` : résultats, écarts ouverts (ADR et OP), fichiers à relire, constats.

## Owned files

- `docs/passation-bo14m/recette-14m.md`

## Definition of Done

- Recette consignée ; batterie verte sur base neuve
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
