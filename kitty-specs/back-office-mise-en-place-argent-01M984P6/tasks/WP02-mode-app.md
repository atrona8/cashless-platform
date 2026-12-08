---
work_package_id: WP02
title: Réglage customer_app_mode
dependencies: []
requirement_refs:
- FR-013
- C-002
- C-003
planning_base_branch: feat/back-office-mise-en-place
merge_target_branch: feat/back-office-mise-en-place
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-mise-en-place. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-mise-en-place unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-mise-en-place-argent-01M984P6
base_commit: 9077bfb3e6ac510b8ceff79e5536956fefa14fa6
created_at: '2026-12-07T12:44:06.516400+00:00'
subtasks: [T006, T007, T008, T009]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-07T13:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/configuration/
create_intent:
- apps/api/src/configuration/customer-app-mode.ts
- apps/api/test/unit/configuration/customer-app-mode.spec.ts
- apps/api/test/integration/configuration/customer-app-mode.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/configuration/settings-catalog.ts
- apps/api/src/configuration/customer-app-mode.ts
- apps/api/src/configuration/bounds-validator.ts
- apps/api/test/unit/configuration/customer-app-mode.spec.ts
- apps/api/test/integration/configuration/customer-app-mode.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Réglage customer_app_mode

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14f/fiche-implementation.md`, ce prompt, puis seulement :

- `kitty-specs/back-office-mise-en-place-argent-01M984P6/interfaces.md` §0.7, §0.8, §2 (fait foi) ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/research.md` R3 ; `kitty-specs/back-office-mise-en-place-argent-01M984P6/data-model.md` §4 ;
- `docs/SPECIFICATION-2.0-CIBLE.md` : la ligne `customer_app_mode` du tableau du §17 (environ ligne 348) et §6.5 ;
- code : `apps/api/src/configuration/settings-catalog.ts`, `bounds-validator.ts`, `cascade.service.ts`,
  `sql-config-resolver.ts`, `jurisdiction.service.ts` (lecture de `jurisdiction_profile.rules`) ; le drapeau
  `production` de `apps/api/src/config/config.ts` ;
- tests voisins : `apps/api/test/unit/configuration/`, `apps/api/test/integration/configuration/cascade.spec.ts`.

## Branch Strategy

- Planification et fusion : `feat/back-office-mise-en-place`. Worktree alloué par lane (`lanes.json`). Dépendances : `bash docs/passation-bo14f/scripts/merge-deps.sh <lettre>` depuis la racine, puis `npm ci --prefer-offline --no-audit --no-fund` une fois.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-mise-en-place-argent-01M984P6`.

## Objective

Ajouter le réglage `customer_app_mode` du prestataire (niveau `OPERATOR`) au catalogue des réglages, avec son plafond
par pays et le refus de toute valeur autre que `NONE` en production (OP-B3). Décision du porteur DM
`01M985VWF4Z94YNTKVV65W04TC` (part de la mission H avancée). **Aucun usage ne lit le mode** : les contrôles
`APP_USE_NOT_ALLOWED` restent à H.

## Subtask T006 — Clé au catalogue

- Entrée de `interfaces.md` §2 dans `settings-catalog.ts`, constante `CUSTOMER_APP_MODES` exportée, type
  `CustomerAppMode`. Vérifier que le test « catalogue et schéma » (`cascade.spec.ts`) n'exige pas de colonne pour une
  clé `SETTINGS` ; sinon l'adapter sans affaiblir la comparaison des colonnes.
- La clé doit apparaître dans la configuration résolue du niveau prestataire (lecture par `listOperatorConfigVersions`
  et le résolveur) avec le défaut `NONE`.

## Subtask T007 — Plafond et valeur effective

- `customer-app-mode.ts` : `allowedAppModes(rules)` et `effectiveAppMode(chosen, allowed, production)` exactement
  comme §2 (fonctions pures, testées). `APP_WALLET` n'est jamais déduit d'un plafond qui ne le liste pas.

## Subtask T008 — Refus en production

- `assertAppModeWritable(value, production)` branché dans la validation de `createOperatorConfigVersion` (dans
  `bounds-validator.ts` si la validation y passe avec le contexte ; sinon au point d'appel du service : retouche hors
  carte admise, §9 bis). `422 VALIDATION_FAILED`, `violations[0] = {field: 'settings.customer_app_mode', code:
  'APP_MODE_NOT_ALLOWED_IN_PRODUCTION'}` (forme exacte des `violations` existantes).
- Hors production, valeur inconnue → `422` par la validation d'enum existante.

## Subtask T009 — Tests

- Unitaires : `allowedAppModes` (absent, vide, mal formé, valeurs inconnues ignorées, liste valide) ;
  `effectiveAppMode` (tableau de cas : chaque choix × plafonds `NONE`, `MEDIA_TOPUP`, `MEDIA_TOPUP_QR`, `APP_WALLET` seul,
  production) ; `assertAppModeWritable`.
- Intégration : `createOperatorConfigVersion` avec `customer_app_mode: 'MEDIA_TOPUP'` → `201` hors production ;
  `422` avec le code ci-dessus quand la configuration est en production (même technique que les tests de production
  existants) ; valeur inconnue → `422` ; défaut résolu `NONE`.
- **Contrôle positif** : retire le refus en production ; le test d'intégration doit échouer.

## Points de sécurité

- Règle 2 et OP-B3 : en production, `NONE` seul, écrit comme effectif. Ne pas lire le mode ailleurs.

## Definition of Done

- `npx jest test/unit/configuration test/integration/configuration --runInBand` (depuis `apps/api`) vert ;
  `typecheck` de l'API à 0 ; eslint et prettier propres sur les fichiers du lot.

## Ce que le relecteur doit casser

- Une valeur ≠ `NONE` acceptée en production ; un défaut autre que `NONE`.
- `APP_WALLET` rendu effectif sans être listé dans le plafond.
- Un test de la cascade affaibli ; une lecture du mode ajoutée hors de ce lot.
