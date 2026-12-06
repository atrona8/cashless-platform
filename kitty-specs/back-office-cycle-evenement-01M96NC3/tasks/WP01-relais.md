---
work_package_id: WP01
title: Relais étendu de 14 opérations
dependencies: []
requirement_refs:
- C-001
- C-002
- FR-013
- NFR-001
planning_base_branch: feat/back-office-evenement
merge_target_branch: feat/back-office-evenement
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-evenement. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-evenement unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-cycle-evenement-01M96NC3
base_commit: 11455d05595486acff4bb7b21ea601d4f6d35ab8
created_at: '2026-12-06T22:27:27.883994+00:00'
subtasks: [T001, T002, T003, T004]
phase: Phase 1 - Relais
agent: claude
history:
- timestamp: '2026-12-06T22:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent:
- apps/back-office/test/server/bff/upstream-method.test.ts
- apps/back-office/test/server/bff/contract-match.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/server/bff/validate.ts
- apps/back-office/src/server/api-client.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/test/server/bff/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Relais étendu de 14 opérations

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14e/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-cycle-evenement-01M96NC3/interfaces.md` §0 et §1 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/contracts/bff-operations.md` (méthode, chemin, rôles, réponses) ;
  `kitty-specs/back-office-cycle-evenement-01M96NC3/research.md` R1 ; `kitty-specs/back-office-cycle-evenement-01M96NC3/spec.md` : FR-013, NFR-001, C-001, C-002 ;
- code : `apps/back-office/src/server/bff/{operations,validate,write-guard}.ts`, `apps/back-office/src/server/api-client.ts`,
  `apps/back-office/src/app/api/bff/[operation]/route.ts` (lecture seule), `apps/back-office/src/lib/api/types.ts`,
  `apps/back-office/test/server/bff/*.test.ts` ; `packages/contracts/openapi.yaml` (vérifier chaque chemin, paramètre
  et méthode ; énumération `ClosingStep`).

## Branch Strategy

- Planification et fusion : `feat/back-office-evenement`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14e/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-cycle-evenement-01M96NC3`.

## Objective

Ouvrir dans le relais du back-office les 14 opérations de la mission, **et rien d'autre** (73 → 87). Le relais est une
liste fermée, la seule porte du navigateur vers l'API ; il ne juge d'aucun droit (l'API juge). Ce lot est le socle de
tous les autres.

## Subtask T001 — 14 opérations

- Ajoute à `BFF_OPERATIONS` les opérations de `bff-operations.md`. Lectures (`getEventStatusConditions`,
  `listEventClosingSteps`, `previewEventClosingStep`, `getEventOfflineRisk`, `getEventOfflinePolicy`,
  `getDeviceOfflinePolicy`, `getMerchant`, `listUsers`) : `method: 'GET'`, `path` sans `/v1`, `pathParams` aux noms
  exacts du contrat (`operator_id`, `event_id`, `device_id`, `merchant_id`, `step`), `query` limité aux paramètres du
  contrat (`cursor`, `limit` pour `listUsers`).
- Écritures (`createEvent`, `updateEvent`, `transitionEventStatus`, `executeEventClosingStep`, `setEventOfflinePolicy`,
  `setDeviceOfflinePolicy`) : assistant `post(path, pathParams, body)`, donc `write` et `idempotent`.
  `executeEventClosingStep` : lis le contrat pour savoir s'il a un corps ; sinon `body: 'none'`.
- Mets à jour le commentaire d'en-tête (« 87 opérations »).

## Subtask T002 — `PATCH`/`PUT` en amont, `step` énuméré

- `BffOperation.upstream?: 'PATCH' | 'PUT'` ; `updateEvent` → `PATCH`, `setEventOfflinePolicy` et
  `setDeviceOfflinePolicy` → `PUT`, tous avec `method: 'POST'` (interfaces §1). `api-client.ts` : `method: op.upstream ??
  op.method`. **Ne touche pas** à `route.ts` : le relais n'expose que `GET` et `POST`.
- `step` : `enumParams: { step: [...six valeurs de ClosingStep] }` pour `previewEventClosingStep` et
  `executeEventClosingStep`. Les six valeurs sont celles du contrat, recopiées en dur et vérifiées par T004.

## Subtask T003 — Liste navigateur

- `BffOperationId` (`apps/back-office/src/lib/api/types.ts`) reçoit les mêmes 14 noms ; commentaire « 87 ». Le compilateur
  vérifie chaque nom contre `operations` du contrat.

## Subtask T004 — Tests et vérification par script

- `operations-list.test.ts`, `operations-contract.test.ts` : bornes 73 → **87** ; la liste des 14 ajouts est écrite
  **en dur** (nom, méthode amont, chemin) ; toute écriture est sous garde (`write` et `idempotent`).
- `contract-match.test.ts` (nouveau) : lit `packages/contracts/openapi.yaml` (comme le test existant) et vérifie, pour les
  14 ajouts, chemin, méthode amont, paramètres de chemin, paramètres de requête et énumération `step` (égalité exacte
  avec `ClosingStep`).
- `upstream-method.test.ts` (nouveau) : `fetch` simulé ; la méthode envoyée à l'API est `PATCH` ou `PUT` pour les trois
  opérations et `POST` ailleurs ; une requête `PATCH`/`PUT` du navigateur vers le relais n'est pas servie ; `step` hors
  énumération (`BREAKAGE2`, vide, minuscule) → 400/404 sans appel amont. **Ajoute** : `route.ts`
  (`apps/back-office/src/app/api/bff/[operation]/route.ts`, lu sans être modifié) **n'exporte ni `PATCH` ni `PUT`**
  (vérifier la liste de ses exports) ; un test échoue si l'un des deux apparaît.
- **Contrôle positif** : retire une opération de la liste en dur ou ajoute une opération fictive : un test échoue ;
  rétablis.

## Points de sécurité

- Élargissement **nécessaire et borné** du relais (DM `01M96Q6DP6BM1B8CWQP53D31DD`, décision du porteur du 06/12/2026 ;
  plan IC-01 et `research.md` R7) : aucune opération hors
  `bff-operations.md`, aucun `x-roles` relu ni assoupli, aucune garde d'écriture retirée, aucune route `PATCH`/`PUT`.
- **À faire relire par une personne** : `operations.ts`, `validate.ts` et surtout `api-client.ts` (transmission
  `upstream`) ; dis-le dans la note.

## Definition of Done

- `npx jest test/server --selectProjects server --runInBand` vert dans `apps/back-office` ; typecheck, eslint, prettier
  propres.
- Note : opérations ajoutées (liste), contrôle positif fait, fichier hors carte ajouté (`api-client.ts`).

## Ce que le relecteur doit casser

- Une opération en plus ou en moins par rapport à `bff-operations.md` ; un chemin ou une méthode amont qui diffère du
  contrat.
- Une écriture sans `idempotent`/`write` ; un `step` hors énumération qui passe ; une route `PATCH`/`PUT` exposée.
- Une entrée existante modifiée (diff de la liste actuelle).
