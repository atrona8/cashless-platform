---
work_package_id: WP08
title: 'Back-office : jours fermés (PLT-08)'
dependencies: [WP01]
requirement_refs:
- FR-018
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-appels-redevance-01M9ATR7
base_commit: 8b1e1018e0eca39a74321e87811e74ee1162b11b
created_at: '2026-12-08T14:12:02.526056+00:00'
subtasks: [T036, T037, T038]
phase: Phase 3 - Back-office
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/closed-days/**
create_intent:
- apps/back-office/src/features/closed-days/closed-days-screen.tsx
- apps/back-office/src/features/closed-days/messages.ts
- apps/back-office/src/app/[locale]/(staff)/platform/closed-days/page.tsx
- apps/back-office/test/ui/closed-days/closed-days.test.tsx
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/closed-days/**
- apps/back-office/src/app/[locale]/(staff)/platform/closed-days/**
- apps/back-office/test/ui/closed-days/**
role: implementer
tags: []
---
# Work Package Prompt: WP08 — Back-office : jours fermés (PLT-08)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/spec.md` US4, FR-016 à FR-018 ; maquette PLT-08 (`docs/maquettes-backoffice-v2/html/PLT-08.html`) ;
- `apps/back-office/src/features/jurisdictions/` (écran plateforme voisin), `src/components/write-dialog.tsx`, `src/components/reauth-prompt.tsx`.

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Dépend de WP01 (`merge-deps.sh`) ; l’essai réel attend WP03 à WP05 (relais simulé dans les tests). Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

La plateforme tient le calendrier des jours fermés de chaque pays.

## Subtask T036 — Écran

- Choix du pays (liste ; si le composant de liste de la 14l n'est pas encore là, un `<select>` des pays déjà présents
  dans les profils de législation + saisie du code) et de l'année ; trois sections : week-ends, fériés fixes, fêtes
  datées ; bandeau si `missing_dated_for_year`.

## Subtask T037 — Ajouter et retirer

- Fenêtre d'ajout selon la nature (jour de semaine, mois-jour, date) et libellé ; 409 « Ce jour est déjà fermé. » ;
  retrait avec confirmation ; réauthentification.

## Subtask T038 — Textes et tests

- Cinq langues ; tests : liste, bandeau, ajout, doublon, retrait.
