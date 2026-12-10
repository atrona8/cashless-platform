---
work_package_id: WP13
title: Vues de la plateforme et de l'organisateur (PLT-01, ORG-15, COM-06, ORG-12)
dependencies: [WP01]
requirement_refs:
- FR-013
- FR-014
- FR-015
- FR-016
- NFR-006
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: 58ebc9b8f863830c2b18b5253af80f0f81233309
created_at: '2026-12-10T04:50:17.414315+00:00'
subtasks: [T054, T055, T056, T057]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/platform-overview/
create_intent:
- apps/back-office/test/ui/field-inventory/wp13-14m.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/platform-overview/**
- apps/back-office/src/features/suspense-balance/**
- apps/back-office/src/features/operator-audit/**
- apps/back-office/src/features/cashier-access/**
- apps/back-office/src/features/platform/cash-position.tsx
- apps/back-office/src/features/anomalies/anomalies-list.tsx
- apps/back-office/src/features/audit/audit-screen.tsx
- apps/back-office/src/features/staff/staff-screen.tsx
- apps/back-office/test/ui/platform-overview/**
- apps/back-office/test/ui/suspense-balance/**
- apps/back-office/test/ui/operator-audit/**
- apps/back-office/test/ui/cashier-access/**
- apps/back-office/test/ui/field-inventory/wp13-14m.json
role: implementer
tags: []
---
# Work Package Prompt: WP13 — Vues de la plateforme et de l'organisateur (PLT-01, ORG-15, COM-06, ORG-12)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- interfaces § 0, § 3, § 7 ; maquettes `html/PLT-01.html`, `html/ORG-15.html`, `html/COM-06.html`, `html/ORG-12.html`
- les fichiers existants touchés : `features/platform/cash-position.tsx` (page de la vue plateforme), `anomalies/anomalies-list.tsx`, `audit/audit-screen.tsx`, `staff/staff-screen.tsx` (bouton du code)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP13 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Vues de la plateforme et de l'organisateur (PLT-01, ORG-15, COM-06, ORG-12) : voir les sous-tâches ; exigences FR-013, FR-014, FR-015, FR-016, NFR-006.

## Subtasks

### T054 — PLT-01, ORG-15

Tuiles de la vue plateforme (approbations en attente par action, anomalies ouvertes, événements en clôture, redevance
par statut et devise ; « tronqué » expliqué) ; tuile du compte d'attente sur l'écran des anomalies (solde, « à zéro »
ou non).

### T055 — COM-06

Dans le journal d'audit, pour la plateforme : choix du prestataire (liste), motif obligatoire (dialogue), lecture après
réauthentification, bandeau « chaque lecture est inscrite dans le journal du prestataire » ; chez le prestataire, les
traces s'affichent « Plateforme ».

### T056 — ORG-12

Dans la fiche du personnel, pour un caissier : « Code d'activation » (réauthentification), affichage unique (copier,
imprimer, « J'ai transmis le code »), expiration ; **jamais** stocké (ni état persistant, ni URL, ni stockage du
navigateur, ni cache de requête : test) ; mention « activation au terminal : bientôt ».

### T057 — Tests, inventaire, langues

Tests UI (dont l'absence du code après fermeture) ; `wp13-14m.json` ; cinq langues.

## Owned files

- `apps/back-office/src/features/platform-overview/**`
- `apps/back-office/src/features/suspense-balance/**`
- `apps/back-office/src/features/operator-audit/**`
- `apps/back-office/src/features/cashier-access/**`
- `apps/back-office/src/features/platform/cash-position.tsx`
- `apps/back-office/src/features/anomalies/anomalies-list.tsx`
- `apps/back-office/src/features/audit/audit-screen.tsx`
- `apps/back-office/src/features/staff/staff-screen.tsx`
- `apps/back-office/test/ui/platform-overview/**`
- `apps/back-office/test/ui/suspense-balance/**`
- `apps/back-office/test/ui/operator-audit/**`
- `apps/back-office/test/ui/cashier-access/**`
- `apps/back-office/test/ui/field-inventory/wp13-14m.json`

## Definition of Done

- Quatre vues servies ; le code n'est retrouvé nulle part après fermeture
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
