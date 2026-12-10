---
work_package_id: WP03
title: "Annulation hors délai (SUP-08), API"
dependencies: ["WP01", "WP02"]
requirement_refs:
- FR-001
- FR-002
- FR-003
- C-003
- NFR-004
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
subtasks: [T016, T017, T018, T019, T020]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/sale-reversal-requests/
create_intent:
- apps/api/src/sale-reversal-requests/sale-reversal-requests.module.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/sale-reversals-14m.cases.ts
- apps/api/test/integration/end-to-end/device-auth-cases/sale-reversals-14m.cases.ts
- apps/api/test/integration/end-to-end/x-roles-cases/sale-reversals-14m.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- 'apps/api/src/sale-reversal-requests/**'
- 'apps/api/src/errors/sqlstate-map.ts'
- 'apps/api/test/integration/sale-reversal-requests/**'
- 'apps/api/test/integration/end-to-end/backoffice-isolation-cases/sale-reversals-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/x-roles-cases/sale-reversals-14m.cases.ts'
- 'apps/api/test/integration/end-to-end/device-auth-cases/sale-reversals-14m.cases.ts'
role: implementer
tags: []
---
# Work Package Prompt: WP03 — Annulation hors délai (SUP-08), API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md` lignes 1 à 5, `<M>/research.md` R1, interfaces § 4 et § 6
- modèles : `apps/api/src/stand-calls/` (terminal et personnel, `writeScope`), `apps/api/src/reversals/reversal.service.ts` (moteur, `refuse()`, `sessions.assert`), `apps/api/test/integration/payments/payment-concurrency.spec.ts`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP03 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : WP01, WP02.

## Objective

Annulation hors délai (SUP-08), API : voir les sous-tâches ; exigences FR-001, FR-002, FR-003, C-003, NFR-004.

## Subtasks

### T016 — Terminal

`createSaleReversalRequest` (`@DeviceAuth()`, portée d'idempotence `device:<id>:`, clé UUID, `sessions.assert` de la
session du vendeur, appel de `sale_reversal_request_create`) ; `listDeviceSaleReversalRequests` (demandes de ce
terminal : en attente et décidées depuis moins de 24 h ; `decided_by_name` seul, jamais d'identifiant de personne).

### T017 — Personnel : file et refus

`listEventSaleReversalRequests` (SUPERVISOR, ORGANIZER_ADMIN, OPERATOR_ADMIN de l'événement ; 404 hors portée) ;
`refuseSaleReversalRequest` (SUPERVISOR de portée EVENT, motif 10 à 200, audit `SALE_REVERSAL_REFUSED`).

### T018 — Validation

`validateSaleReversalRequest` : `@RequireRecentAuth()` (401 avant tout effet), décision en base, puis moteur
(`type: REVERSAL`, `source: ONLINE`, terminal de la demande, `approvedBy` = superviseur, clé moteur
`sale-reversal-request:<id>`), `record_reversal_request_attribution`, audit `SALE_REVERSAL_VALIDATED`, dans une
transaction. Vente annulée entre-temps : fermer la demande en `REFUSED/ALREADY_REVERSED` (transaction séparée validée,
modèle `refuse()`), puis 409. Mapper les codes SQL de WP02 dans `sqlstate-map.ts`.

### T019 — Tests

Parcours complet (solde du festivalier rétabli exactement) ; terminal hors ligne : aucune route (la demande n'existe
pas dans le protocole de synchronisation : test d'absence, FR-003) ; délai non dépassé : refus ; autre terminal,
autre vendeur : refus ; une seule demande en attente ; **deux superviseurs concurrents : une seule annulation** ;
superviseur d'un autre événement : 404 ; sans réauthentification : 401 sans effet ; clôture : demandes refusées.

### T020 — Cas

Isolement (personnel), `x-roles`, terminal (`device-auth-cases`) : un fichier par registre, déposé dans le dossier.

## Owned files

- `apps/api/src/sale-reversal-requests/**`
- `apps/api/src/errors/sqlstate-map.ts`
- `apps/api/test/integration/sale-reversal-requests/**`
- `apps/api/test/integration/end-to-end/backoffice-isolation-cases/sale-reversals-14m.cases.ts`
- `apps/api/test/integration/end-to-end/x-roles-cases/sale-reversals-14m.cases.ts`
- `apps/api/test/integration/end-to-end/device-auth-cases/sale-reversals-14m.cases.ts`

## Definition of Done

- Les 5 opérations servies conformes au contrat ; concurrence prouvée ; balayages verts sans saut des 5 routes
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
