---
work_package_id: WP06
title: 'Écrans du prestataire : administrateurs et personnalisation (OPE-13), règles de frais (OPE-17)'
dependencies: [WP01, WP02]
requirement_refs:
- FR-003
- FR-006
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T026, T027, T028, T029, T030]
phase: 'Phase 3 - Écrans'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/operator-admins/'
create_intent:
- apps/back-office/test/ui/field-inventory/wp06.json
execution_mode: code_change
owned_files:
- 'apps/back-office/src/features/operator-admins/**'
- 'apps/back-office/test/ui/operator-admins/**'
- 'apps/back-office/src/features/fee-rules/**'
- 'apps/back-office/test/ui/fee-rules/**'
- 'apps/back-office/src/app/[locale]/(staff)/operator/admins/**'
- 'apps/back-office/src/app/[locale]/(staff)/fee-rules/**'
- apps/back-office/test/ui/field-inventory/wp06.json
tags: []
---
# Work Package Prompt: WP06 — Écrans du prestataire : administrateurs et personnalisation (OPE-13), règles de frais (OPE-17)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US1 ; interfaces § 3, § 6, § 7 ; maquette OPE-17 (OPE-13 n'en a pas : suivre `features/staff/`)
- `features/staff/*` (lecture `listUsers`, `role_assignments`, dialogue d'attribution) — importer, ne pas modifier
- `packages/contracts/openapi.yaml` : `FeeRuleCreate`, `replaceFeeRule` (champs qui ne changent pas)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Donner à l'administrateur du prestataire la vue de ses administrateurs et postes de personnalisation, et ses règles de frais.

## Subtasks

### T026 — OPE-13 liste

`features/operator-admins/` : personnes de `listUsers` ayant `OPERATOR_ADMIN` ou `PERSONALIZER` actifs (filtre par
rôle en `Combobox`), colonnes rôle, portée, depuis.

### T027 — OPE-13 attribuer, retirer

Attribuer `OPERATOR_ADMIN` ou `PERSONALIZER` (portée `OPERATOR`) à une personne choisie dans une liste (`grantRole`),
retirer (`revokeRole`) ; 403 (soi-même) et 409 affichés.

### T028 — OPE-17 liste

`features/fee-rules/` : `listFeeRules` filtré par portée (`Combobox` : prestataire, organisateur, événement + objet
choisi par nom), colonnes payeur, bénéficiaire, assiette, déclencheur, période.

### T029 — OPE-17 créer, remplacer

Formulaire `FeeRuleCreate` : toutes les énumérations en `Combobox` ; remplacement (`replaceFeeRule`) pré-rempli, champs
immuables (portée, payeur, bénéficiaire, assiette) verrouillés ; 201, ou 202 pendant LIVE (bandeau § 7) ; jamais de
modification en place.

### T030 — Tests et inventaire

Tests UI ; `field-inventory/wp06.json`.

## Owned files

- `apps/back-office/src/features/operator-admins/**`
- `apps/back-office/test/ui/operator-admins/**`
- `apps/back-office/src/features/fee-rules/**`
- `apps/back-office/test/ui/fee-rules/**`
- `apps/back-office/src/app/[locale]/(staff)/operator/admins/**`
- `apps/back-office/src/app/[locale]/(staff)/fee-rules/**`
- `apps/back-office/test/ui/field-inventory/wp06.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
