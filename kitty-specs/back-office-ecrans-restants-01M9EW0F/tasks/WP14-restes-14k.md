---
work_package_id: WP14
title: Restes de la revue de la 14k
dependencies: [WP01]
requirement_refs:
- FR-018
- FR-019
- FR-020
- FR-021
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: 7833ffdd522dfeb9ac5ac2b7cee0d65af988bea7
created_at: '2026-12-10T04:53:12.657963+00:00'
subtasks: [T058, T059, T060, T061]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/approvals/
create_intent:
- apps/back-office/test/ui/approvals/action-roles-drift.test.ts
- apps/back-office/test/ui/components/dialog-focus-guard.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/features/approvals/action-roles.ts
- apps/back-office/test/ui/approvals/action-roles-drift.test.ts
- apps/back-office/src/features/payouts/payout-roles.ts
- apps/back-office/src/features/finance/payouts-tab.tsx
- apps/back-office/src/features/psp-selection/psp-selection.tsx
- apps/back-office/test/ui/field-inventory/coverage.test.ts
- apps/back-office/test/ui/field-inventory/field-inventory.test.ts
- apps/back-office/test/ui/components/dialog-focus-guard.test.ts
- apps/back-office/src/features/vendors/pin-dialog.tsx
- apps/back-office/src/features/media-batches/batch-create-dialog.tsx
- apps/back-office/src/features/kyc/kyc-form.tsx
- apps/back-office/src/features/operators/create-operator-dialog.tsx
- apps/back-office/src/features/enrollment/enrollment-dialog.tsx
- apps/back-office/src/features/contracts/contract-form.tsx
- apps/back-office/src/features/jurisdictions/profile-form.tsx
- apps/back-office/src/features/anomalies/classify-dialog.tsx
- apps/back-office/src/features/closed-days/add-dialog.tsx
- apps/back-office/src/features/merchants/fields-dialog.tsx
- apps/back-office/src/features/staff/grant-role-dialog.tsx
- apps/back-office/src/features/staff/new-member-dialog.tsx
- apps/back-office/src/features/organizers/create-organizer-dialog.tsx
- apps/back-office/src/features/payouts/batch-request-dialog.tsx
- apps/back-office/src/features/payouts/confirm-payout-dialog.tsx
role: implementer
tags: []
---
# Work Package Prompt: WP14 — Restes de la revue de la 14k

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `kitty-specs/back-office-finition-01M9DCFY/mission-review-report.md` (m5, m6, M2) et OP-N302
- `components/ui/use-modal-focus.ts` (hook commun), `components/write-dialog.tsx`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP14 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Restes de la revue de la 14k : voir les sous-tâches ; exigences FR-018, FR-019, FR-020, FR-021.

## Subtasks

### T058 — Dérive des règles recopiées

Test qui lit les règles côté API (`apps/api/src/approval/**` : définitions d'actions et rôles ; `x-roles` du contrat)
et les compare aux 15 lignes « API » de `approvals/action-roles.ts` et à `payouts/payout-roles.ts` ; échoue sur tout
écart (le prouver en modifiant une ligne).

### T059 — Pagination

Droits à versement et configurations de paiement actives lus sur toutes leurs pages là où un choix en dépend
(`payouts-tab.tsx`, `psp-selection.tsx`) ; `lotGate` correct sous filtre de statut.

### T060 — Inventaire étendu

`coverage.test.ts` : tout `src/**` (pas seulement `features`), tout composant de saisie (repérage par les composants
de `components/ui` et les éléments natifs), entrée par champ (plus par fichier : une entrée périmée ne masque plus une
manquante). Compléter les entrées manquantes révélées.

### T061 — Piège de focus imposé

Garde : tout élément `role="dialog"` du back-office passe par `WriteDialog`, `SidePanel` ou `useModalFocus` (le prouver
sur un faux dialogue). Migrer les 15 dialogues faits main listés en `owned_files` vers `useModalFocus` (ou
`WriteDialog`), sans changer leur comportement ; leurs tests restent verts.

## Owned files

- `apps/back-office/src/features/approvals/action-roles.ts`
- `apps/back-office/test/ui/approvals/action-roles-drift.test.ts`
- `apps/back-office/src/features/payouts/payout-roles.ts`
- `apps/back-office/src/features/finance/payouts-tab.tsx`
- `apps/back-office/src/features/psp-selection/psp-selection.tsx`
- `apps/back-office/test/ui/field-inventory/coverage.test.ts`
- `apps/back-office/test/ui/field-inventory/field-inventory.test.ts`
- `apps/back-office/test/ui/components/dialog-focus-guard.test.ts`
- `apps/back-office/src/features/vendors/pin-dialog.tsx`
- `apps/back-office/src/features/media-batches/batch-create-dialog.tsx`
- `apps/back-office/src/features/kyc/kyc-form.tsx`
- `apps/back-office/src/features/operators/create-operator-dialog.tsx`
- `apps/back-office/src/features/enrollment/enrollment-dialog.tsx`
- `apps/back-office/src/features/contracts/contract-form.tsx`
- `apps/back-office/src/features/jurisdictions/profile-form.tsx`
- `apps/back-office/src/features/anomalies/classify-dialog.tsx`
- `apps/back-office/src/features/closed-days/add-dialog.tsx`
- `apps/back-office/src/features/merchants/fields-dialog.tsx`
- `apps/back-office/src/features/staff/grant-role-dialog.tsx`
- `apps/back-office/src/features/staff/new-member-dialog.tsx`
- `apps/back-office/src/features/organizers/create-organizer-dialog.tsx`
- `apps/back-office/src/features/payouts/batch-request-dialog.tsx`
- `apps/back-office/src/features/payouts/confirm-payout-dialog.tsx`

## Definition of Done

- Les quatre restes soldés ; garde et test de dérive prouvés sensibles
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
