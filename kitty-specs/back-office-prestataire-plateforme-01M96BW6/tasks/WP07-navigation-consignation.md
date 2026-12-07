---
work_package_id: WP07
title: Navigation, captures, consignation
dependencies: [WP03, WP04, WP05, WP06]
requirement_refs:
- FR-014
- FR-016
- NFR-005
- NFR-006
- C-002
- C-003
- C-007
- SC-004
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
subtasks: [T023, T024, T025]
phase: Phase 4 - Intégration
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent:
- docs/maquettes-backoffice-v2/captures-14d/index.md
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/lib/nav/screen-map.json
- apps/back-office/src/lib/nav/nav-model.ts
- apps/back-office/test/ui/nav/**
- docs/maquettes-backoffice-v2/carte-ecrans.md
- apps/back-office/e2e/demo/captures.spec.ts
- apps/back-office/e2e/demo/support.ts
- docs/maquettes-backoffice-v2/captures-14d/**
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Navigation, captures, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §4 et §5 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : FR-014, SC-004, NFR-005, NFR-006 ;
- `apps/back-office/src/lib/nav/{screen-map.json,screen-map.ts,nav-model.ts}`, `apps/back-office/test/ui/nav/*`, `apps/back-office/scripts/gen-screen-map-md.mjs` ;
- `apps/back-office/e2e/demo/{captures.spec.ts,support.ts}` ; `docs/DECISIONS_ADR.md` (dernier ADR-318) et `docs/POINTS_OUVERTS.md`
  (dernier OP-N255) ; `apps/api/test/integration/invariants-cloture/consignation.spec.ts` (borne des OP).

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Rendre les nouveaux écrans joignables (carte des écrans reclassée, barre dégrisée), produire le parcours de captures
pour la plateforme et le prestataire, et consigner.

## Subtask T023 — Carte et barre

- `screen-map.json` selon interfaces §4 (routes, opérations, classement, manques). Icônes manquantes dans la table de
  `nav-model.ts`. `npm run gen:screen-map -w @cashless/back-office`. Tests `test/ui/nav/**` : invariants de la 14c
  (62 identifiants, routes existantes, opérations du contrat, non-régression de l'ancienne barre) verts ; test ajouté :
  pour PLATFORM_ADMIN, PLT-02 et PLT-05 sont des liens actifs ; pour OPERATOR_ADMIN, OPE-02 et OPE-08.

## Subtask T024 — Captures

- `support.ts` : `Staff` étendu de `plateforme.demo` (mot de passe `BO_E2E_PASSWORD_PLATEFORME_DEMO`). `captures.spec.ts` :
  compte PLT ajouté ; sortie par défaut dans `captures-14d/` pour ces nouveaux écrans (ou `BO_CAPTURES_DIR`) ; lecture
  seule. `captures-14d/index.md` avec la phrase d'état « captures non encore produites » (l'orchestrateur les lance).

## Subtask T025 — Consignation

- ADR suivant (ADR-319) : écrans du prestataire et de la plateforme, relais +22 (borné), entier strict, `rules` en
  lecture, créations directes, demandes à deux. Points ouverts suivants pour chaque reste réel (relecture humaine du
  relais et des clés, captures à relire, écrans hors contrat restants). Si des OP sont ajoutés : borne de
  `consignation.spec.ts` relevée avec un commentaire « mission 14d » ; vérifie avec
  `npx jest test/integration/invariants-cloture/consignation.spec.ts --runInBand -t "12b-1|9b"` dans `apps/api`.

## Ce que le relecteur doit casser

- Une entrée active vers une route absente ; un test de la 14c affaibli ; un OP non couvert par la borne du test.
