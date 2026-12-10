---
work_package_id: WP08
title: "Lectures du commerçant, de l'organisateur et de la plateforme"
dependencies: ["WP01"]
requirement_refs:
- FR-010
- FR-011
- FR-013
- FR-014
- NFR-004
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T037, T038, T039, T040]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/merchants/
create_intent:
- apps/api/src/merchants/merchants.module.ts
- apps/api/test/integration/anomalies/suspense-balance.spec.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/lectures-14m.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/lectures-14m.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/merchants/**'
- 'apps/api/src/organization/platform/platform-overview.*'
- 'apps/api/src/anomalies/suspense-balance.*'
- 'apps/api/test/integration/merchants-14m/**'
- 'apps/api/test/integration/platform-overview/**'
- 'apps/api/test/integration/anomalies/suspense-balance.spec.ts'
- 'apps/api/test/integration/end-to-end/backoffice-isolation-cases/lectures-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/x-roles-cases/lectures-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP08 — Lectures du commerçant, de l'organisateur et de la plateforme

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/research.md` R7, `<M>/contracts/contract-additions.md` lignes 14 à 17
- modèles : `apps/api/src/tenancy/tenant.controller.ts` (`scopesHeld` MERCHANT ; ne pas copier le 403 de `getMerchant` : 404 neutre), `apps/api/src/payouts/payouts.service.ts`, `organization/platform/platform-ledger.service.ts` (boucle par prestataire), `anomalies/anomalies.service.ts`, `reconciliation/remaining-balances.service.ts`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP08 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01.

## Objective

Lectures du commerçant, de l'organisateur et de la plateforme : voir les sous-tâches ; exigences FR-010, FR-011, FR-013, FR-014, NFR-004.

## Subtasks

### T037 — Commerçant

`listMerchantPayouts` (colonnes listées : jamais IBAN, MSISDN, auteurs, lot) et `listMerchantAdmins`
(`display_name`, `granted_at` seulement) ; portée MERCHANT par le SQL ; autre commerçant : 404.

### T038 — Compte d'attente

`getEventSuspenseBalance` : somme des soldes `S-ATTENTE` du grand livre de l'événement ; ORGANIZER_ADMIN (événement de
son organisateur) et OPERATOR_ADMIN ; 404 hors portée.

### T039 — Vue plateforme

`getPlatformOverview` : prestataires par la transaction de plateforme, puis une `TenantTx` par prestataire
(approbations en attente, anomalies ouvertes, événements CLOSING), plateforme elle-même pour ses approbations,
redevance `GROUP BY status, currency` ; plafond 200, `truncated` ; aucun droit de base nouveau.

### T040 — Tests et cas

Colonnes de versement contrôlées (aucun IBAN) ; deux commerçants du même événement isolés ; valeurs de la vue
plateforme comparées à la base de test ; cas d'isolement et `x-roles`.

## Owned files

- `apps/api/src/merchants/**`
- `apps/api/src/organization/platform/platform-overview.*`
- `apps/api/src/anomalies/suspense-balance.*`
- `apps/api/test/integration/merchants-14m/**`
- `apps/api/test/integration/platform-overview/**`
- `apps/api/test/integration/anomalies/suspense-balance.spec.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/lectures-14m.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/lectures-14m.cases.ts`

## Definition of Done

- Quatre lectures servies, aucun droit de base nouveau (prouvé par pgTAP existant inchangé)
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
