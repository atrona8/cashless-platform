---
work_package_id: WP11
title: Demandes et réglages du prestataire
dependencies: [WP06]
requirement_refs:
- FR-011
- FR-012
- FR-013
- FR-018
- NFR-004
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: fdf5d9bf0e9345a5097d572cb6906509e29b7691
created_at: '2026-12-07T13:41:01.047799+00:00'
subtasks: [T051, T052, T053, T054, T055]
phase: Phase 4 - Écrans
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/app-mode/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/app-mode/page.tsx
- apps/back-office/src/features/app-mode/app-mode-screen.tsx
- apps/back-office/test/ui/app-mode/app-mode.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/approvals/**
- apps/back-office/src/features/event-settings/**
- apps/back-office/src/features/app-mode/**
- apps/back-office/src/app/[locale]/(staff)/approvals/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/settings/**
- apps/back-office/src/app/[locale]/(staff)/app-mode/**
- apps/back-office/test/ui/approvals/**
- apps/back-office/test/ui/event-settings/**
- apps/back-office/test/ui/app-mode/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP11 — Demandes et réglages du prestataire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US4, FR-011 à FR-013 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/plan.md` « Contradictions » n° 3 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R3 ;
- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §3 bis (clés par rôle d'`updateEvent`) ;
- contrat : `listApprovalRequests` (filtres), `getApprovalRequest`, `approveApprovalRequest`, `rejectApprovalRequest`,
  `updateEvent`, `getResolvedEventConfig`, `listOperatorConfigVersions`, `createOperatorConfigVersion`
  (« contenu complet du niveau ») ;
- code : `apps/back-office/src/features/approvals/`, `apps/back-office/src/features/event-settings/` (`diff.ts`, `fields.ts`,
  `event-settings.tsx`), `apps/back-office/src/features/config/` (versions du niveau `OPERATOR`, `use-publish.ts`) ;
- PNG : `COM-04.png`, `COM-05.png`, `OPE-07.png`, `OPE-06.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP11 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Onglets et filtres des demandes (COM-04), talon à deux signatures (COM-05), réglages des événements par le
prestataire (OPE-07), choix du mode de l'app festivalier (OPE-06).

## Subtask T051 — COM-04 Onglets et filtres

- `approvals-screen.tsx` : onglets « À valider » (demandes que la personne peut décider : `can-decide.ts`), « Mes
  demandes » (`requested_by` = personne connectée, filtre du contrat si présent, sinon filtre local sur la page),
  « Décidées » ; filtres action et événement, colonne Montant si le schéma la rend. Aucune opération nouvelle.

## Subtask T052 — COM-05 Talon

- `approval-detail.tsx` : talon à deux signatures (demandeur, décideur, dates, état) d'après `getApprovalRequest` ;
  blocs « conditions au moment de la demande » et « ce qui se passera » seulement si le schéma porte ces données.

## Subtask T053 — OPE-07 Réglages du prestataire

- Page `events/[eventId]/settings` ouverte à `OPERATOR_ADMIN` **et** `ORGANIZER_ADMIN` (garde « organisateur ou
  prestataire » remplaçant `OrganizerOnly` sur cette page seulement) ; éditables = clés du rôle connecté
  (`OPERATOR_KEYS` pour le prestataire) ; les autres en lecture ; envoi = clés changées d'un seul rôle ; `status`
  jamais ; `202` (événement `LIVE`) → bandeau ; mêmes issues que la 14e. Les champs de la maquette absents
  d'`EventUpdate` ne sont pas ajoutés (les citer dans la note). Les tests existants de la 14e restent verts.

## Subtask T054 — OPE-06 Mode de l'app

- Route `app-mode` (`RequireOperation op="listOperatorConfigVersions"`) : quatre cartes radio (`NONE`,
  `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET`, textes de la maquette) ; valeur courante = dernière version du niveau
  `OPERATOR` (défaut `NONE`) ; envoi `createOperatorConfigVersion` avec **toutes les clés existantes du niveau**
  reprises + `customer_app_mode` (réutiliser la logique de `features/config/use-publish.ts`) ; `422`
  `APP_MODE_NOT_ALLOWED_IN_PRODUCTION` sous le choix ; `409` → recharger. Bandeau `info` : « sans effet avant la
  mission H ». Lien vers l'écran PSP existant pour les moyens de paiement.

## Subtask T055 — Textes et tests

- Messages. Tests : onglets (contenu par onglet), talon ; OPE-07 : prestataire → seules ses clés éditables et
  envoyées, organisateur inchangé (tests 14e verts), `status` jamais envoyée, corps d'un seul rôle ; OPE-06 : corps
  complet du niveau (une clé existante non perdue), `422` sous le choix, bandeau ; rôle sans droit → accès refusé.

## Definition of Done

- `npx jest test/ui/approvals test/ui/event-settings test/ui/app-mode --selectProjects ui --runInBand` vert ;
  typecheck, eslint, prettier.

## Ce que le relecteur doit casser

- Un corps mêlant clés de deux rôles ; `status` envoyée ; une clé de l'organisateur éditable par le prestataire.
- Une version du niveau `OPERATOR` publiée sans les clés existantes (perte de réglages) ; le mode présenté comme actif.
