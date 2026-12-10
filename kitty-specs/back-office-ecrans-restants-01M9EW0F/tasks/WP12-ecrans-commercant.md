---
work_package_id: WP12
<<<<<<< HEAD
title: "Écrans du commerçant (MCH-06, MCH-07, MCH-08)"
dependencies: ["WP01"]
=======
title: Écrans du commerçant (MCH-06, MCH-07, MCH-08)
dependencies: [WP01]
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
requirement_refs:
- FR-009
- FR-010
- FR-011
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
<<<<<<< HEAD
=======
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: b4036c7d77862177ecd6628dfc198bc48735c181
created_at: '2026-12-10T04:40:38.747381+00:00'
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
subtasks: [T051, T052, T053]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/merchant-catalog/
create_intent:
- apps/back-office/test/ui/field-inventory/wp12-14m.json
execution_mode: code_change
model: sonnet
owned_files:
<<<<<<< HEAD
- 'apps/back-office/src/features/merchant-catalog/**'
- 'apps/back-office/src/features/merchant-payouts/**'
- 'apps/back-office/src/features/merchant-admins/**'
- 'apps/back-office/src/app/[locale]/(staff)/merchant/catalog/**'
- 'apps/back-office/src/app/[locale]/(staff)/merchant/payouts/**'
- 'apps/back-office/src/app/[locale]/(staff)/merchant/admins/**'
- 'apps/back-office/test/ui/merchant-catalog/**'
- 'apps/back-office/test/ui/merchant-payouts/**'
- 'apps/back-office/test/ui/merchant-admins/**'
- 'apps/back-office/test/ui/field-inventory/wp12-14m.json'
=======
- apps/back-office/src/features/merchant-catalog/**
- apps/back-office/src/features/merchant-payouts/**
- apps/back-office/src/features/merchant-admins/**
- apps/back-office/src/app/[locale]/(staff)/merchant/catalog/**
- apps/back-office/src/app/[locale]/(staff)/merchant/payouts/**
- apps/back-office/src/app/[locale]/(staff)/merchant/admins/**
- apps/back-office/test/ui/merchant-catalog/**
- apps/back-office/test/ui/merchant-payouts/**
- apps/back-office/test/ui/merchant-admins/**
- apps/back-office/test/ui/field-inventory/wp12-14m.json
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
role: implementer
tags: []
---
# Work Package Prompt: WP12 — Écrans du commerçant (MCH-06, MCH-07, MCH-08)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- interfaces § 0, § 3, § 7 ; carte des écrans MCH-06 à MCH-08
- modèles : `features/merchant-space/` (espace commerçant de la 14h), catalogue de l'organisateur (rechercher `getCatalog` dans `features/`)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP12 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Écrans du commerçant (MCH-06, MCH-07, MCH-08) : voir les sous-tâches ; exigences FR-009, FR-010, FR-011.

## Subtasks

### T051 — MCH-06

Catalogue des points de vente du commerçant ; écritures (catégories, articles) seulement si `merchant_manages`, sinon
lecture seule avec la mention « catalogue géré par l'organisateur ».

### T052 — MCH-07, MCH-08

Versements (montant, statut, date, événement ; filtre de statut par liste ; jamais d'IBAN) ; administrateurs (nom,
date ; aucune action).

### T053 — Tests, inventaire, langues

Délégation vraie et fausse ; listes vides expliquées ; `wp12-14m.json` ; cinq langues.

## Owned files

- `apps/back-office/src/features/merchant-catalog/**`
- `apps/back-office/src/features/merchant-payouts/**`
- `apps/back-office/src/features/merchant-admins/**`
- `apps/back-office/src/app/[locale]/(staff)/merchant/catalog/**`
- `apps/back-office/src/app/[locale]/(staff)/merchant/payouts/**`
- `apps/back-office/src/app/[locale]/(staff)/merchant/admins/**`
- `apps/back-office/test/ui/merchant-catalog/**`
- `apps/back-office/test/ui/merchant-payouts/**`
- `apps/back-office/test/ui/merchant-admins/**`
- `apps/back-office/test/ui/field-inventory/wp12-14m.json`

## Definition of Done

- Profil commerçant complet ; aucune écriture hors délégation
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
