---
work_package_id: WP08
title: 'Rapprochement (OPE-16, ORG-22)'
dependencies: [WP01, WP02]
requirement_refs:
- FR-005
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T035, T036, T037, T038]
phase: 'Phase 3 - Écrans'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/reconciliation/'
create_intent:
- apps/back-office/test/ui/field-inventory/wp08.json
execution_mode: code_change
owned_files:
- 'apps/back-office/src/features/reconciliation/**'
- 'apps/back-office/test/ui/reconciliation/**'
- 'apps/back-office/src/app/[locale]/(staff)/reconciliation/**'
- apps/back-office/test/ui/field-inventory/wp08.json
tags: []
---
# Work Package Prompt: WP08 — Rapprochement (OPE-16, ORG-22)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/research.md` R-03 ; maquettes OPE-16 et ORG-22 ; interfaces § 3, § 6
- `features/finance/{statement-import,statement-lines,match-dialog,reconciliation-tab,balances-tab}.tsx` — importer, ne pas modifier

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Donner au prestataire et à l'organisateur une page dédiée au rapprochement, qui réutilise les composants de la finance.

## Subtasks

### T035 — OPE-16

Page `reconciliation` : choix de l'événement (et donc du grand livre) en `Combobox` ; onglets import du relevé, lignes,
rapprochement, état (`getLedgerReconciliation`) en réutilisant les composants de `features/finance`.

### T036 — ORG-22

Même page avec `?event=` pour l'organisateur (événements de son organisateur seulement).

### T037 — Soldes restants

Onglet `getEventRemainingBalances` et son export CSV (composant existant).

### T038 — Tests et inventaire

Tests UI (prestataire, organisateur) ; `field-inventory/wp08.json`.

## Owned files

- `apps/back-office/src/features/reconciliation/**`
- `apps/back-office/test/ui/reconciliation/**`
- `apps/back-office/src/app/[locale]/(staff)/reconciliation/**`
- `apps/back-office/test/ui/field-inventory/wp08.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
