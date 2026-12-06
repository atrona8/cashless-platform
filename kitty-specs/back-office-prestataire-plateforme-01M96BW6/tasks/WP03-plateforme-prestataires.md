---
work_package_id: WP03
title: 'Plateforme : trésorerie et prestataires'
dependencies: [WP01, WP02]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-012
- SC-001
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: 4a56f95ff7b1dca3636cbe1f034dc5a8f937d82a
created_at: '2026-12-06T19:41:07.979560+00:00'
subtasks: [T009, T010, T011, T012]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/operators/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/platform/page.tsx
- apps/back-office/src/app/[locale]/(staff)/operators/page.tsx
- apps/back-office/src/app/[locale]/(staff)/operators/[operatorId]/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/platform/**
- apps/back-office/src/features/operators/**
- apps/back-office/src/app/[locale]/(staff)/platform/**
- apps/back-office/src/app/[locale]/(staff)/operators/**
- apps/back-office/test/ui/platform/**
- apps/back-office/test/ui/operators/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Plateforme : trésorerie et prestataires

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0, §2, §3 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : US1, US6, FR-001, FR-002, FR-003, FR-012, FR-017 ;
- schémas `Operator`, `OperatorCreate`, `PlatformCashPosition`, `Party` ; PNG `PLT-01.png`, `PLT-02.png`, `PLT-03.png` ;
- modèles d'écran de la 14c : `apps/back-office/src/features/events/*` (liste + détail), `apps/back-office/src/features/psp/psp-home.tsx`.

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Pages de la plateforme : vue d'ensemble réduite à la trésorerie (PLT-01), prestataires (PLT-02) et fiche d'un prestataire
(PLT-03) avec ses organisateurs (lecture) et son contrat plateforme–prestataire (`ContractsPanel kind="platform"`).

## Subtask T009 — Trésorerie

- `platform/page.tsx` sous `RequireOperation op="getPlatformCashPosition"` : `PageHeader`, `KeyFigures` (total en `Money
  figures`), tableau par événement tel que rendu par l'API. Aucun autre chiffre.

## Subtask T010 — Prestataires

- `operators/page.tsx` sous `RequireOperation op="listOperators"` : `DataTable` paginé (raison sociale, pays, création),
  lien vers la fiche ; bouton « Nouveau prestataire » si `can('createOperator')` : formulaire (raison sociale, pays ISO à
  deux lettres en liste fermée ou champ contrôlé `^[A-Z]{2}$`, identifiant fiscal facultatif), `201` → liste invalidée
  et navigation vers la fiche.

## Subtask T011 — Fiche

- `operators/[operatorId]/page.tsx` sous `RequireOperation op="getOperator"` (PLATFORM_ADMIN et OPERATOR_ADMIN du
  prestataire) : `PageHeader` avec `back`, `KeyValueList`, `ContractsPanel kind="platform"`, carte « Organisateurs » en
  lecture (`listOrganizers`, liens vers rien pour la plateforme : texte seulement).

## Subtask T012 — Tests

- `test/ui/platform/*.test.tsx`, `test/ui/operators/*.test.tsx` : rendu, création (corps, clé stable, refus sous le
  champ), fiche avec panneau de contrats, droits (OPERATOR_ADMIN : pas de liste ni de création), aucun `style`.

## Definition of Done

- Jest du lot + `i18n-keys` vert ; typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Un chiffre de trésorerie calculé localement ; la création visible pour un administrateur du prestataire ; un pays
  libre non contrôlé.
