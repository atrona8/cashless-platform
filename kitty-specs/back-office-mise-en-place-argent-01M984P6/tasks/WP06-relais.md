---
work_package_id: WP06
title: Relais étendu de 31 opérations
dependencies: [WP01]
requirement_refs:
- C-005
- NFR-001
- NFR-002
- NFR-004
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: f9a9f102c7922b2783f008f6ac3b1f3c0f3e456c
created_at: '2026-12-07T13:10:17.449812+00:00'
subtasks: [T026, T027, T028, T029]
phase: Phase 3 - Relais
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent:
- apps/back-office/test/server/bff/no-secret-body-log.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/bff/**
- apps/back-office/src/server/api-client.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/test/server/bff/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Relais étendu de 31 opérations

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0 (et le §0 de `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` auquel il renvoie), §6 ou §7 selon le lot, §9 ;
- `kitty-specs/back-office-mise-en-place-argent-01M984P6/contracts/bff-operations.md` (fait foi : liste exacte), `kitty-specs/back-office-mise-en-place-argent-01M984P6/contracts/api-additions.md` ;
- code : `apps/back-office/src/server/bff/{operations,validate,log,write-guard}.ts`, `apps/back-office/src/server/api-client.ts` (propriété
  `upstream`), `apps/back-office/src/app/api/bff/[op]/route.ts` (ou le chemin réel du relais), `apps/back-office/src/lib/api/types.ts` ;
- tests : `apps/back-office/test/server/bff/operations-list.test.ts` (borne 88), `operations-contract.test.ts`,
  `upstream-method.test.ts`, `contract-match` s'il existe ;
- `apps/back-office/src/features/finance/csv-download.tsx` (exports CSV).

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Ajouter au relais du back-office, liste fermée, les 26 opérations existantes et les 5 nouvelles de
`contracts/bff-operations.md`, et prouver qu'aucun corps portant un secret n'est journalisé.

## Subtask T026 — Opérations existantes

- Entrées de `operations.ts` pour les 26 opérations (méthode et chemin du contrat, sans `/v1`), paramètres de chemin
  validés comme les existants (`uuid` ; `party_kind` contre l'énumération du contrat). Lectures et écritures déclarées
  comme les voisines ; aucune n'est `PATCH`/`PUT` (vérifier au contrat).
- `exportPayoutBatch` et `exportAccounting` : réponse possiblement non JSON ; suivre le traitement déjà fait pour
  l'export existant (`exportAccounting` est déjà au relais : copier son entrée pour `exportPayoutBatch`).
- `types.ts` (liste navigateur `BffOperationId`) alignée.

## Subtask T027 — Opérations nouvelles

- `getOperatorDashboard`, `getOperatorAppLedger`, `getOperatorEmailSettings` (lectures), `setOperatorEmailSettings`
  (`method: 'POST'`, `upstream: 'PUT'`), `sendOperatorTestEmail` (`POST`). Types depuis `@cashless/contracts`
  régénéré par WP01. `route.ts` n'exporte toujours ni `PUT` ni `PATCH` (test existant).

## Subtask T028 — Journal sans corps

- Vérifier `log.ts` : aucun corps de requête ni de réponse journalisé, pour toute opération. Test nouveau
  `no-secret-body-log.test.ts` : appels simulés à `createDeviceEnrollmentCode` (réponse avec `code`), `setVendorPin`
  (corps avec `pin`), `setOperatorEmailSettings` (corps avec `password`) ; journal capturé ; aucune de ces valeurs n'y
  figure, ni dans les erreurs relayées (`4xx` avec `violations` reprenant la saisie : vérifier).
- Si le relais journalise un corps quelque part, le retirer (renforcement) et le noter.

## Subtask T029 — Tests

- Borne de `operations-list.test.ts` 88 → 119, liste en dur complétée ; correspondance au contrat (méthode, chemin,
  en-tête d'idempotence pour les écritures) pour les 31 ; `upstream-method.test.ts` : `setOperatorEmailSettings`
  transmis en `PUT`, les autres en leur méthode.
- **Contrôle positif** : ajouter une 120e opération fictive fait échouer la borne.

## Definition of Done

- `cd apps/back-office && npx jest test/server --selectProjects server --runInBand` vert ; typecheck, eslint, prettier.
- Note : opérations ajoutées (31), traitement des exports CSV.

## Ce que le relecteur doit casser

- Une opération hors de la liste ; une méthode ou un chemin différent du contrat ; un paramètre non validé.
- Un corps de secret dans un journal ; une route `PUT` exportée ; une écriture sans garde d'origine ni d'idempotence.
