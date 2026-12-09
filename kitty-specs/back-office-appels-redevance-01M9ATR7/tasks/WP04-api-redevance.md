---
work_package_id: WP04
title: 'API : redevance (lignes, transitions, délai)'
dependencies: [WP01, WP02]
requirement_refs:
- FR-008
- FR-009
- FR-010
- FR-011
- FR-012
- FR-013
- FR-014
- NFR-003
- C-005
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: b7525c05c1e0cb4caa7c72ef40df9f2ee79b118a
created_at: '2026-12-08T14:13:53.336490+00:00'
subtasks: [T018, T019, T020, T021, T022]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/royalty/**
create_intent:
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/royalty.cases.ts
- apps/api/test/integration/royalty/royalty.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/royalty/**
- apps/api/test/integration/royalty/**
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/royalty.cases.ts
role: implementer
tags: []
---
# Work Package Prompt: WP04 — API : redevance (lignes, transitions, délai)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US2, US3, FR-008 à FR-014, NFR-002, NFR-003 ; `<M>/research.md` R-01 à R-04, R-07, R-10 ;
- `apps/api/src/operator-settings/email-settings.controller.ts` et `.service.ts` (écriture récente, audit),
  `src/identity/recent-auth.guard.ts`, `src/organization/platform/platform-ledger.service.ts` et `platform-access.ts`
  (lecture plateforme), `src/closing/` (étape `PLATFORM_FEE`) et un test qui clôture un événement (chercher
  `set_event_status` ou `CLOSED` dans `test/integration`).

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 et WP02 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Les 9 opérations de la redevance, sans aucune écriture au grand livre.

## Subtask T018 — Lectures

- `listRoyaltyLines`, `getRoyaltyLine` : plateforme (rôle `cashless_platform`, filtre `operator_id` facultatif),
  prestataire (rôle applicatif, ses lignes, `operator_id` ignoré) ; `contest_expired` calculé à la lecture.

## Subtask T019 — Transitions

- `validate`, `block`, `unblock` (plateforme), `confirm-payment`, `contest` (prestataire) : `@RequireRecentAuth()`,
  `@Idempotent({ scope: 'bo:' })`, fonction `royalty_line_transition` ; 409/422 d'interfaces §1 ; audit `ROYALTY_*`.

## Subtask T020 — Délai

- `getRoyaltyContestDelay` (défaut 15, `provisional: true`, `confirm_by: 'porteur du projet'` sans ligne),
  `setRoyaltyContestDelay` (plateforme seule, 1-90, réauthentification, audit `ROYALTY_CONTEST_DELAY_SET`).

## Subtask T021 — Tests d'intégration

- Événement de test mené jusqu'au `CLOSED` avec étape `PLATFORM_FEE` : ligne née au bon montant ; chaque transition
  et chaque refus ; échéance (horloge de la base : poser `contested_at` dans le passé par le propriétaire de test) ;
  NFR-002 : nombre de `posting` identique avant/après chaque action ; NFR-003 : `auth_time` ancien → 401 sans effet ;
  isolement A/B ; plateforme voit tout.

## Subtask T022 — Cas d'isolement

- `royalty.cases.ts` : lectures et écritures hors périmètre. Créer le fichier et ajouter sa ligne dans `registry.ts` (édition d’une ligne hors lot, à signaler).

## Module

- Créer `RoyaltyModule` (`./royalty/royalty.module.ts`) et l’enregistrer dans `apps/api/src/app.module.ts` : **une ligne d’import à sa place
  alphabétique et une entrée dans `imports`**, rien d’autre (fichier partagé par WP03 à WP05 : édition hors lot à
  signaler dans le rapport).

## Definition of Done

- Tests du lot verts (`PGDATABASE=cashless_wp04`) ; typecheck 0 ; eslint 0.
