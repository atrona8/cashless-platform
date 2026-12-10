---
work_package_id: WP12
title: Formulaire des configurations guidé par le catalogue des réglages
dependencies: [WP01]
requirement_refs:
- FR-018
- FR-019
- SC-003
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 4deff71eb36d592af596b796610ae758a1d032fa
created_at: '2026-12-09T14:31:25.667657+00:00'
subtasks: [T052, T053, T054, T055]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/config/
create_intent:
- apps/back-office/src/features/config/settings-catalog.ts
- apps/back-office/test/server/config/settings-catalog.test.ts
- apps/back-office/test/ui/field-inventory/wp12.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/config/**/*.tsx
- apps/back-office/src/features/config/**/*.ts
- apps/back-office/src/features/config/messages.fr.json
- apps/back-office/src/features/config/messages.en.json
- apps/back-office/test/ui/config/**
- apps/back-office/test/server/config/settings-catalog.test.ts
- apps/back-office/test/ui/field-inventory/wp12.json
role: implementer
tags: []
---
# Work Package Prompt: WP12 — Formulaire des configurations guidé par le catalogue des réglages

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US5 ; `<M>/research.md` R-05 ; `<M>/data-model.md` SettingDefinition ; interfaces § 3
- `apps/api/src/configuration/settings-catalog.ts` (source : clés, niveaux, natures, défauts, plafonds), `customer-app-mode.ts`
- `features/config/{rows.ts,settings-table.tsx,config-level.tsx,use-publish.ts,levels.ts}`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Remplacer la saisie libre clé/type/valeur par un formulaire guidé par le catalogue des réglages de l'API.

## Subtasks

### T052 — Copie du catalogue et test

`features/config/settings-catalog.ts` : copie typée (clé, niveaux, nature, valeurs, min/max, défaut, `cappedBy`,
valeurs admises en production — `customer_app_mode` : `NONE` seul —, clés de libellé et d'aide). Test
`test/server/config/settings-catalog.test.ts` : charge le catalogue de l'API (import relatif de
`../../../../api/src/configuration/settings-catalog.ts` par le transformeur du projet `server` ; s'il échoue, lecture
du source et extraction) et compare **chaque champ** de chaque clé de la cascade ; échoue sur un ajout, un retrait, un
niveau ou une valeur différents. Prouver la sensibilité (une valeur modifiée dans la copie fait échouer).

### T053 — Formulaire guidé

Ajout d'un réglage : `Combobox` des clés **admises au niveau affiché** (libellé et aide traduits), clés déjà présentes
exclues ; plus de choix de type ; les lignes existantes d'une clé hors catalogue (données anciennes) restent visibles,
marquées « réglage inconnu », supprimables, non modifiables.

### T054 — Saisie selon la nature

Énumération : `Combobox` ; ensemble : cases à cocher ; entier : champ nombre borné ; montant : saisie dans la devise
(décimales de la devise, envoyé en unités mineures) ; booléen : interrupteur. Afficher le défaut, la valeur héritée
(lecture des versions des niveaux supérieurs déjà faite par l'écran, ou `getResolvedEventConfig` au niveau événement)
et le plafond (`cappedBy`) ; une valeur non admise en production est signalée avant la publication. La publication
existante (`use-publish.ts`, aperçu des différences) est conservée.

### T055 — Tests et inventaire

Tests UI : au niveau organisateur, exactement `spend_order`, `psp_fee_bearer`, `wallet_scope` proposés ; énumérations ;
montant ; publication. `field-inventory/wp12.json`. `features/config` : fr et en seulement (lot noté `"*"`).

## Owned files

- `apps/back-office/src/features/config/**/*.tsx`
- `apps/back-office/src/features/config/**/*.ts`
- `apps/back-office/src/features/config/messages.fr.json`
- `apps/back-office/src/features/config/messages.en.json`
- `apps/back-office/test/ui/config/**`
- `apps/back-office/test/server/config/settings-catalog.test.ts`
- `apps/back-office/test/ui/field-inventory/wp12.json`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- Test de comparaison du catalogue vert et prouvé sensible
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
