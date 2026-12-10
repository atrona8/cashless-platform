---
work_package_id: WP04
title: "API : identifications des clients et dépôts d'espèces"
dependencies: [WP02, WP03]
requirement_refs:
- FR-004
- FR-007
- NFR-004
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 847c44d4a85895e5448c6faa87152bc452af29e1
created_at: '2026-12-09T15:13:04.750824+00:00'
subtasks: [T017, T018, T019, T020, T021]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/kyc/
create_intent:
- apps/api/test/integration/kyc/kyc-list.spec.ts
- apps/api/test/integration/cash-sessions/cash-deposit-list.spec.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/kyc-list.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/cash-deposits.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-14k.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/kyc/kyc-list.*
- apps/api/src/kyc/kyc.module.ts
- apps/api/src/cash-sessions/cash-deposit-list.*
- apps/api/src/cash-sessions/cash-sessions.module.ts
- apps/api/test/integration/kyc/kyc-list.spec.ts
- apps/api/test/integration/cash-sessions/cash-deposit-list.spec.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/kyc-list.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/cash-deposits.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/mission-14k.cases.ts
role: implementer
tags: []
---
# Work Package Prompt: WP04 — API : identifications des clients et dépôts d'espèces

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md`, `<M>/data-model.md`
- `apps/api/src/kyc/kyc.controller.ts` (création, schéma rendu), `kyc-revocation.controller.ts`
- `apps/api/src/cash-sessions/cash-deposit.controller.ts` (demande à deux, charge de la demande)
- un balayage récent : `backoffice-isolation-cases/royalty.cases.ts`, `x-roles-cases/mission-14i.cases.ts`

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP02, WP03 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Servir la liste des identifications des clients et celle des dépôts d'espèces, exactement bornées au rôle, sans aucun champ de plus que le contrat.

## Subtasks

### T017 — `listKycVerifications`

`OPERATOR_ADMIN` : RLS de son prestataire. `ORGANIZER_ADMIN` : `event_id` obligatoire (422 sinon), événement de son
organisateur (404 sinon), vérifications dont le portefeuille est de cet événement. Superviseur, caissier, plateforme :
403 par `x-roles`. Champs : ceux de `KycVerification` (4 derniers caractères de la pièce seulement, comme aujourd'hui).
Filtres `status`, curseur, `limit` ≤ 50 ; tri `verified_at` décroissant. Lecture par le rôle applicatif sous RLS ; si
une fonction de base est nécessaire, elle est dans la migration de WP03 (sinon le signaler).

### T018 — `listCashDeposits`

Demandes d'approbation `CASH_DEPOSIT` du grand livre (charge : montant, devise, référence bancaire), statut, demandeur,
décideur, dates, transaction produite. `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` sur un grand livre de leur portée ; 404
sinon. Montant en chaîne de chiffres (unités mineures).

### T019 — Tests

Par opération : chaque rôle admis, chaque rôle refusé, autre prestataire (404), organisateur sans `event_id` (422),
événement d'un autre organisateur (404), pagination, **aucune clé de réponse hors du schéma** (comparaison au schéma).

### T020 — Isolement

`kyc-list.cases.ts`, `cash-deposits.cases.ts` (registre de `backoffice-isolation`), puis retirer les deux opérations
des listes d'exclusion si WP02 les y a mises (le signaler sinon) ; lancer `backoffice-isolation.spec.ts`.

### T021 — x-roles

`x-roles-cases/mission-14k.cases.ts` : les quatre opérations (WP03 a servi les deux de la plateforme). Lancer
`x-roles-matrix.spec.ts` seule, en série.

## Owned files

- `apps/api/src/kyc/kyc-list.*`
- `apps/api/src/kyc/kyc.module.ts`
- `apps/api/src/cash-sessions/cash-deposit-list.*`
- `apps/api/src/cash-sessions/cash-sessions.module.ts`
- `apps/api/test/integration/kyc/kyc-list.spec.ts`
- `apps/api/test/integration/cash-sessions/cash-deposit-list.spec.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/kyc-list.cases.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/cash-deposits.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/mission-14k.cases.ts`

## Definition of Done

- Deux lectures conformes ; tests, isolement et `x-roles` verts
- Aucun champ hors schéma
- Rapport : fichiers à relire
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
