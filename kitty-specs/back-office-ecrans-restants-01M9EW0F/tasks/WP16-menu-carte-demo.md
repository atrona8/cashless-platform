---
work_package_id: WP16
title: "Menu, carte des écrans, accessibilité et démonstration"
dependencies: ["WP10", "WP11", "WP12", "WP13", "WP14"]
requirement_refs:
- FR-022
- NFR-001
- NFR-003
- NFR-005
- C-004
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T062, T063, T064]
phase: Phase 4 - Clôture
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/nav/
create_intent:
- apps/api/test/unit/tools/seed-14m-guard.spec.ts
- apps/back-office/e2e/a11y/ecrans-14m.spec.ts
- apps/back-office/e2e/demo/nfr-005-14m.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/back-office/src/lib/nav/**'
- 'apps/back-office/test/ui/nav/**'
- 'apps/back-office/test/ui/i18n-complete.test.ts'
- 'apps/back-office/e2e/a11y/ecrans-14m.spec.ts'
- 'apps/back-office/e2e/demo/nfr-005-14m.spec.ts'
- 'tools/demo-data/seed-14m*.ts'
- 'apps/api/test/unit/tools/seed-14m-guard.spec.ts'
- 'docs/maquettes-backoffice-v2/carte-ecrans.md'
role: implementer
tags: []
---
# Work Package Prompt: WP16 — Menu, carte des écrans, accessibilité et démonstration

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- interfaces § 7 ; modèles de la 14k : `e2e/a11y/ecrans-14k.spec.ts`, `e2e/demo/nfr-002-14k.spec.ts` ; semis gardé de la 14i (`tools/demo-data/seed-14i-guard.ts`)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP16 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP10, WP11, WP12, WP13, WP14.

## Objective

Menu, carte des écrans, accessibilité et démonstration : voir les sous-tâches ; exigences FR-022, NFR-001, NFR-003, NFR-005, C-004.

## Subtasks

### T062 — Menu et carte

Entrées de menu selon le rôle pour les écrans du § 7 ; `screen-map.json` : tous servis, sauf OPE-12 (« attend la
mission H ») et ORG-12 (« activation : mission E ») ; `MISSION_SCREENS` de `i18n-complete.test.ts` ; carte Markdown à
jour.

### T063 — Accessibilité et mesures

axe sur les écrans nouveaux (dialogues **ouverts** compris : leçon de la 14k), 0 violation critique ou sérieuse ;
NFR-005 (20 ouvertures, p95 < 1 s) sur la démonstration compilée.

### T064 — Semis de démonstration

Demandes d'annulation, portefeuille bloqué, événement en retard de clôture, compte SMS factice, versements de
commerçant ; garde contre la production (refus `NODE_ENV=production`, base hors dev/test) avec test.

## Owned files

- `apps/back-office/src/lib/nav/**`
- `apps/back-office/test/ui/nav/**`
- `apps/back-office/test/ui/i18n-complete.test.ts`
- `apps/back-office/e2e/a11y/ecrans-14m.spec.ts`
- `apps/back-office/e2e/demo/nfr-005-14m.spec.ts`
- `tools/demo-data/seed-14m*.ts`
- `apps/api/test/unit/tools/seed-14m-guard.spec.ts`
- `docs/maquettes-backoffice-v2/carte-ecrans.md`

## Definition of Done

- Tous les écrans atteignables ; axe et NFR-005 mesurés ; semis gardé
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
