---
work_package_id: WP03
title: 'API : tableau de bord et grand livre de l’app'
dependencies: [WP01, WP02]
requirement_refs:
- FR-014
- FR-017
- NFR-003
- NFR-005
- SC-004
- SC-005
- C-007
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 01e36b49f364d2f9d4bf938a81b9a3bc021a299d
created_at: '2026-12-07T13:09:31.821192+00:00'
subtasks: [T010, T011, T012, T013, T014]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/operator-console/
create_intent:
- apps/api/src/operator-console/operator-console.module.ts
- apps/api/src/operator-console/operator-dashboard.controller.ts
- apps/api/src/operator-console/operator-dashboard.service.ts
- apps/api/src/operator-console/operator-app-ledger.controller.ts
- apps/api/src/operator-console/operator-app-ledger.service.ts
- apps/api/src/operator-console/operator-console.sql.ts
- apps/api/test/integration/operator-console/dashboard.spec.ts
- apps/api/test/integration/operator-console/app-ledger.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/registry.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/reads.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/operator-console/**
- apps/api/src/app.module.ts
- apps/api/test/unit/operator-console/**
- apps/api/test/integration/operator-console/**
- apps/api/test/integration/end-to-end/operator-console-isolation.spec.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/registry.ts
- apps/api/test/integration/end-to-end/operator-console-isolation-cases/reads.cases.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — API : tableau de bord et grand livre de l’app

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0.7, §0.8, §1 (schémas), §2 (`effectiveAppMode`), §3 (fait foi) ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §2, §3 ;
  `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R2, R4 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/spec.md` : US5, US7, FR-014, FR-017, NFR-003, NFR-005, SC-004, SC-005 ;
- code : `apps/api/src/organization/tenant/tenant-access.ts`, `apps/api/src/identity/identity-tenant-context.ts`,
  `apps/api/src/identity/users/users.controller.ts` (modèle de contrôleur `operators/:operator_id`),
  `apps/api/src/payouts/entitlements.ts`, `apps/api/src/offline/seq/sync-status.controller.ts` ;
- base : `packages/ledger-sql/migrations/0038_psp_topups.sql` (`psp_topup`, `fail_psp_topup`),
  `0022_device_enrollment.sql` (`device.last_seen_at`), `0085_payouts.sql`, `schema_grand_livre_cashless.sql`
  (`event`, `party_position`, `anomaly`) ;
- tests : `apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts` et `backoffice-isolation-cases/` (modèle).

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Servir `getOperatorDashboard` et `getOperatorAppLedger` (lecture seule, `OPERATOR_ADMIN`, son prestataire seul).
Décisions du porteur : indicateurs approchés (DM `01M985W3Z1309G6ZHEKQEPB4WK`), grand livre réduit à l'existant
(DM `01M985VN2K87QJVVQV7B0BMMCC`).

## Subtask T010 — Module

- `operator-console.module.ts` + deux contrôleurs `@Controller('operators/:operator_id')`, `@Get('dashboard')`,
  `@Get('app-ledger')` ; `TenantAccess.actor(req, ['OPERATOR_ADMIN'])` puis contexte (`IdentityTenantContext`) :
  un `PLATFORM_ADMIN` reçoit `403` (rôle absent de la liste), un `OPERATOR_ADMIN` d'un autre prestataire `404`.
  Enregistrer le module dans `apps/api/src/app.module.ts`.

## Subtask T011 — Tableau de bord

- `operator-console.sql.ts` : requêtes paramétrées de §3 (une par bloc, ou une requête par CTE) ; filtre explicite
  `operator_id = $1` en plus de la RLS. Fuseau : jour local de chaque événement. Montants groupés par devise.
- `operator-dashboard.service.ts` : assemble `OperatorDashboard` (schéma généré par WP01 : utiliser le type
  `components['schemas']['OperatorDashboard']` si l'API l'emploie, sinon un DTO identique).
- Seuil « en ligne » : `3 * event.heartbeat_seconds` (colonne de l'événement ; vérifier son nom et son défaut) ;
  terminaux non `ACTIVE` exclus des deux compteurs.

## Subtask T012 — Grand livre partiel

- `operator-app-ledger.service.ts` : `by_method`, `by_event`, `to_refund` (§3, `items` ≤ 100, triés par
  `confirmed_at` décroissant, `count` réel) ; `phone_masked` (fonction pure testée) ; `customer_app_mode` = la
  valeur **choisie** au niveau `OPERATOR` (défaut `NONE`), forcée à `NONE` en production ; le plafond du pays ne
  s'applique qu'événement par événement (mission H). Aucun autre champ personnel (pas de nom, pas d'e-mail, pas de `customer_id`).

## Subtask T013 — Isolement

- `operator-console-isolation.spec.ts` + `operator-console-isolation-cases/registry.ts` (liste des 5 opérations,
  garde de longueur 5, « non servie » sautée et nommée comme `backoffice-isolation.spec.ts`) + `reads.cases.ts` (deux
  cas) : prestataire B → `404` ; aucune valeur propre à B (noms d'événements, montants, identifiants) dans les
  réponses de A ; aucune ligne d'audit ni de journal créée par une lecture.

## Subtask T014 — Tests

- Intégration (`test/integration/operator-console/`) sur un jeu construit (deux prestataires, événements `LIVE` et
  `DRAFT`, achats `CUSTOMER` et `DESK`, recharge espèces, terminaux vus/non vus, anomalie `PSP_TOPUP_NOT_CREDITED`,
  événement terminé encore `LIVE`) : chaque indicateur à sa valeur attendue ; achat à 23 h 30 heure locale
  d'un événement compté aujourd'hui, à 00 h 30 le lendemain non ; aucun événement en cours → listes vides, `200`.
- Temps de réponse : mesurer 20 appels sur le jeu de démonstration local et noter p95 dans la note (NFR-005 ≤ 1 s) ;
  `EXPLAIN` des requêtes lourdes dans la note si p95 > 300 ms.
- Rôles : `ORGANIZER_ADMIN` et `PLATFORM_ADMIN` → `403`.

## Points de sécurité

- Cloisonnement double (RLS + filtre). Aucune donnée personnelle au-delà du téléphone masqué. Aucun calcul
  d'argent hors SQL (sommes en `numeric`/`bigint`, jamais en flottant).

## Definition of Done

- Tests du lot verts (`npx jest test/integration/operator-console test/integration/end-to-end/operator-console-isolation.spec.ts test/unit/operator-console --runInBand`) ;
  matrice `x-roles` : seules restent « non servies » les 3 opérations de WP04/WP05 ; `typecheck` à 0.

## Ce que le relecteur doit casser

- Une réponse de A contenant une donnée de B ; un `403` au lieu de `404` pour un autre prestataire.
- Un achat compté le mauvais jour ; un terminal suspendu compté en ligne ; un montant en flottant.
- Un champ personnel en trop dans `to_refund` ; un mode autre que `NONE` rendu en production.
