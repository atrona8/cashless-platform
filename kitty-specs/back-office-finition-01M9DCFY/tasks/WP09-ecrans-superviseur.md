---
work_package_id: WP09
title: 'Superviseur : portefeuille d''un festivalier (SUP-10), actions du terminal (SUP-04)'
dependencies: [WP01, WP02]
requirement_refs:
- FR-008
- FR-009
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
subtasks: [T039, T040, T041, T042]
phase: 'Phase 3 - Écrans'
agent: claude
model: sonnet
agent_profile: implementer-ivan
role: implementer
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
authoritative_surface: 'apps/back-office/src/features/customer-wallet/'
create_intent:
- apps/back-office/test/ui/field-inventory/wp09.json
execution_mode: code_change
owned_files:
- 'apps/back-office/src/features/customer-wallet/**'
- 'apps/back-office/test/ui/customer-wallet/**'
- 'apps/back-office/src/app/[locale]/(staff)/customers/**'
- apps/back-office/test/ui/field-inventory/wp09.json
- 'apps/back-office/src/features/devices/*.tsx'
- 'apps/back-office/src/features/devices/*.ts'
- apps/back-office/src/features/devices/messages.fr.json
- apps/back-office/src/features/devices/messages.en.json
- 'apps/back-office/test/ui/devices/**'
tags: []
---
# Work Package Prompt: WP09 — Superviseur : portefeuille d'un festivalier (SUP-10), actions du terminal (SUP-04)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US1 scénarios 2, 4 ; maquette SUP-10 ; interfaces § 3, § 6, § 7
- `features/search/*`, `features/media/*` — importer, ne pas modifier ; `features/devices/*` (détail du terminal)
- `packages/contracts/openapi.yaml` : `waiveSeqGap`, `importDeviceJournal` (`DeviceJournalImport`)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP01, WP02 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Donner au superviseur la page du portefeuille d'un festivalier et les deux actions manquantes du détail d'un terminal.

## Subtasks

### T039 — SUP-10

`features/customer-wallet/`, page `customers` : recherche par téléphone (E.164, message 429 avec délai), portefeuille,
bracelets, et actions perdu / bloqué / récupéré selon le rôle, en réutilisant `features/search` et `features/media`.

### T040 — Levée d'un numéro manquant

Au détail d'un terminal (`features/devices/`) : action « Lever le numéro » pour un trou de séquence (numéro choisi
dans la liste des trous lue au détail), motif ≥ 10 → 202 (`WAIVE_SEQ_GAP`) ; 409 `SEQ_GAP_NOT_FOUND`,
`BATCH_IN_PROGRESS` affichés.

### T041 — Import du journal

Action « Importer le journal » (terminal `REVOKED` seulement) : fichier choisi par la personne, lu en texte, analysé
comme JSON, envoyé **tel quel** dans `batches` avec un motif → 202 (`DEVICE_JOURNAL_IMPORT`) ; erreurs 400 (signature,
chaîne) et 409 affichées. Taille max : celle du relais (16 Kio JSON) — au-delà, message clair.

### T042 — Tests et inventaire

Tests UI ; `field-inventory/wp09.json`. `features/devices` : fr et en seulement (lot noté `"*"`).

## Owned files

- `apps/back-office/src/features/customer-wallet/**`
- `apps/back-office/test/ui/customer-wallet/**`
- `apps/back-office/src/app/[locale]/(staff)/customers/**`
- `apps/back-office/test/ui/field-inventory/wp09.json`
- `apps/back-office/src/features/devices/*.tsx`
- `apps/back-office/src/features/devices/*.ts`
- `apps/back-office/src/features/devices/messages.fr.json`
- `apps/back-office/src/features/devices/messages.en.json`
- `apps/back-office/test/ui/devices/**`

## Definition of Done

- Écrans servis par les opérations du contrat, refus de l'API affichés tels quels (messages par code)
- Dossiers nouveaux traduits dans les cinq langues (glossaire) ; aucune saisie libre d'une valeur connue
- Tests UI (relais simulé) verts ; fragment d'inventaire écrit
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
