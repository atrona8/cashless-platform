---
work_package_id: WP07
title: Commerçants, points de vente, catalogue
dependencies: [WP06]
requirement_refs:
- FR-001
- FR-002
- FR-018
- NFR-004
- NFR-006
- SC-001
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: a4fe2fbe720f3bb81e091da10df449833e7280e1
created_at: '2026-12-07T13:18:00.139662+00:00'
subtasks: [T030, T031, T032, T033, T034]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/merchants/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/merchants/page.tsx
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/merchants/[participationId]/page.tsx
- apps/back-office/src/features/merchants/merchants-screen.tsx
- apps/back-office/test/ui/merchants/merchants.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/merchants/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/merchants/**
- apps/back-office/test/ui/merchants/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Commerçants, points de vente, catalogue

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US1, FR-001, FR-002, FR-018, SC-001 ;
- contrat : `listMerchants`, `listParticipations`, `createMerchant`, `createParticipation`, `listPointsOfSale`,
  `createPointOfSale`, `getCatalog`, `createCatalogCategory`, `createCatalogItem` (descriptions, corps, réponses,
  `202` de `createParticipation`) ;
- code modèle : `apps/back-office/src/features/organizers/` (liste + dialogue de création), `apps/back-office/src/features/events/event-detail.tsx`
  (fiche, liens d'onglets), `apps/back-office/src/features/psp/change-request-dialog.tsx` (`202`) ;
- PNG : `docs/maquettes-backoffice-v2/png/ORG-06.png`, `ORG-07.png`, `ORG-08.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Écrans de l'organisateur pour mettre en place la vente d'un événement : commerçants et participations (ORG-06/07),
points de vente et catalogue (ORG-08), sur les opérations existantes.

## Subtask T030 — ORG-06 Commerçants de l'événement

- Route `events/[eventId]/merchants` (garde `RequireOperation op="listParticipations"`) : tableau des participations
  (commerçant par `ObjectLabel`, état, points de vente) ; lien vers chaque participation (T032). Pagination du
  contrat. Aucun lien n'est ajouté à la fiche d'événement
  (14e, hors de ce lot) ; l'entrée de navigation est posée par WP13.

## Subtask T031 — ORG-07 Ajouter un commerçant

- Dialogue en deux temps : choisir un commerçant existant (`listMerchants`) **ou** en créer un (`createMerchant`),
  puis créer la participation (`createParticipation`). Champs : ceux des schémas, aucun inventé. `201` → liste
  rechargée ; `202` (participation) → bandeau d'attente (FR-018) ; `409`/`422` sous le champ. Un commerçant créé dont
  la participation échoue reste visible : message clair, reprise possible sans recréer le commerçant.

## Subtask T032 — ORG-08 Points de vente

- Route `events/[eventId]/merchants/[participationId]` : points de vente (`listPointsOfSale`) et création
  (`createPointOfSale`, `409` doublon, `422`). Sélection d'un point de vente → catalogue (T033).

## Subtask T033 — ORG-08 Catalogue

- `getCatalog` du point de vente : catégories et articles (prix par `Money`) ; création d'une catégorie
  (`createCatalogCategory`) et d'un article dans une catégorie (`createCatalogItem`). Aucune modification
  (`update*` hors périmètre). Version du catalogue affichée si le contrat la rend.

## Subtask T034 — Textes et tests

- `features/merchants/messages.{fr,en}.json`. Tests (`test/ui/merchants/**`, relais simulé) : liste rendue avec
  libellés ; création commerçant + participation (corps exacts) ; `202` → bandeau, aucune ligne ajoutée comme
  acquise ; `422` sous le champ ; double clic → un seul envoi ; catalogue : création catégorie puis article ; rôle sans
  `listParticipations` → accès refusé sans écriture ; aucun `style`.

## Definition of Done

- `npx jest test/ui/merchants --selectProjects ui --runInBand` vert ; typecheck, eslint, prettier propres.

## Ce que le relecteur doit casser

- Un champ absent du schéma ; un `202` montré comme un succès ; un montant recalculé ou formaté hors `Money`.
- Un commerçant recréé au nouvel essai ; une page ouverte à un rôle sans droit qui tente une écriture.
