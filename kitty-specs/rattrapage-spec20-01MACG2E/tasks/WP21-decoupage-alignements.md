---
work_package_id: WP21
title: Découpage des alignements validés par le porteur (A)
dependencies:
- WP01
requirement_refs:
- FR-003
- SC-001
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T104
- T105
- T106
phase: Phase 5 - Alignement
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: kitty-specs/rattrapage-spec20-01MACG2E/
create_intent:
- kitty-specs/rattrapage-spec20-01MACG2E/alignment-plan.md
execution_mode: planning_artifact
model: sonnet
owned_files:
- kitty-specs/rattrapage-spec20-01MACG2E/alignment-plan.md
role: implementer
---
# Work Package Prompt: WP21 : Découpage des alignements validés par le porteur (A)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP01.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP21 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Après la décision du porteur sur chaque ligne de `<M>/alignment-inventory.md` (WP01), transformer les lignes validées en
lots de code (3 à 7 sous-tâches chacun), sans en coder aucune. **Ne démarre pas** tant que la colonne « Décision du
porteur » de l'inventaire n'est pas remplie : sinon, s'arrêter et le signaler à l'orchestrateur.

## Subtasks

### T104 — Regrouper
- Grouper les lignes validées par domaine et par fichiers touchés, sans chevauchement avec les fichiers des lots de RS
  encore ouverts (voir `owned_files` des WP03 à WP20).

### T105 — Écrire `<M>/alignment-plan.md`
- Pour chaque lot proposé : lignes `AL-xxx` couvertes, fichiers, test qui échoue d'abord, risque, sécurité (aucune
  ligne marquée `affaiblit` sans la décision explicite du porteur citée).

### T106 — Remise
- Commit `docs(WP21): découpage des alignements validés` ; l'orchestrateur relance `/spec-kitty.tasks` pour créer les
  lots de code (FR-003, SC-001).

## Definition of Done
- Chaque ligne validée appartient à exactement un lot proposé ; aucune ligne non validée n'y figure.
