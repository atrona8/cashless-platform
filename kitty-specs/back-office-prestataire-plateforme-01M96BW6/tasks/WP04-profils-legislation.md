---
work_package_id: WP04
title: Profils de législation
dependencies: [WP01]
requirement_refs:
- FR-008
- FR-009
- FR-018
- C-005
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: 73e6f46931ffa263a15709511630b39b4c2e76b3
created_at: '2026-12-06T19:31:11.691308+00:00'
subtasks: [T013, T014, T015, T016]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/jurisdictions/
create_intent:
- apps/back-office/src/app/[locale]/(staff)/jurisdictions/page.tsx
- apps/back-office/src/app/[locale]/(staff)/jurisdictions/[profileId]/page.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/jurisdictions/**
- apps/back-office/src/app/[locale]/(staff)/jurisdictions/**
- apps/back-office/test/ui/jurisdictions/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Profils de législation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0, §3 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : US4, FR-008, FR-009, FR-018, C-005 ; décisions DM-01M96BXFN1F1WH75Y6MF81KP61
  (`rules` en lecture) et DM-01M96C7SVVQ4JAJ0MS81D74HAB (nouveau pays) ;
- schémas `JurisdictionProfile`, `JurisdictionProfileCreate` ; PNG `PLT-05.png`, `PLT-06.png`.

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Profils de législation par pays : liste, détail d'une version, nouvelle version des **champs typés** (réponse `201` ou
`202`), profil d'un nouveau pays ; le champ libre `rules` est affiché en lecture et **jamais saisi**.

## Subtask T013 — Liste et détail

- `jurisdictions/page.tsx` (`listJurisdictionProfiles`, filtre pays) et `[profileId]/page.tsx` (`getJurisdictionProfile`)
  : pays, version, date d'effet, destination des soldes, plafonds et seuils (unités mineures affichées avec la devise si
  le schéma la donne, sinon valeur brute et unité « unités mineures »), `rules` en bloc de lecture (`<pre>` en classes,
  JSON indenté). Lecture pour PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN.

## Subtask T014 — Nouvelle version

- Si `can('createJurisdictionProfileVersion')` : formulaire prérempli des champs typés ; date d'effet obligatoire ; le
  corps reprend `rules` **à l'identique** de la version en vigueur (aucune saisie, aucune transformation). Réponse `201`
  : détail rechargé ; `202` : bandeau `gold` + lien vers la demande.

## Subtask T015 — Nouveau pays

- Si `can('createJurisdictionProfile')` : formulaire pays (`^[A-Z]{2}$`), date d'effet, champs typés ; `rules: {}`
  (vide), mention à l'écran « règles détaillées à compléter hors du back-office ». `201` → détail du profil créé.

## Subtask T016 — Tests

- Liste, détail, `rules` affiché et non éditable (aucun champ de saisie), corps de la nouvelle version avec `rules`
  identique à l'entrée (égalité profonde), `201` et `202`, nouveau pays avec `rules: {}`, droits, aucun `style`.
  **Contrôle positif** : si le formulaire transforme `rules`, le test d'égalité échoue.

## Ce que le relecteur doit casser

- Un moyen de modifier `rules` ; un `202` affiché comme fait ; un plafond mal converti.
