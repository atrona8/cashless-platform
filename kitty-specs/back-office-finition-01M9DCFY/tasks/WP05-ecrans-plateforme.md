---
work_package_id: WP05
title: 'Écrans de la plateforme : administrateurs (PLT-10), dette du guichet (PLT-11)'
dependencies: [WP01, WP02, WP03]
requirement_refs:
- FR-001
- FR-002
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T022, T023, T024, T025]
phase: 'Phase 3 - Écrans'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/superadmins/'
create_intent:
- apps/back-office/test/ui/field-inventory/wp05.json
execution_mode: code_change
owned_files:
- 'apps/back-office/src/features/superadmins/**'
- 'apps/back-office/test/ui/superadmins/**'
- 'apps/back-office/src/features/desk-debt/**'
- 'apps/back-office/test/ui/desk-debt/**'
- 'apps/back-office/src/app/[locale]/(staff)/platform/admins/**'
- 'apps/back-office/src/app/[locale]/(staff)/platform/desk-debt/**'
- apps/back-office/test/ui/field-inventory/wp05.json
tags: []
---
# Work Package Prompt: WP05 — Écrans de la plateforme : administrateurs (PLT-10), dette du guichet (PLT-11)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US1 scénarios 1, 5 ; `<M>/contracts/contract-additions.md` ; interfaces § 3, § 6, § 7
- maquette PLT-11 dans `docs/maquettes-backoffice-v2/` (PLT-10 n'en a pas : suivre les écrans plateforme voisins, `features/operators/`)
- `features/staff/grant-role-dialog.tsx`, `components/write-dialog.tsx`, `components/reauth-prompt.tsx`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02, WP03 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Donner à l'administrateur de la plateforme la liste de ses pairs (création, retrait gardé) et la dette des guichets.

## Subtasks

### T022 — PLT-10 liste et création

Écran `features/superadmins/` : tableau (nom, adresse, depuis, attribué par — nom résolu) ; bouton « Ajouter un
administrateur » : dialogue de création (`createPlatformAdmin`, champs du contrat) ; page `platform/admins`.

### T023 — PLT-10 retrait

Action « Retirer » par ligne, absente sur sa propre ligne ; `WriteDialog` destructif ; la réauthentification suit le
parcours existant ; 403 « dernier administrateur » affiché par son message ; rafraîchit la liste.

### T024 — PLT-11 dette du guichet

`features/desk-debt/` : choix de l'événement par `Combobox` (lecture des événements de la plateforme), dette
(`getDeskDebt`), demande d'abandon (`requestDeskDebtWriteoff`, motif) → 202 et bandeau des interfaces § 7 ; refus
« avant 15 jours après la clôture » et 409 affichés par leur message.

### T025 — Tests et inventaire

Tests UI des deux écrans (relais simulé, modèle des tests d'écrans existants) ; `field-inventory/wp05.json`.

## Owned files

- `apps/back-office/src/features/superadmins/**`
- `apps/back-office/test/ui/superadmins/**`
- `apps/back-office/src/features/desk-debt/**`
- `apps/back-office/test/ui/desk-debt/**`
- `apps/back-office/src/app/[locale]/(staff)/platform/admins/**`
- `apps/back-office/src/app/[locale]/(staff)/platform/desk-debt/**`
- `apps/back-office/test/ui/field-inventory/wp05.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
