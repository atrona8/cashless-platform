---
work_package_id: WP05
title: Organisateurs du prestataire
dependencies: [WP01, WP02]
requirement_refs:
- FR-005
- FR-006
- FR-007
- FR-017
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: 017c3cb3647bbf7db73ce8ae0edc9a2b18874aa9
created_at: '2026-12-06T19:41:51.231101+00:00'
subtasks: [T017, T018, T019]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/organizers/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/organizers/page.tsx
- apps/back-office/src/app/[locale]/(staff)/organizers/[organizerId]/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/organizers/**
- apps/back-office/src/app/[locale]/(staff)/organizers/**
- apps/back-office/test/ui/organizers/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Organisateurs du prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0, §2, §3 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : US3, FR-005, FR-006, FR-007, FR-017 ;
- schémas `Party`, `PartyCreate` ; PNG `OPE-02.png`, `OPE-03.png`, `OPE-04.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Organisateurs du prestataire connecté : liste et création (OPE-02, OPE-03), fiche avec son contrat
prestataire–organisateur (OPE-04, `ContractsPanel kind="organizer"`).

## Subtask T017 — Liste et création

- `organizers/page.tsx` sous `RequireOperation op="listOrganizers"`, `operator_id = useStaff().operatorId` : liste paginée,
  lien vers la fiche ; « Nouvel organisateur » si `can('createOrganizer')` (raison sociale requise, pays et identifiant
  fiscal facultatifs) ; `201` → fiche.
- Plateforme (`operatorId` vide) : page d'accès refusé ou message, aucune requête avec un identifiant vide.

## Subtask T018 — Fiche

- `[organizerId]/page.tsx` sous `RequireOperation op="getOrganizer"` : `PageHeader` `back`, `KeyValueList`,
  `ContractsPanel kind="organizer" operatorId organizerId`.

## Subtask T019 — Tests

- Liste, création (corps, clé stable, refus sous le champ), fiche et panneau, aucun appel avec `operator_id` vide,
  droits, aucun `style`.

## Ce que le relecteur doit casser

- Une requête partie avec un `operator_id` vide ; la création proposée à un rôle sans droit.
