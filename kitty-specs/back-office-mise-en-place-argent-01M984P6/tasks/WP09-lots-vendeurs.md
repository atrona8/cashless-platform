---
work_package_id: WP09
title: Lots de bracelets et vendeurs
dependencies: [WP06]
requirement_refs:
- FR-005
- FR-010
- FR-018
- NFR-001
- NFR-004
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 5b48b401079620b779c63090e3ef9b350ffda26c
created_at: '2026-12-07T13:28:14.071944+00:00'
subtasks: [T040, T041, T042, T043, T044]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/vendors/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/media/batches/page.tsx
- apps/back-office/src/app/[locale]/(staff)/media/batches/[batchId]/page.tsx
- apps/back-office/src/app/[locale]/(staff)/vendors/page.tsx
- apps/back-office/src/features/media-batches/batches-screen.tsx
- apps/back-office/src/features/vendors/vendors-screen.tsx
- apps/back-office/test/ui/media-batches/batches.test.tsx
- apps/back-office/test/ui/vendors/vendors.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/media-batches/**
- apps/back-office/src/features/vendors/**
- apps/back-office/src/app/[locale]/(staff)/media/batches/**
- apps/back-office/src/app/[locale]/(staff)/vendors/**
- apps/back-office/test/ui/media-batches/**
- apps/back-office/test/ui/vendors/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP09 — Lots de bracelets et vendeurs

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US1, US3, FR-005, FR-010, NFR-001 ;
- contrat : `listMediaBatches`, `createMediaBatch`, `setMediaBatchStatus`, `getMediaBatchInventory`, `listVendors`,
  `createVendor`, `setVendorStatus`, `setVendorPin` (`VendorPinChange`, règles du PIN, `vendor_pin_mode`) ;
- code : `apps/back-office/src/features/media/` (statuts, actions), `apps/back-office/src/lib/staff/staff-context.tsx` (commerçant connecté) ;
- PNG : `ORG-13.png`, `MCH-04.png`, `MCH-05.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Lots de bracelets et inventaire (ORG-13, organisateur) ; vendeurs du commerçant, statut et PIN (MCH-04/05). Le PIN
est un secret à saisie unique (NFR-001).

## Subtask T040 — ORG-13 Lots

- Route `media/batches` (`RequireOperation op="listMediaBatches"`) : lots (statut, quantité, dates) ; création
  (`createMediaBatch`, champs du contrat ; `422` sous le champ).

## Subtask T041 — Statut et inventaire

- Route `media/batches/[batchId]` : inventaire (`getMediaBatchInventory`, compteurs par état) ; changement de
  statut (`setMediaBatchStatus`, transitions admises par le contrat seulement, confirmation ; `409` → « état changé,
  rechargez »).

## Subtask T042 — MCH-04 Vendeurs

- Route `vendors` (`RequireOperation op="listVendors"`) : `merchant_id` = partie du commerçant connecté (lire comment
  la 14c/14d l'obtient : `useStaff()` ; à défaut, sélection parmi les commerçants permis) ; liste et création
  (`createVendor`).

## Subtask T043 — MCH-05 Statut et PIN

- `setVendorStatus` (valeurs du contrat, confirmation). `setVendorPin` : champ `type="password"`,
  `autoComplete="new-password"`, `inputMode="numeric"`, longueur du contrat ; envoyé une fois, **vidé après la
  réponse quelle qu'elle soit** ; jamais relu, affiché, gardé ni journalisé ; message de succès sans le PIN.

## Subtask T044 — Textes et tests

- Messages des deux fonctionnalités. Tests : lots (création, transition, `409`) ; inventaire rendu ; vendeurs
  (création, statut) ; PIN : corps exact, champ vidé après succès **et** après `422`, absent de `localStorage`,
  `sessionStorage`, URL, cache et `console.*` ; double clic → un envoi ; rôle sans droit → accès refusé.

## Definition of Done

- `npx jest test/ui/media-batches test/ui/vendors --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Un PIN visible après envoi ou en cas d'erreur ; un PIN dans le cache ou une trace.
- Une transition de lot non admise proposée ; un `409` sans rechargement.
