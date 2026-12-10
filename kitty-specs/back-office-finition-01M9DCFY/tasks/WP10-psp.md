---
work_package_id: WP10
title: 'Configurations de paiement : distinction, remplacement, choix par événement'
dependencies: [WP01, WP02]
requirement_refs:
- FR-010
- FR-011
- C-003
- SC-006
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T043, T044, T045, T046]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/psp-selection/
create_intent:
- apps/back-office/test/ui/field-inventory/wp10.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/psp-selection/**
- apps/back-office/test/ui/psp-selection/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/psp/**
- apps/back-office/test/ui/field-inventory/wp10.json
- apps/back-office/src/features/psp/*.tsx
- apps/back-office/src/features/psp/*.ts
- apps/back-office/src/features/psp/messages.fr.json
- apps/back-office/src/features/psp/messages.en.json
- apps/back-office/test/ui/psp/**
role: implementer
tags: []
---
# Work Package Prompt: WP10 — Configurations de paiement : distinction, remplacement, choix par événement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US2 ; `<M>/data-model.md` PspSelection ; interfaces § 3, § 6, § 7
- `features/psp/*` (liste, détail, création, demande de changement)
- `packages/contracts/openapi.yaml` : `getEventPspSelections`, `setEventPspSelection`, `PspConfiguration`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Rendre deux configurations d'un même moyen distinguables, expliquer le remplacement, et permettre le choix par événement.

## Subtasks

### T043 — Distinction

Liste (`psp-list.tsx`) : colonnes titulaire (nom résolu, `ObjectLabel`), auteur, créée le, fin de validité,
identifiant court ; détail : titulaire par son nom (plus un UUID brut), nom de la référence du secret (dernier segment de
`psp/<uuid>/<nom>`) **seulement s'il est rendu** (prestataire). Aucun secret.

### T044 — Remplacement

Sur le détail : encart « Changer cette configuration » qui explique le parcours (nouvelle configuration, activation à
deux, suspension de l'ancienne à deux) et ouvre la création pré-remplie (méthode, fournisseur, titulaire) ; aucune
modification en place.

### T045 — Choix par événement

`features/psp-selection/`, page `events/[eventId]/psp` (`ORGANIZER_ADMIN`) : par moyen, configuration choisie ou « par
défaut » ; `Combobox` limité aux configurations `ACTIVE` du même organisateur et du même moyen ; 200, ou 202 pendant
LIVE ; 422 (titulaire ≠ détenteur des fonds) affiché.

### T046 — Tests et inventaire

Tests UI ; `field-inventory/wp10.json`. `features/psp` : fr et en seulement (lot noté `"*"`).

## Owned files

- `apps/back-office/src/features/psp-selection/**`
- `apps/back-office/test/ui/psp-selection/**`
- `apps/back-office/src/app/[locale]/(staff)/events/[eventId]/psp/**`
- `apps/back-office/test/ui/field-inventory/wp10.json`
- `apps/back-office/src/features/psp/*.tsx`
- `apps/back-office/src/features/psp/*.ts`
- `apps/back-office/src/features/psp/messages.fr.json`
- `apps/back-office/src/features/psp/messages.en.json`
- `apps/back-office/test/ui/psp/**`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
