---
work_package_id: WP05
title: Vendeurs pour l'organisateur (lecture, DRIFT-2)
dependencies: [WP06]
requirement_refs:
- FR-021
- FR-020
- NFR-005
- C-002
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 881e36a57219dd403ab22f16e7973eb7bc31eafa
created_at: '2026-12-16T10:04:30.061672+00:00'
subtasks: [T018, T019, T020, T021, T022]
phase: Phase 3 - Écrans
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/features/vendors/
create_intent: [apps/api/test/unit/contracts/audit-au-vendors-strip.ts, apps/back-office/src/features/vendors/vendor-detail.tsx, apps/back-office/test/ui/vendors/vendors-organizer.test.tsx]
execution_mode: code_change
model: sonnet
owned_files: [packages/contracts/openapi.yaml, packages/contracts/generated/**, packages/contracts/dart/**, tools/contract-stability/contract-baseline.json, tools/contract-stability/x-roles/roles.json, tools/contract-stability/check.test.mjs, apps/back-office/src/generated/operation-roles.ts, apps/api/src/vendors/vendors.controller.ts, apps/api/src/vendors/vendors.service.ts, apps/api/test/unit/contracts/**, apps/api/test/integration/end-to-end/x-roles-cases/vendors.cases.ts, apps/api/test/integration/vendors/vendors.spec.ts, apps/back-office/src/features/vendors/**, 'apps/back-office/src/app/[locale]/(staff)/vendors/**', apps/back-office/test/ui/vendors/**]
role: implementer
tags: []
---
# Work Package Prompt: WP05 : Vendeurs pour l'organisateur (lecture, DRIFT-2)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A5, §2.3, §3 (ligne « Vendeurs de l'organisateur ») ; `<M>/contracts/x-roles-vendors.md` (fait
  foi pour le contrat) ; `<M>/research.md` R-07 ; `<M>/spec.md` FR-021, FR-020, récit 5, C-002, NFR-005.
- ADR-377 et OP-N348 (`docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`) : écart accepté, borne attendue.
- Contrat : `packages/contracts/openapi.yaml` (`listVendors`, `getVendor`, `createVendor`) ;
  `tools/contract-stability/` (`check.mjs`, `contract-baseline.json`, `x-roles/roles.json`, `x-roles/apply.mjs`,
  `check.test.mjs`) ; `apps/api/test/unit/contracts/` (bandes `*-strip.ts` et tests qui les enchaînent, dont
  `mission-e-contract.spec.ts`).
- API : `apps/api/src/vendors/vendors.controller.ts` (`VENDOR_READERS`), `vendors.service.ts` (borne de `createVendor`
  pour l'`ORGANIZER_ADMIN`) ; tests `x-roles-cases/vendors.cases.ts`, `integration/vendors/vendors.spec.ts`.
- Back-office : `src/features/vendors/` (`vendors-screen.tsx`, `pin-dialog.tsx`), `src/app/[locale]/(staff)/vendors/page.tsx`,
  `src/features/staff/user-detail.tsx` (modèle de fiche), `test/ui/vendors/`.

## Objective

L'`ORGANIZER_ADMIN` liste et ouvre les vendeurs des commerçants **internes** de son organisateur, depuis son menu, et
rien de plus (FR-021, décision du porteur du 15/12/2026). Le détail d'un vendeur s'ouvre aussi pour les autres rôles
lecteurs (FR-020, `getVendor`). Seul changement de contrat de la mission.

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP06. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T018 — Contrat et fichiers dérivés

- `x-roles` de `listVendors` et `getVendor` : `[OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; descriptions
  complétées par la borne (commerçant interne de son organisateur, sinon `404`). Rien d'autre.
- `x-roles/roles.json` (ordre canonique, `apply.mjs`), `contract-baseline.json` (ajout rétrocompatible : entrée admise,
  empreinte), `check.test.mjs` (nombre de différences admises + 2, avec commentaire ADR-377).
- Types : `npm run generate` puis `npm run check -w @cashless/contracts` (TypeScript et Dart) ; `operation-roles.ts` du
  back-office régénéré par son script (`gen:roles`). Jamais à la main.
- Bande de contrat : `apps/api/test/unit/contracts/audit-au-vendors-strip.ts` (rend les `x-roles` d'avant) ;
  ajoute-la aux chaînes des tests qui comparent au contrat d'une mission antérieure (au moins
  `mission-e-contract.spec.ts`, et ceux qui enchaînent déjà `withoutAuditAu1/3/4`). Tous verts.

### T019 — Borne de l'API

- `VENDOR_READERS` gagne `ORGANIZER_ADMIN`. Pour lui, `listVendors` et `getVendor` appliquent **la même** borne que
  `createVendor` (commerçant dont `party.parent_id` est l'organisateur de sa portée) ; sinon `404` **identique** à
  l'inexistant (même corps, même chemin de code). Ne recopie pas la règle : factorise avec `createVendor`.

### T020 — Tests de l'API

- `x-roles-cases/vendors.cases.ts` : cas `ORGANIZER_ADMIN` pour les deux opérations (la matrice `x-roles` l'exige).
- `vendors.spec.ts` : commerçant interne → `200` ; commerçant externe, commerçant d'un autre organisateur, autre
  prestataire, vendeur inexistant → `404` au corps identique ; `MERCHANT_ADMIN` et `OPERATOR_ADMIN` inchangés.

### T021 — Écran du back-office

- Profil ORG : la route `vendors` montre un choix du commerçant interne (liste des commerçants de l'organisateur déjà
  lue par l'écran des commerçants) puis ses vendeurs ; lecture seule pour l'organisateur **sauf** les actions qu'il a
  déjà (PIN, statut, déblocage : `operation-roles.ts` décide).
- `vendor-detail.tsx` : fiche d'un vendeur (`getVendor`) ouverte depuis la liste, pour tout rôle lecteur ; `404` affiche
  « Vendeur introuvable » quelle que soit la cause. Aucun PIN ni code affiché.
- Note pour WP07 : écran, route `vendors`, profil ORG, thème Personnes.

### T022 — Tests d'interface et textes

- `vendors-organizer.test.tsx` : liste, fiche, vide, chargement, erreur, `404`, lecture seule ; les textes nouveaux en
  fr, en, es, it, pt.

## Points de sécurité du lot

- Écart accepté : ADR-377, OP-N348. Le test de T020 échoue si la lecture s'étend à un commerçant externe ou à un autre
  organisateur. Aucun autre changement de contrat (C-002).
- Fichiers à faire relire par une personne : `openapi.yaml`, `roles.json`, `contract-baseline.json`,
  `vendors.controller.ts`, `vendors.service.ts`.

## Ce que le relecteur doit tenter de casser

Un vendeur d'un commerçant externe ou d'un autre organisateur lu ; un `404` qui diffère ; un `x-roles` modifié ailleurs ;
un fichier généré modifié à la main ; une bande de contrat absente d'une chaîne (test rouge ailleurs) ; une action
d'écriture offerte à l'organisateur au-delà d'`operation-roles.ts` ; un PIN affiché.

## Definition of Done

- T018 à T022 faits ; `node tools/contract-stability/check.mjs`, `node --test tools/contract-stability/*.test.mjs
  tools/contract-stability/x-roles/x-roles.test.mjs`, `npm run check -w @cashless/contracts`, tests ciblés de l'API et
  du back-office verts ; `apps/api/test/unit/contracts` entier vert.
- Mutation vérifiée : borne retirée pour l'`ORGANIZER_ADMIN` → `vendors.spec.ts` rouge.
- Commit `feat(WP05): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
