---
work_package_id: WP01
title: Contrat, relais et registres partagés
dependencies: []
requirement_refs:
- C-001
- C-002
- NFR-004
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: 87790f13ddeea515d75b24a1a5008d8cfd84166d
created_at: '2026-12-10T03:32:09.952562+00:00'
subtasks: [T001, T002, T003, T004, T005, T006, T007]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/contracts/
create_intent:
- apps/api/test/support/mission-14m-operations.ts
- apps/api/test/unit/contracts/mission-14m-strip.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/contracts/openapi.yaml
- packages/contracts/generated/**
- packages/contracts/dart/**
- tools/contract-stability/contract-baseline.json
- tools/contract-stability/x-roles/roles.json
- apps/back-office/src/generated/**
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/test/server/bff/operations*.test.ts
- apps/api/test/unit/contracts/**
- apps/api/test/support/mission-14m-operations.ts
- apps/api/test/integration/end-to-end/media-isolation.spec.ts
- apps/api/test/integration/end-to-end/topup-isolation.spec.ts
- apps/api/test/integration/end-to-end/payment-isolation.spec.ts
- apps/api/test/integration/end-to-end/configuration-isolation.spec.ts
- apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts
- apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts
- apps/api/src/http/language.ts
- apps/api/src/audit/audit.service.ts
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
- docs/DECISIONS_ADR.md
- docs/POINTS_OUVERTS.md
role: implementer
tags: []
---
# Work Package Prompt: WP01 — Contrat, relais et registres partagés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md` (source), `<M>/contracts/interfaces-lots.md` § 1 à § 3, § 6
- `<M>/plan.md` « Décisions du plan » et « Écarts de sécurité à consigner »
- mission 14k pour la forme : `apps/api/test/unit/contracts/mission-14k-strip.ts`, `apps/api/test/support/mission-14k-operations.ts`, ses lignes de `contract-baseline.json`, ADR-330, ADR-331, OP-N297 à N302
- `packages/contracts/openapi.yaml` : `createStandCall`, `listEventStandCalls`, `takeStandCall` (modèles), `requestWalletUnblock`, `listAuditEvents`, `createDeviceEnrollmentCode`, `getOperatorEmailSettings`

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP01 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : aucune.

## Objective

Contrat, relais et registres partagés : voir les sous-tâches ; exigences C-001, C-002, NFR-004.

## Subtasks

### T001 — Contrat

Écrire les 19 opérations de `contract-additions.md` (chemins, paramètres, corps, réponses, erreurs, `x-roles`,
`x-process: public`, sécurité terminal `deviceMtls + deviceToken + deviceSignature` pour les deux opérations `DEVICE`,
`Idempotency-Key` selon § 6 des interfaces, en-tête `X-Audit-Reason` requis sur `listOperatorAuditEvents`, réponse de
`resendCashierAccess` marquée `transient` comme `createDeviceEnrollmentCode`). Schémas : ceux de la fin de
`contract-additions.md`, pages `{data, has_more, next_cursor}` comme `VendorPage`. Modifier `requestWalletUnblock` :
`x-roles: [OPERATOR_ADMIN]`, description (deux administrateurs du prestataire, réauthentification), 401
`REAUTH_REQUIRED`. Vérifier les chemins contre les routes existantes (aucune collision) ; signaler tout écart.

### T002 — Stabilité et `x-roles`

`contract-baseline.json` : entrée 14m avec « Décision du porteur : 10/12/2026 ADR-332 » (contrôle
`check-baseline-decision.mjs`) ; c'est la première mission qui **modifie** un `x-roles` existant : l'écrire
explicitement. `roles.json` par `node tools/contract-stability/x-roles/apply.mjs`, puis `node
tools/contract-stability/check.mjs` (0 refusée).

### T003 — Générés

Types TS (`packages/contracts/generated/openapi.ts`) et Dart (commande du paquet), `npm run gen:roles -w
@cashless/back-office`, codes d'audit du back-office (script `gen-audit-codes`). Jest du back-office complet après
l'ajout (mémoire : un ajout au contrat casse des tests du relais).

### T004 — Relais BFF

`operations.ts` et `BffOperationId` : les 17 opérations du personnel (§ 3 des interfaces). `X-Audit-Reason` relayé pour
la seule `listOperatorAuditEvents` (test : refusé pour toute autre opération). `resendCashierAccess` : `write: true`,
réponse jamais mise en cache, jamais journalisée (test). Compte des opérations figé à jour (`operations-contract.test.ts`).

### T005 — Gardes de stabilité et balayages

`mission-14m-strip.ts` (retire les 19 ajouts, **restaure** `x-roles` et description de `requestWalletUnblock`),
branché avant la 14k dans tous les tests figés qui appliquent `withoutMission14k`. `mission-14m-operations.ts`
(§ 2 des interfaces). Exclusions dans `media-`, `topup-`, `payment-`, `configuration-isolation.spec.ts` ;
`backoffice-isolation.spec.ts` et `x-roles-matrix.spec.ts` : listes et gardes d'effectif (une route non servie est
sautée et nommée ; servie, son cas est exigé : les lots d'API déposent leurs cas). Lancer ces suites sur la base du
lot : vertes (routes non servies sautées).

### T006 — Codes, audit, garde OP-N277

`language.ts` : `SMS_SECRET_MISSING`, `SMS_ACCOUNT_NOT_TESTED` (fr, en ; `satisfies`). `AuditAction` : les 9 actions
du § 1. `consignation.spec.ts`, test OP-N277 : passer d'une égalité à « l'ensemble trouvé est inclus dans la liste
admise, et les contrôleurs existants y sont » ; liste admise = existante + contrôleurs prévus de la 14m (chemins
exacts à fixer ici et à écrire dans la fiche). Le test doit encore échouer sur un contrôleur non prévu (le prouver).

### T007 — ADR et points ouverts

ADR-332 à ADR-339 et OP-N303 à OP-N312 selon le tableau « Écarts de sécurité à consigner » du plan : pour chacun,
risque, raison, mission qui le lève, condition de levée, test de borne (chemin prévu). ADR-335 modifie ADR-306 (SMS),
ADR-336 modifie ADR-288 (compte réglé par la plateforme). Inscrire dans la fiche commune la liste des numéros.

## Owned files

- `packages/contracts/openapi.yaml`
- `packages/contracts/generated/**`
- `packages/contracts/dart/**`
- `tools/contract-stability/contract-baseline.json`
- `tools/contract-stability/x-roles/roles.json`
- `apps/back-office/src/generated/**`
- `apps/back-office/src/server/bff/operations.ts`
- `apps/back-office/src/lib/api/types.ts`
- `apps/back-office/test/server/bff/operations*.test.ts`
- `apps/api/test/unit/contracts/**`
- `apps/api/test/support/mission-14m-operations.ts`
- `apps/api/test/integration/end-to-end/media-isolation.spec.ts`
- `apps/api/test/integration/end-to-end/topup-isolation.spec.ts`
- `apps/api/test/integration/end-to-end/payment-isolation.spec.ts`
- `apps/api/test/integration/end-to-end/configuration-isolation.spec.ts`
- `apps/api/test/integration/end-to-end/backoffice-isolation.spec.ts`
- `apps/api/test/integration/end-to-end/x-roles-matrix.spec.ts`
- `apps/api/src/http/language.ts`
- `apps/api/src/audit/audit.service.ts`
- `apps/api/test/integration/invariants-cloture/consignation.spec.ts`
- `docs/DECISIONS_ADR.md`
- `docs/POINTS_OUVERTS.md`

## Definition of Done

- Contrôles du contrat à 0 refusée ; base de stabilité avec la décision du porteur ; jest du back-office et tests
  figés de l'API verts ; balayages anciens verts
- ADR et OP écrits, numéros reportés dans la fiche
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
