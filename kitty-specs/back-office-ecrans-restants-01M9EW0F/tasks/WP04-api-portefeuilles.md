---
work_package_id: WP04
title: "Portefeuilles bloqués (OPE-14), API"
dependencies: ["WP01", "WP02"]
requirement_refs:
- FR-004
- FR-005
- NFR-004
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T021, T022, T023, T024]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/chargebacks/
create_intent:
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/blocked-wallets-14m.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/blocked-wallets-14m.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/chargebacks/**'
- 'apps/api/test/integration/chargebacks/**'
- 'apps/api/test/unit/approval/action-registry.spec.ts'
- 'apps/api/test/integration/approval/**'
- 'apps/api/test/integration/end-to-end/x-roles-cases/approvals.cases.ts'
- 'apps/api/test/integration/end-to-end/backoffice-isolation-cases/blocked-wallets-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/x-roles-cases/blocked-wallets-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP04 — Portefeuilles bloqués (OPE-14), API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md` lignes 6 et M, `<M>/research.md` R2
- `apps/api/src/chargebacks/wallet-unblock-action.ts`, `chargebacks.controller.ts`, `apps/api/src/approval/approval.service.ts` (`resolveChain` : vérifier qu'un OPERATOR_ADMIN couvre la portée EVENT ; sinon `scopeOf: OPERATOR`, à justifier)

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP04 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01, WP02.

## Objective

Portefeuilles bloqués (OPE-14), API : voir les sous-tâches ; exigences FR-004, FR-005, NFR-004.

## Subtasks

### T021 — Rôle et réauthentification

`WALLET_UNBLOCK_ROLE = 'OPERATOR_ADMIN'` ; `@RequireRecentAuth()` sur `requestWalletUnblock` ; approbation par un
second OPERATOR_ADMIN distinct (la base le refuse aussi, WP02). Commentaires de tête à jour.

### T022 — `listBlockedAppWallets`

`GET /operators/{operator_id}/blocked-wallets`, OPERATOR_ADMIN, `TenantTx`, filtres `event_id`, `cause`, curseur,
limite ≤ 50 ; champs de `data-model.md` ; aucune donnée personnelle ; 404 pour un autre prestataire.

### T023 — Tests

Organisateur refusé (API et base) ; même personne demande et approuve : refusé ; deux OPERATOR_ADMIN : débloqué ;
portefeuille bloqué aussi pour une autre cause : refus avec la raison ; sans réauthentification : 401 sans demande
créée ; tests existants adaptés (`wallet-unblock.spec.ts`, approbations, `action-registry.spec.ts`).

### T024 — Cas

Isolement et `x-roles` (dont `approvals.cases.ts` à jour).

## Owned files

- `apps/api/src/chargebacks/**`
- `apps/api/test/integration/chargebacks/**`
- `apps/api/test/unit/approval/action-registry.spec.ts`
- `apps/api/test/integration/approval/**`
- `apps/api/test/integration/end-to-end/x-roles-cases/approvals.cases.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/blocked-wallets-14m.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/blocked-wallets-14m.cases.ts`

## Definition of Done

- Plus aucun chemin ne permet à ORGANIZER_ADMIN de débloquer (API et base, prouvé) ; liste servie
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
