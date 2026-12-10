---
work_package_id: WP10
<<<<<<< HEAD
title: "Écrans SUP-08 et OPE-14"
dependencies: ["WP01"]
=======
title: Écrans SUP-08 et OPE-14
dependencies: [WP01]
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
requirement_refs:
- FR-002
- FR-004
- FR-005
- NFR-003
- NFR-005
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
<<<<<<< HEAD
=======
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: b4036c7d77862177ecd6628dfc198bc48735c181
created_at: '2026-12-10T04:40:38.923368+00:00'
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
subtasks: [T044, T045, T046]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/sale-reversal-requests/
create_intent:
- apps/back-office/test/ui/field-inventory/wp10-14m.json
execution_mode: code_change
model: sonnet
owned_files:
<<<<<<< HEAD
- 'apps/back-office/src/features/sale-reversal-requests/**'
- 'apps/back-office/src/features/blocked-wallets/**'
- 'apps/back-office/src/app/[locale]/(staff)/events/[eventId]/sale-reversal-requests/**'
- 'apps/back-office/src/app/[locale]/(staff)/operator/blocked-wallets/**'
- 'apps/back-office/test/ui/sale-reversal-requests/**'
- 'apps/back-office/test/ui/blocked-wallets/**'
- 'apps/back-office/test/ui/field-inventory/wp10-14m.json'
=======
- apps/back-office/src/features/sale-reversal-requests/**
- apps/back-office/src/features/blocked-wallets/**
- apps/back-office/src/app/[locale]/(staff)/events/[eventId]/sale-reversal-requests/**
- apps/back-office/src/app/[locale]/(staff)/operator/blocked-wallets/**
- apps/back-office/test/ui/sale-reversal-requests/**
- apps/back-office/test/ui/blocked-wallets/**
- apps/back-office/test/ui/field-inventory/wp10-14m.json
>>>>>>> kitty/mission-back-office-ecrans-restants-01M9EW0F-lane-b
role: implementer
tags: []
---
# Work Package Prompt: WP10 — Écrans SUP-08 et OPE-14

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- interfaces § 0, § 3, § 7 ; maquettes `docs/maquettes-backoffice-v2/` (SUP-08 absent : écrans voisins du superviseur ; OPE-14 : `html/OPE-14.html`)
- modèles : `features/supervision/` (appels des stands, file rafraîchie), `features/approvals/` (demande à deux), `components/write-dialog.tsx`, `components/reauth-prompt.tsx`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP10 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Écrans SUP-08 et OPE-14 : voir les sous-tâches ; exigences FR-002, FR-004, FR-005, NFR-003, NFR-005.

## Subtasks

### T044 — SUP-08

File des demandes de l'événement (rafraîchie toutes les 5 s comme les appels), détail (vente, montant, vendeur, motif,
attente), « Valider » (réauthentification si 401 `REAUTH_REQUIRED`, `WriteDialog` destructif) et « Refuser » (motif
obligatoire) ; refus de l'API expliqués (déjà décidée, vente déjà annulée, clôture). Lecture seule pour l'organisateur
et le prestataire (aucun bouton : x-roles).

### T045 — OPE-14

Liste des portefeuilles bloqués (filtres événement et cause par listes de choix), « Demander le déblocage »
(réauthentification) si `unblockable`, sinon raison ; renvoi vers la demande en attente (approbations).

### T046 — Tests, inventaire, langues

Tests UI des deux écrans (rôles sans droit : aucun bouton ; refus expliqués) ; `field-inventory/wp10-14m.json` ;
messages en cinq langues.

## Owned files

- `apps/back-office/src/features/sale-reversal-requests/**`
- `apps/back-office/src/features/blocked-wallets/**`
- `apps/back-office/src/app/[locale]/(staff)/events/[eventId]/sale-reversal-requests/**`
- `apps/back-office/src/app/[locale]/(staff)/operator/blocked-wallets/**`
- `apps/back-office/test/ui/sale-reversal-requests/**`
- `apps/back-office/test/ui/blocked-wallets/**`
- `apps/back-office/test/ui/field-inventory/wp10-14m.json`

## Definition of Done

- Deux écrans servis, dialogues accessibles, cinq langues, inventaire rempli
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
