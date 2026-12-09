---
work_package_id: WP05
title: 'API : jours fermés'
dependencies: [WP01, WP02]
requirement_refs:
- FR-016
- FR-017
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: 8d1dfd45dc9fc8c7cbea0f0e5b78776a3c567c96
created_at: '2026-12-08T14:14:39.133805+00:00'
subtasks: [T023, T024, T025, T026]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/platform/closed-days/**
create_intent:
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/closed-days.cases.ts
- apps/api/test/integration/closed-days/closed-days.spec.ts
- apps/api/src/platform/closed-days/iso3166.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/platform/closed-days/**
- apps/api/test/integration/closed-days/**
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/closed-days.cases.ts
role: implementer
tags: []
---
# Work Package Prompt: WP05 — API : jours fermés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US4, FR-016, FR-017 ; `<M>/research.md` R-09 ;
- `apps/api/src/organization/platform/` (un contrôleur plateforme récent et son accès), `src/configuration/jurisdiction.service.ts`
  (`conflict()`, validation de pays), `src/operator-settings/email-settings.controller.ts` (écriture récente).

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 et WP02 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Les 3 opérations du calendrier des jours fermés, plateforme seule.

## Subtask T023 — `listClosedDays`

- `country_code` requis (liste ISO 3166-1 embarquée `iso3166.ts`, 249 codes ; hors liste → 422) ; `year` facultatif ;
  `missing_dated_for_year` = aucune ligne `DATED` dans l'année.

## Subtask T024 — `addClosedDay`, `removeClosedDay`

- Validation selon `kind` (un seul champ) ; doublon → 409 « Ce jour est déjà fermé. » ; `@RequireRecentAuth()`,
  `@Idempotent({ scope: 'bo:' })` ; audit `CLOSED_DAY_ADDED`/`CLOSED_DAY_REMOVED` (chaîne de la plateforme).

## Subtask T025 — Tests

- Trois natures, doublons, pays invalide, autres rôles refusés, réauthentification.

## Subtask T026 — Cas d'isolement

- `closed-days.cases.ts`. Créer le fichier et ajouter sa ligne dans `registry.ts` (édition d’une ligne hors lot, à signaler).

## Module

- Créer `ClosedDaysModule` (`./platform/closed-days/closed-days.module.ts`) et l’enregistrer dans `apps/api/src/app.module.ts` : **une ligne d’import à sa place
  alphabétique et une entrée dans `imports`**, rien d’autre (fichier partagé par WP03 à WP05 : édition hors lot à
  signaler dans le rapport).

## Definition of Done

- Tests verts (`PGDATABASE=cashless_wp05`) ; typecheck 0 ; eslint 0.
