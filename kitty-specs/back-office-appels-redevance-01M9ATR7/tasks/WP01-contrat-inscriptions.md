---
work_package_id: WP01
title: Contrat, inscriptions, relais, modules vides, consignation
dependencies: []
requirement_refs:
- FR-019
- C-001
- C-004
planning_base_branch: feat/back-office-appels-redevance
merge_target_branch: feat/back-office-appels-redevance
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-appels-redevance. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-appels-redevance unless the human explicitly redirects the landing branch.
subtasks: [T001, T002, T003, T004, T005, T006]
phase: Phase 1 - Fondation
agent: claude
history:
- timestamp: '2026-12-08T15:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/back-office/test/server/bff/added-14i.ts
- apps/api/src/stand-calls/stand-calls.module.ts
- apps/api/src/royalty/royalty.module.ts
- apps/api/src/platform/closed-days/closed-days.module.ts
- apps/api/test/support/mission-14i-operations.ts
- apps/api/test/unit/contracts/mission-14i-strip.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/stand-calls.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/royalty.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/closed-days.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- apps/back-office/src/generated/operation-roles.ts
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/test/server/bff/operations-*.test.ts
- apps/back-office/test/server/bff/added-14i.ts
- apps/api/src/app.module.ts
- apps/api/src/stand-calls/stand-calls.module.ts
- apps/api/src/royalty/royalty.module.ts
- apps/api/src/platform/closed-days/closed-days.module.ts
- apps/api/src/audit/audit.service.ts
- apps/api/test/support/mission-14i-operations.ts
- apps/api/test/unit/contracts/mission-14i-strip.ts
- apps/api/test/unit/contracts/**
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/registry.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/stand-calls.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/royalty.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/closed-days.cases.ts
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
- PRD.md
role: implementer
tags: []
---
# Work Package Prompt: WP01 — Contrat, inscriptions, relais, modules vides, consignation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14i/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-appels-redevance-01M9ATR7`), ce prompt, puis seulement :

- `<M>/contracts/api-additions.md`, `<M>/data-model.md` (actions d'audit), `<M>/research.md` (R-01 à R-06) ;
- dans `openapi.yaml` : `/device/config` (sécurité du terminal), `/vendor-sessions/current`, une écriture du personnel
  idempotente récente (`/operators/{operator_id}/email-settings`), une page (`VendorPage`), `ProblemCode`, le montant
  des versements ;
- le lot WP01 de la 14h pour la mécanique : `kitty-specs/back-office-ajouts-contrat-01M99TK8/tasks/WP01-contrat-inscriptions.md`
  (base de stabilité, `apply.mjs`, aide de retrait, compte du relais) ;
- `apps/api/test/support/mission-14h-operations.ts`, `apps/api/test/unit/contracts/mission-14h-strip.ts`,
  `backoffice-isolation-cases/registry.ts` et un `*.cases.ts` voisin.

## Branch Strategy

Planification et fusion : `feat/back-office-appels-redevance`. Aucune dépendance. Commande :
`LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-appels-redevance-01M9ATR7`.

## Objective

Tout ce qui est partagé, en un seul lot : le contrat et ses inscriptions, les types, le relais du back-office, les
modules API vides, les actions d'audit, les listes d'exclusion des balayages et la consignation (ADR-328, points
ouverts, report). Les autres lots n'ont ensuite qu'à remplir leur dossier.

## Subtask T001 — Contrat

- 19 chemins, schémas et énumérations de `interfaces-lots.md` §1, descriptions en français ; `x-roles` puis
  `node tools/contract-stability/x-roles/apply.mjs` pour l'ordre des clés ; `roles.json` (19 entrées, `source` =
  fichier:ligne du futur contrôleur, `note` citant ADR-328 pour `takeStandCall`, `closeStandCall`,
  `setRoyaltyContestDelay`).
- Base de stabilité : `admitted_additions` (pointeurs + sha256) et la ligne `Décision du porteur : 08/12/2026 ADR-328`
  dans `docs/DECISIONS_ADR.md` ; `node tools/contract-stability/check.mjs`, `check-baseline-decision.mjs` et les
  `node --test` de la fiche.

## Subtask T002 — Types générés

- Régénérer `packages/contracts/generated/**` (TS et Dart, scripts existants du paquet) et
  `npm run gen:roles -w @cashless/back-office` ; `--check` à 0.

## Subtask T003 — Relais du back-office

- 16 opérations du personnel dans `operations.ts` (`get`/`post`, `write: true`, `idempotent`, `body`) et
  `types.ts` (`BffOperationId`) ; compte 123 → 139 dans les en-têtes et les tests `operations-*.test.ts` ; liste `added-14i.ts` (motif `added-14h.ts`). Les 3 `DEVICE` exclues.

## Subtask T004 — API : modules vides, audit

- Trois modules vides (classe `@Module({})`) enregistrés dans `app.module.ts` ; les lots WP03 à WP05 y ajoutent
  contrôleurs et services. `AuditAction` : les 11 actions de `data-model.md`.

## Subtask T005 — Balayages

- `mission-14i-operations.ts` (19 opérations) et `mission-14i-strip.ts` (retrait pour les tests de contrat figés,
  motif 14h) ; brancher dans les balayages qui lisent `MISSION_14H_OPERATIONS` (liste dans la fiche de recherche :
  `backoffice-isolation.spec.ts`, `x-roles-matrix.spec.ts`, `operator-console-isolation*`, `media-`, `configuration-`,
  `payment-isolation`). Trois fichiers de cas vides (`export const cases = []`) enregistrés dans `registry.ts`.
  Le balayage doit passer : opérations nouvelles exclues tant que leur lot n'a pas rempli ses cas.

## Subtask T006 — Consignation

- `docs/DECISIONS_ADR.md` : ADR-328 (élargissements : écriture du superviseur et nom au terminal ; droit plateforme
  sur le délai ; redevance sans écriture et rapprochement en F ; écart avec ADR-297 ; naissance au `CLOSED` ; refus si
  événement `CLOSED`, renforcement). `docs/POINTS_OUVERTS.md` : OP-N suivants — rapprochement redevance/`payout` en
  mission F (risque de double paiement) ; `platform_fee_mode` ignoré par la clôture (`INVOICED`) ; délai de 15 jours
  provisoire ; relecture humaine des fichiers de droits de la 14i. `PRD.md` : puce de la mission F complétée
  (rapprochement de la redevance), sans toucher aux autres puces.

## Definition of Done

- Contrat, `x-roles`, base de stabilité : vérifs à 0 ; typecheck API et back-office à 0 ; `npx jest` de l'API sur
  `test/unit/contracts` et le test du relais du back-office verts ; balayages lancés par l'orchestrateur.
