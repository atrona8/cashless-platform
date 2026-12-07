---
work_package_id: WP01
title: Relais étendu et borné
dependencies: []
requirement_refs:
- FR-013
- NFR-001
- NFR-003
- C-001
- C-004
- C-006
- SC-003
planning_base_branch: feat/back-office-prestataire
merge_target_branch: feat/back-office-prestataire
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-prestataire. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-prestataire unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-prestataire-plateforme-01M96BW6
base_commit: 63d39c02e53d29dcd7be11180949dbf43e27006b
created_at: '2026-12-06T19:22:25.178823+00:00'
subtasks: [T001, T002, T003, T004]
phase: Phase 1 - Relais
agent: claude
history:
- timestamp: '2026-12-06T20:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent:
- apps/back-office/test/server/bff/validate-int.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/server/bff/validate.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/test/server/bff/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Relais étendu et borné

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14d/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-prestataire-plateforme-01M96BW6/interfaces.md` §0 et §1 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/contracts/bff-operations.md` (les 23 opérations : méthode, chemin, paramètres, corps) ;
  `kitty-specs/back-office-prestataire-plateforme-01M96BW6/research.md` R-01, R-02 ; `kitty-specs/back-office-prestataire-plateforme-01M96BW6/spec.md` : FR-013, NFR-001, NFR-003, C-001, C-004 ;
- code : `apps/back-office/src/server/bff/{operations,validate,write-guard}.ts`, `apps/back-office/src/lib/api/types.ts`,
  `apps/back-office/test/server/bff/*.test.ts` ; `packages/contracts/openapi.yaml` (vérifier chaque chemin, paramètre `TagKeyIndex`).

## Branch Strategy

- Planification et fusion : `feat/back-office-prestataire`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14d/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-prestataire-plateforme-01M96BW6`.

## Objective

Ouvrir dans le relais du back-office les 22 opérations de la mission, **et rien d'autre**. Le relais est une liste fermée,
la seule porte du navigateur vers l'API ; il ne juge d'aucun droit (l'API juge). Ce lot est le socle de tous les autres.

## Subtask T001 — 22 opérations

- Ajoute à `BFF_OPERATIONS` les opérations de `bff-operations.md` sauf `listOrganizers` (déjà là). Lectures : `method:
  'GET'`, `path` sans `/v1`, `pathParams` (noms exacts du contrat : `operator_id`, `contract_id`, `organizer_id`,
  `profile_id`, `key_index`), `query` limité aux paramètres de requête du contrat (`cursor`, `limit`, `country_code`
  pour `listJurisdictionProfiles`). Écritures : assistant `post(path, pathParams, body)`, corps `'none'` pour
  `requestDekRotation` et `requestTagKeyRetirement`, `'json'` ailleurs.
- Mets à jour le commentaire d'en-tête (« 73 opérations »).

## Subtask T002 — Entier strict

- `BffOperation.intParams?: Record<string, { min: number; max: number }>` ; `getTagKey`, `requestDekRotation`,
  `requestTagKeyRetirement` déclarent `key_index` (0 à 65535). `validate.ts` : pour un nom de `intParams`, la valeur
  doit satisfaire `/^(0|[1-9][0-9]{0,4})$/` puis `min <= n <= max` ; sinon 404 comme une valeur invalide aujourd'hui.
  Les autres paramètres gardent la règle UUID ou `enumParams`.

## Subtask T003 — Liste navigateur

- `BffOperationId` (`apps/back-office/src/lib/api/types.ts`) reçoit les mêmes 22 noms ; commentaire « 73 ». Le compilateur vérifie
  chaque nom contre `operations` du contrat.

## Subtask T004 — Tests

- `operations-list.test.ts`, `operations-contract.test.ts` : bornes 51 → **73** ; la liste attendue des 22 ajouts est
  écrite **en dur** (nom, méthode, chemin) ; toute entrée `POST` est une écriture sous garde (sauf la recherche
  existante) ; chaque chemin et paramètre existe au contrat (le test existant le fait : étends-le).
- `validate-int.test.ts` (nouveau) : `0` et `65535` acceptés ; `65536`, `-1`, `+1`, `01`, `1e3`, `" 1"`, `1.0`, `abc`,
  `""` refusés ; un paramètre non déclaré entier reste UUID.
- **Contrôle positif** : retire une opération de la liste en dur ou ajoute une opération fictive : le test échoue ;
  rétablis.

## Points de sécurité

- Élargissement **nécessaire et borné** du relais (accepté par le porteur, PROMPTS 14d) : aucune opération hors
  `bff-operations.md`, aucun `x-roles` relu ni assoupli côté relais, aucune garde d'écriture retirée.
- **À faire relire par une personne** : `operations.ts`, `validate.ts` (règle 4) ; dis-le dans la note.

## Definition of Done

- `npx jest test/server --selectProjects server --runInBand` vert dans `apps/back-office` ; typecheck, eslint, prettier propres.
- Note : opérations ajoutées (liste), contrôle positif fait.

## Ce que le relecteur doit casser

- Une opération en plus ou en moins par rapport à `bff-operations.md` ; un chemin qui diffère du contrat.
- Une écriture sans `idempotent`/`write` ; un corps `json` sur rotation ou retrait.
- `key_index` accepté avec un signe, un zéro de tête, un espace, une notation décimale.
