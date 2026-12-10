---
work_package_id: WP15
title: 'Inventaire et listes de choix : kyc à vendors'
dependencies: [WP14]
requirement_refs:
- FR-021
- FR-022
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: b4934206491ec24ab0c8051b5e611295e2229c32
created_at: '2026-12-09T14:54:32.863898+00:00'
subtasks: [T066, T067, T068, T069]
phase: Phase 4 - Menu, inventaire, langues
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/search/
create_intent:
- apps/back-office/test/ui/field-inventory/wp15.json
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/kyc/**/*.tsx
- apps/back-office/src/features/kyc/**/*.ts
- apps/back-office/src/features/kyc/messages.fr.json
- apps/back-office/src/features/kyc/messages.en.json
- apps/back-office/test/ui/kyc/**
- apps/back-office/src/features/media-batches/**/*.tsx
- apps/back-office/src/features/media-batches/**/*.ts
- apps/back-office/src/features/media-batches/messages.fr.json
- apps/back-office/src/features/media-batches/messages.en.json
- apps/back-office/test/ui/media-batches/**
- apps/back-office/src/features/media/**/*.tsx
- apps/back-office/src/features/media/**/*.ts
- apps/back-office/src/features/media/messages.fr.json
- apps/back-office/src/features/media/messages.en.json
- apps/back-office/test/ui/media/**
- apps/back-office/src/features/merchant-space/**/*.tsx
- apps/back-office/src/features/merchant-space/**/*.ts
- apps/back-office/src/features/merchant-space/messages.fr.json
- apps/back-office/src/features/merchant-space/messages.en.json
- apps/back-office/test/ui/merchant-space/**
- apps/back-office/src/features/merchants/**/*.tsx
- apps/back-office/src/features/merchants/**/*.ts
- apps/back-office/src/features/merchants/messages.fr.json
- apps/back-office/src/features/merchants/messages.en.json
- apps/back-office/test/ui/merchants/**
- apps/back-office/src/features/offline-policy/**/*.tsx
- apps/back-office/src/features/offline-policy/**/*.ts
- apps/back-office/src/features/offline-policy/messages.fr.json
- apps/back-office/src/features/offline-policy/messages.en.json
- apps/back-office/test/ui/offline-policy/**
- apps/back-office/src/features/operator-dashboard/**/*.tsx
- apps/back-office/src/features/operator-dashboard/**/*.ts
- apps/back-office/src/features/operator-dashboard/messages.fr.json
- apps/back-office/src/features/operator-dashboard/messages.en.json
- apps/back-office/test/ui/operator-dashboard/**
- apps/back-office/src/features/operator-preferences/**/*.tsx
- apps/back-office/src/features/operator-preferences/**/*.ts
- apps/back-office/src/features/operator-preferences/messages.fr.json
- apps/back-office/src/features/operator-preferences/messages.en.json
- apps/back-office/test/ui/operator-preferences/**
- apps/back-office/src/features/operators/**/*.tsx
- apps/back-office/src/features/operators/**/*.ts
- apps/back-office/src/features/operators/messages.fr.json
- apps/back-office/src/features/operators/messages.en.json
- apps/back-office/test/ui/operators/**
- apps/back-office/src/features/organizers/**/*.tsx
- apps/back-office/src/features/organizers/**/*.ts
- apps/back-office/src/features/organizers/messages.fr.json
- apps/back-office/src/features/organizers/messages.en.json
- apps/back-office/test/ui/organizers/**
- apps/back-office/src/features/payouts/**/*.tsx
- apps/back-office/src/features/payouts/**/*.ts
- apps/back-office/src/features/payouts/messages.fr.json
- apps/back-office/src/features/payouts/messages.en.json
- apps/back-office/test/ui/payouts/**
- apps/back-office/src/features/platform-identity/**/*.tsx
- apps/back-office/src/features/platform-identity/**/*.ts
- apps/back-office/src/features/platform-identity/messages.fr.json
- apps/back-office/src/features/platform-identity/messages.en.json
- apps/back-office/test/ui/platform-identity/**
- apps/back-office/src/features/platform/**/*.tsx
- apps/back-office/src/features/platform/**/*.ts
- apps/back-office/src/features/platform/messages.fr.json
- apps/back-office/src/features/platform/messages.en.json
- apps/back-office/test/ui/platform/**
- apps/back-office/src/features/royalty/**/*.tsx
- apps/back-office/src/features/royalty/**/*.ts
- apps/back-office/src/features/royalty/messages.fr.json
- apps/back-office/src/features/royalty/messages.en.json
- apps/back-office/test/ui/royalty/**
- apps/back-office/src/features/royalty/messages.es.json
- apps/back-office/src/features/royalty/messages.it.json
- apps/back-office/src/features/royalty/messages.pt.json
- apps/back-office/src/features/sales/**/*.tsx
- apps/back-office/src/features/sales/**/*.ts
- apps/back-office/src/features/sales/messages.fr.json
- apps/back-office/src/features/sales/messages.en.json
- apps/back-office/test/ui/sales/**
- apps/back-office/src/features/search/**/*.tsx
- apps/back-office/src/features/search/**/*.ts
- apps/back-office/src/features/search/messages.fr.json
- apps/back-office/src/features/search/messages.en.json
- apps/back-office/test/ui/search/**
- apps/back-office/src/features/staff/**/*.tsx
- apps/back-office/src/features/staff/**/*.ts
- apps/back-office/src/features/staff/messages.fr.json
- apps/back-office/src/features/staff/messages.en.json
- apps/back-office/test/ui/staff/**
- apps/back-office/src/features/staff/messages.es.json
- apps/back-office/src/features/staff/messages.it.json
- apps/back-office/src/features/staff/messages.pt.json
- apps/back-office/src/features/supervision/**/*.tsx
- apps/back-office/src/features/supervision/**/*.ts
- apps/back-office/src/features/supervision/messages.fr.json
- apps/back-office/src/features/supervision/messages.en.json
- apps/back-office/test/ui/supervision/**
- apps/back-office/src/features/supervision/messages.es.json
- apps/back-office/src/features/supervision/messages.it.json
- apps/back-office/src/features/supervision/messages.pt.json
- apps/back-office/src/features/tag-keys/**/*.tsx
- apps/back-office/src/features/tag-keys/**/*.ts
- apps/back-office/src/features/tag-keys/messages.fr.json
- apps/back-office/src/features/tag-keys/messages.en.json
- apps/back-office/test/ui/tag-keys/**
- apps/back-office/src/features/vendors/**/*.tsx
- apps/back-office/src/features/vendors/**/*.ts
- apps/back-office/src/features/vendors/messages.fr.json
- apps/back-office/src/features/vendors/messages.en.json
- apps/back-office/test/ui/vendors/**
- apps/back-office/test/ui/field-inventory/wp15.json
role: implementer
tags: []
---
# Work Package Prompt: WP15 — Inventaire et listes de choix : kyc à vendors

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/spec.md` US6 ; interfaces § 3, § 4, § 5 ; `test/ui/field-inventory/field-inventory.test.ts` (WP14)
- les dossiers listés : kyc, media-batches, media, merchant-space, merchants, offline-policy, operator-dashboard, operator-preferences, operators, organizers, payouts, platform-identity, platform, royalty, sales, search, staff, supervision, tag-keys, vendors

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP14 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP15 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Inventorier et convertir en listes les champs à valeur connue des dossiers kyc, media-batches, media, merchant-space, merchants, offline-policy, operator-dashboard, operator-preferences, operators, organizers, payouts, platform-identity, platform, royalty, sales, search, staff, supervision, tag-keys, vendors, et achever la traduction du lot `staff`.

## Subtasks

### T066 — kyc, media-batches, media, merchant-space, merchants, offline-policy, operator-dashboard, operator-preferences, operators

### T067 — organizers, payouts, platform-identity, platform, royalty, sales, search

### T068 — staff, supervision, tag-keys, vendors

Même méthode que WP14 (T062). `royalty`, `staff`, `supervision` : textes ajoutés dans les cinq langues. **`staff` : traduire
aussi en es, it, pt toutes les clés encore manquantes** (lot partiel, cliquet par clé) en suivant le glossaire ; ne pas
toucher `scripts/i18n-dette.json` (propriété de WP01) : ses entrées soldées seront retirées à la consolidation.

### T069 — Fragment

`field-inventory/wp15.json`.

## Owned files

- `apps/back-office/src/features/kyc/**/*.tsx`
- `apps/back-office/src/features/kyc/**/*.ts`
- `apps/back-office/src/features/kyc/messages.fr.json`
- `apps/back-office/src/features/kyc/messages.en.json`
- `apps/back-office/test/ui/kyc/**`
- `apps/back-office/src/features/media-batches/**/*.tsx`
- `apps/back-office/src/features/media-batches/**/*.ts`
- `apps/back-office/src/features/media-batches/messages.fr.json`
- `apps/back-office/src/features/media-batches/messages.en.json`
- `apps/back-office/test/ui/media-batches/**`
- `apps/back-office/src/features/media/**/*.tsx`
- `apps/back-office/src/features/media/**/*.ts`
- `apps/back-office/src/features/media/messages.fr.json`
- `apps/back-office/src/features/media/messages.en.json`
- `apps/back-office/test/ui/media/**`
- `apps/back-office/src/features/merchant-space/**/*.tsx`
- `apps/back-office/src/features/merchant-space/**/*.ts`
- `apps/back-office/src/features/merchant-space/messages.fr.json`
- `apps/back-office/src/features/merchant-space/messages.en.json`
- `apps/back-office/test/ui/merchant-space/**`
- `apps/back-office/src/features/merchants/**/*.tsx`
- `apps/back-office/src/features/merchants/**/*.ts`
- `apps/back-office/src/features/merchants/messages.fr.json`
- `apps/back-office/src/features/merchants/messages.en.json`
- `apps/back-office/test/ui/merchants/**`
- `apps/back-office/src/features/offline-policy/**/*.tsx`
- `apps/back-office/src/features/offline-policy/**/*.ts`
- `apps/back-office/src/features/offline-policy/messages.fr.json`
- `apps/back-office/src/features/offline-policy/messages.en.json`
- `apps/back-office/test/ui/offline-policy/**`
- `apps/back-office/src/features/operator-dashboard/**/*.tsx`
- `apps/back-office/src/features/operator-dashboard/**/*.ts`
- `apps/back-office/src/features/operator-dashboard/messages.fr.json`
- `apps/back-office/src/features/operator-dashboard/messages.en.json`
- `apps/back-office/test/ui/operator-dashboard/**`
- `apps/back-office/src/features/operator-preferences/**/*.tsx`
- `apps/back-office/src/features/operator-preferences/**/*.ts`
- `apps/back-office/src/features/operator-preferences/messages.fr.json`
- `apps/back-office/src/features/operator-preferences/messages.en.json`
- `apps/back-office/test/ui/operator-preferences/**`
- `apps/back-office/src/features/operators/**/*.tsx`
- `apps/back-office/src/features/operators/**/*.ts`
- `apps/back-office/src/features/operators/messages.fr.json`
- `apps/back-office/src/features/operators/messages.en.json`
- `apps/back-office/test/ui/operators/**`
- `apps/back-office/src/features/organizers/**/*.tsx`
- `apps/back-office/src/features/organizers/**/*.ts`
- `apps/back-office/src/features/organizers/messages.fr.json`
- `apps/back-office/src/features/organizers/messages.en.json`
- `apps/back-office/test/ui/organizers/**`
- `apps/back-office/src/features/payouts/**/*.tsx`
- `apps/back-office/src/features/payouts/**/*.ts`
- `apps/back-office/src/features/payouts/messages.fr.json`
- `apps/back-office/src/features/payouts/messages.en.json`
- `apps/back-office/test/ui/payouts/**`
- `apps/back-office/src/features/platform-identity/**/*.tsx`
- `apps/back-office/src/features/platform-identity/**/*.ts`
- `apps/back-office/src/features/platform-identity/messages.fr.json`
- `apps/back-office/src/features/platform-identity/messages.en.json`
- `apps/back-office/test/ui/platform-identity/**`
- `apps/back-office/src/features/platform/**/*.tsx`
- `apps/back-office/src/features/platform/**/*.ts`
- `apps/back-office/src/features/platform/messages.fr.json`
- `apps/back-office/src/features/platform/messages.en.json`
- `apps/back-office/test/ui/platform/**`
- `apps/back-office/src/features/royalty/**/*.tsx`
- `apps/back-office/src/features/royalty/**/*.ts`
- `apps/back-office/src/features/royalty/messages.fr.json`
- `apps/back-office/src/features/royalty/messages.en.json`
- `apps/back-office/test/ui/royalty/**`
- `apps/back-office/src/features/royalty/messages.es.json`
- `apps/back-office/src/features/royalty/messages.it.json`
- `apps/back-office/src/features/royalty/messages.pt.json`
- `apps/back-office/src/features/sales/**/*.tsx`
- `apps/back-office/src/features/sales/**/*.ts`
- `apps/back-office/src/features/sales/messages.fr.json`
- `apps/back-office/src/features/sales/messages.en.json`
- `apps/back-office/test/ui/sales/**`
- `apps/back-office/src/features/search/**/*.tsx`
- `apps/back-office/src/features/search/**/*.ts`
- `apps/back-office/src/features/search/messages.fr.json`
- `apps/back-office/src/features/search/messages.en.json`
- `apps/back-office/test/ui/search/**`
- `apps/back-office/src/features/staff/**/*.tsx`
- `apps/back-office/src/features/staff/**/*.ts`
- `apps/back-office/src/features/staff/messages.fr.json`
- `apps/back-office/src/features/staff/messages.en.json`
- `apps/back-office/test/ui/staff/**`
- `apps/back-office/src/features/staff/messages.es.json`
- `apps/back-office/src/features/staff/messages.it.json`
- `apps/back-office/src/features/staff/messages.pt.json`
- `apps/back-office/src/features/supervision/**/*.tsx`
- `apps/back-office/src/features/supervision/**/*.ts`
- `apps/back-office/src/features/supervision/messages.fr.json`
- `apps/back-office/src/features/supervision/messages.en.json`
- `apps/back-office/test/ui/supervision/**`
- `apps/back-office/src/features/supervision/messages.es.json`
- `apps/back-office/src/features/supervision/messages.it.json`
- `apps/back-office/src/features/supervision/messages.pt.json`
- `apps/back-office/src/features/tag-keys/**/*.tsx`
- `apps/back-office/src/features/tag-keys/**/*.ts`
- `apps/back-office/src/features/tag-keys/messages.fr.json`
- `apps/back-office/src/features/tag-keys/messages.en.json`
- `apps/back-office/test/ui/tag-keys/**`
- `apps/back-office/src/features/vendors/**/*.tsx`
- `apps/back-office/src/features/vendors/**/*.ts`
- `apps/back-office/src/features/vendors/messages.fr.json`
- `apps/back-office/src/features/vendors/messages.en.json`
- `apps/back-office/test/ui/vendors/**`
- `apps/back-office/test/ui/field-inventory/wp15.json`

## Definition of Done

- Champs à valeur connue convertis ; libres justifiés ; tests d'inventaire et UI verts
- `staff` traduit en entier dans les cinq langues
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
