---
work_package_id: WP09
title: Démonstration, carte des écrans, matrices et vérification d’ensemble
dependencies: [WP02, WP03, WP04, WP05, WP06, WP07, WP08]
requirement_refs:
- SC-001
- SC-002
- SC-003
- SC-004
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
subtasks: [T039, T040, T041, T042]
phase: Phase 4 - Clôture
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/demo-data/
create_intent:
- tools/demo-data/seed-14i-demo.ts
- apps/api/test/integration/end-to-end/x-roles-cases/14i-cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- tools/demo-data/seed-14i-demo.ts
- apps/back-office/src/lib/nav/screen-map.json
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/api/test/integration/end-to-end/x-roles-cases/14i-cases.ts
role: implementer
tags: []
---
# Work Package Prompt: WP09 — Démonstration, carte des écrans, vérification

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` SC-001 à SC-004 ; `<M>/quickstart.md` ;
- `tools/demo-data/seed-backoffice-demo.ts` (motif, gardes de base), `exports/keycloak/README.md` (comptes) ;
- `apps/back-office/src/lib/nav/screen-map.json` (entrées SUP-01, SUP-02, PLT-07, PLT-08), `scripts/gen-screen-map-md.mjs`.

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP02 à WP08 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Rendre la mission démontrable et vérifier l'ensemble.

## Subtask T039 — Données de démonstration

- `seed-14i-demo.ts` (après `seed-demo`, `seed-staff`, `seed-backoffice-demo` ; bases de dev/test seulement) :
  un événement mené au `CLOSED` avec l'étape `PLATFORM_FEE` (donc une ligne de redevance), deux appels de stand
  (un ouvert, un pris), le calendrier du Sénégal (samedi, dimanche, 4 avril, Tabaski de l'année suivante).

## Subtask T040 — Carte des écrans

- SUP-01, SUP-02, PLT-07, PLT-08 → « servi », routes, opérations, `manques: []` ; vue prestataire de la redevance en
  entrée hors maquette si nécessaire ; `npm run gen:screen-map -w @cashless/back-office` ; test `screen-map.test.ts`.

## Subtask T041 — Matrices et balayages

- Cas `x-roles` des 19 opérations dans `x-roles-cases/14i-cases.ts`, enregistré dans l’index du dossier (édition d’une ligne hors lot, à signaler) ; l'orchestrateur rejoue les balayages complets ;
  retirer les 19 opérations de `MISSION_14I_OPERATIONS` seulement si leurs cas existent (sinon le dire).

## Subtask T042 — Vérification d'ensemble

- Contrat (`check.mjs`, `x-roles`), typecheck API et back-office, eslint, jest ciblés des lots, jest du back-office,
  pgTAP du lot WP02 ; rapport avec codes de sortie.
