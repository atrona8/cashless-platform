---
work_package_id: WP03
title: 'API : appels des stands (terminal et superviseur)'
dependencies: [WP01, WP02]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- NFR-001
- C-006
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: 3682af0800ea890a2c5c777b889aaf0ecba775ad
created_at: '2026-12-08T14:13:02.417963+00:00'
subtasks: [T013, T014, T015, T016, T017]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/stand-calls/**
create_intent:
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/stand-calls.cases.ts
- apps/api/test/integration/stand-calls/stand-calls.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/stand-calls/**
- apps/api/test/integration/stand-calls/**
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/stand-calls.cases.ts
role: implementer
tags: []
---
# Work Package Prompt: WP03 — API : appels des stands (terminal et superviseur)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US1, FR-001 à FR-006, FR-019, cas limites ; `<M>/research.md` R-05 à R-07 ;
- `apps/api/src/vendors/vendor-sessions.controller.ts` (terminal), `src/device-identity/device.guard.ts`,
  `src/devices/admin/device-admin.service.ts` (`deviceScope`), `test/integration/vendors/vendor-sessions.spec.ts`,
  `test/integration/vendors/vendor-fixtures.ts` (`seedPos`), `test/integration/devices/device-admin-supervisor.spec.ts`.

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 et WP02 (`merge-deps.sh`). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Les 7 opérations des appels, bornées : le terminal à son propre appel, le superviseur aux appels de son événement.

## Subtask T013 — Terminal

- `createStandCall`, `getCurrentStandCall`, `cancelStandCall` : `@DeviceAuth()`, contexte `requestDevice` (jamais un
  identifiant venant du client), appels des fonctions SQL de WP02 ; `taken_by_name` = nom d'affichage de la personne.
- Appel clos depuis moins de 10 min : rendu par `current` (le terminal lit « clos ») ; au-delà, 404.

## Subtask T014 — Lectures du personnel

- `listEventStandCalls` (tri d'interfaces §1, curseur), `getStandCall` : `SUPERVISOR` borné à ses événements `EVENT`,
  `ORGANIZER_ADMIN`/`OPERATOR_ADMIN` à leur périmètre habituel (comme `listDevices`) ; hors périmètre 404.

## Subtask T015 — Prendre et clore

- `takeStandCall`, `closeStandCall` : `SUPERVISOR` seul ; 409 `CONFLICT_STATE` avec `detail` « Pris par <nom> à
  <HH:MM> » ; 403 si événement `CLOSED` ; audit `STAND_CALL_TAKEN`/`STAND_CALL_CLOSED` ; annulation par le terminal :
  `STAND_CALL_CANCELLED` (acteur nul, origine terminal).

## Subtask T016 — Tests d'intégration

- `test/integration/stand-calls/stand-calls.spec.ts` (HTTPS réel + `TestTerminal`, motif vendor-sessions) : tous les
  scénarios de US1 ; borne : superviseur de B, terminal d'un autre prestataire ; idempotence (même clé rejouée) ;
  aucun faux en production (C-006) : vérifier que les faux utilisés sont ceux déjà refusés au démarrage.

## Subtask T017 — Cas d'isolement

- `stand-calls.cases.ts` : un cas par opération du personnel (lecture et écriture hors périmètre). Créer le fichier et ajouter sa ligne dans `registry.ts` (édition d’une ligne hors lot, à signaler).

## Module

- Créer `StandCallsModule` (`./stand-calls/stand-calls.module.ts`) et l’enregistrer dans `apps/api/src/app.module.ts` : **une ligne d’import à sa place
  alphabétique et une entrée dans `imports`**, rien d’autre (fichier partagé par WP03 à WP05 : édition hors lot à
  signaler dans le rapport).

## Definition of Done

- Tests du lot verts (`PGDATABASE=cashless_wp03`, `--runInBand`) ; typecheck API 0 ; eslint 0.
