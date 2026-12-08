---
work_package_id: WP02
title: 'API : événements du commerçant'
dependencies: [WP01]
requirement_refs:
- FR-001
- FR-002
- NFR-001
- NFR-003
- NFR-005
planning_base_branch: feat/back-office-ajouts-contrat
merge_target_branch: feat/back-office-ajouts-contrat
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ajouts-contrat. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ajouts-contrat unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ajouts-contrat-01M99TK8
base_commit: a8bd521fecc7183ca080fe929da2f6bd302fac3c
created_at: '2026-12-08T10:16:48.763229+00:00'
subtasks: [T006, T007, T008, T009]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-08T09:41:31Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/events/merchant-events/
create_intent:
- apps/api/src/events/merchant-events/merchant-events.controller.ts
- apps/api/src/events/merchant-events/merchant-events.service.ts
- apps/api/test/integration/events/merchant-events.spec.ts
- apps/api/test/integration/events/merchant-bounds.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/merchant-events.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/merchant-events.cases.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/events/merchant-events/**
- apps/api/src/events/events.module.ts
- apps/api/test/integration/events/merchant-events.spec.ts
- apps/api/test/integration/events/merchant-bounds.spec.ts
- apps/api/test/integration/end-to-end/x-roles-cases/merchant-events.cases.ts
- apps/api/test/integration/end-to-end/backoffice-isolation-cases/merchant-events.cases.ts
role: implementer
tags: []
---

# Work Package Prompt: WP02 — API : événements du commerçant

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14h/fiche-implementation.md`**,
**`contracts/interfaces-lots.md`** §1 (`listMerchantEvents`, `MerchantEvent`), §2, §3, ce prompt, puis seulement :

- `research.md` R1 ; `spec.md` US1 et cas limites ;
- `apps/api/src/vendors/vendors.controller.ts` et `vendors.service.ts` (modèle : `/merchants/{merchant_id}/…`,
  `scopesHeld(..., 'MERCHANT_ADMIN', 'MERCHANT')`, `assertMerchantInScope`, `pageOf`) ;
- `apps/api/src/events/events.module.ts`, `events.service.ts` (colonnes de `event`) ;
- `apps/api/src/sales/sales.dto.ts` (`encodeCursor`, `isUuid`) ;
- un cas voisin : `x-roles-cases/vendors.cases.ts`, `backoffice-isolation-cases/sales.cases.ts`.

## Branch Strategy

Planification et fusion : `feat/back-office-ajouts-contrat`. Dépend de WP01 : fusionner sa lane par `merge-deps.sh`
(fiche). Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-ajouts-contrat-01M99TK8`.

## Objective

Servir `GET /merchants/{merchant_id}/events` au `MERCHANT_ADMIN` : les événements où **son** commerçant a une
participation, rien d'autre. Prouver par test que les lectures déjà ouvertes au commerçant (`listEventSales`,
`getPartyStatement`) restent bornées à son commerçant (pas de recodage si elles le sont).

## Subtask T006 — `listMerchantEvents`

- Contrôleur dans `apps/api/src/events/merchant-events/`, déclaré dans `events.module.ts` (pas d'`app.module.ts`).
- `actor = access.actor(req, ['MERCHANT_ADMIN'])` ; `merchant_id` validé uuid (sinon 400 comme les voisins) ; s'il
  n'est pas dans `scopesHeld(principal, 'MERCHANT_ADMIN', 'MERCHANT')` → **404** (pas 403 : réponse neutre).
- Requête dans `access.read(actor, …)` (RLS du prestataire) : `participation p JOIN event e ON e.id = p.event_id`
  `WHERE p.merchant_id = $merchant AND e.operator_id = $operator` ; filtre `status` facultatif ; tri et curseur de
  `interfaces-lots.md` §2 ; `limit` par défaut 50, max 200 ; `limit + 1` pour `has_more`.
- Champs rendus : ceux de `MerchantEvent`, rien d'autre. Vérifie les noms réels des colonnes (`participation`,
  `event`) dans les migrations ; une participation retirée ou refusée (si un statut existe) : décide d'après le
  modèle de `listParticipations` et écris la règle dans le rapport.
- Curseur invalide → `422 VALIDATION_FAILED`.

## Subtask T007 — Tests d'intégration

`apps/api/test/integration/events/merchant-events.spec.ts`, base `cashless_wp02` :
- commerçant participant à 2 événements sur 3 → exactement ces 2 (nom, dates, statut) ;
- `merchant_id` d'un autre commerçant du même prestataire → 404 ; d'un autre prestataire → 404 ;
- commerçant sans participation → `data: []`, `has_more: false` ;
- pagination : `limit=1` → 2 pages, sans doublon ni perte ; curseur forgé → 422 ;
- un `OPERATOR_ADMIN` ou un `SUPERVISOR` → 403 (x-roles) ;
- temps : mesure p95 sur 20 appels < 300 ms, sauté sous `SKIP_LATENCY` comme les suites de latence voisines.

## Subtask T008 — Bornes des ventes et du relevé du commerçant

`merchant-bounds.spec.ts` : avec deux commerçants M1 (événement E1) et M2 (événements E1 et E2) :
- M1 sur `listEventSales` de E1 → seulement ses ventes, même avec `merchant_id=<M2>` en filtre ;
- M1 sur `listEventSales` de E2 (sans participation) → 404 ;
- M1 sur `getPartyStatement` (`MERCHANT`, `party_id=M2`) → refus ; (`MERCHANT`, `party_id=M1`, E1) → 200.
Si une de ces bornes manque, **ne pas la coder** : écris l'écart dans le rapport (règle 1) — c'est un défaut d'une
mission passée à soumettre au porteur.

## Subtask T009 — Cas de la matrice et d'isolement

- `x-roles-cases/merchant-events.cases.ts` : rôle déclaré jamais refusé pour droit, rôles non déclarés en 403
  (modèle `vendors.cases.ts`, mêmes outils du monde `world.ts`).
- `backoffice-isolation-cases/merchant-events.cases.ts` : le personnel de B ne lit pas les événements d'un
  commerçant de A, et aucun identifiant de A n'apparaît (modèle `sales.cases.ts`).
- Ne lance pas la matrice complète (WP09) ; lance seulement tes fichiers si le registre le permet, sinon dis-le.

## Definition of Done

- `PGDATABASE=cashless_wp02 npx jest --runInBand test/integration/events/merchant-events.spec.ts test/integration/events/merchant-bounds.spec.ts` vert ;
  typecheck de l'API à 0 ; eslint des fichiers du lot à 0.
- Aucune migration, aucun droit de base, aucune édition hors `owned_files` sans raison écrite.

## Risques et consignes au relecteur

- Essayer `merchant_id` d'un autre commerçant et d'un autre prestataire : 404 identique à l'inexistant.
- Vérifier que le `merchant_id` du chemin est **toujours** recoupé avec les rattachements, jamais pris tel quel.
- Vérifier que la requête nomme le prestataire **et** passe par la RLS (deux barrières).
