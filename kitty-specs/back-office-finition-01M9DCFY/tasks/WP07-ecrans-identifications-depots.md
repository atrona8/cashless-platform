---
work_package_id: WP07
title: 'Identifications des clients (OPE-15, ORG-21) et dépôts d''espèces (ORG-23)'
dependencies: [WP01, WP02, WP04]
requirement_refs:
- FR-004
- FR-007
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T031, T032, T033, T034]
phase: 'Phase 3 - Écrans'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/identity-checks/'
create_intent:
- apps/back-office/test/ui/field-inventory/wp07.json
execution_mode: code_change
owned_files:
- 'apps/back-office/src/features/identity-checks/**'
- 'apps/back-office/test/ui/identity-checks/**'
- 'apps/back-office/src/features/cash-deposits/**'
- 'apps/back-office/test/ui/cash-deposits/**'
- 'apps/back-office/src/app/[locale]/(staff)/kyc/**'
- 'apps/back-office/src/app/[locale]/(staff)/cash-deposits/**'
- apps/back-office/test/ui/field-inventory/wp07.json
tags: []
---
# Work Package Prompt: WP07 — Identifications des clients (OPE-15, ORG-21) et dépôts d'espèces (ORG-23)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US1 scénario 3 ; `<M>/contracts/contract-additions.md` (droits) ; interfaces § 3, § 6, § 7 ; maquette ORG-23
- `features/kyc/kyc-panel.tsx`, `use-kyc-write.ts` (révocation existante) — importer, ne pas modifier

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02, WP04 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Lister les identifications des clients de sa portée et les dépôts d'espèces, avec les écritures à deux existantes.

## Subtasks

### T031 — Identifications

`features/identity-checks/`, page `kyc` : prestataire (toutes), organisateur (`?event=` obligatoire, choisi en `Combobox`
parmi ses événements) ; colonnes : pièce (type, pays, **4 derniers caractères**), expiration, statut, date, agent ;
filtre `status` ; pagination.

### T032 — Révocation

Action « Révoquer » (motif ≥ 10 caractères) via la révocation existante → 202, bandeau § 7 ; 409 déjà révoquée.

### T033 — Dépôts

`features/cash-deposits/`, page `cash-deposits` : choix du grand livre (événement par `Combobox`), liste
(`listCashDeposits`) avec statut traduit, et « Demander un dépôt » (montant dans la devise, référence bancaire) → 202.

### T034 — Tests et inventaire

Tests UI (dont : aucune colonne de pièce complète) ; `field-inventory/wp07.json`.

## Owned files

- `apps/back-office/src/features/identity-checks/**`
- `apps/back-office/test/ui/identity-checks/**`
- `apps/back-office/src/features/cash-deposits/**`
- `apps/back-office/test/ui/cash-deposits/**`
- `apps/back-office/src/app/[locale]/(staff)/kyc/**`
- `apps/back-office/src/app/[locale]/(staff)/cash-deposits/**`
- `apps/back-office/test/ui/field-inventory/wp07.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
