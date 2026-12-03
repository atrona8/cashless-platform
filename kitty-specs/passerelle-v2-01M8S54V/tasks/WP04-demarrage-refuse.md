---
work_package_id: WP04
title: Démarrage refusé en production
dependencies: [WP01, WP03]
requirement_refs:
- FR-005
- C-004
- SC-003
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-passerelle-v2-01M8S54V
base_commit: c0372a7b9a634cf1b4cacaab9c6571fb1f4525c6
created_at: '2026-12-02T08:31:36.977341+00:00'
subtasks: [T016, T017, T018, T019]
phase: Phase 2 - API et démarrage
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/edge/gateway-v2-startup.ts
create_intent: [apps/api/src/edge/gateway-v2-startup.ts, apps/api/test/unit/edge/gateway-v2-startup.spec.ts, apps/gateway/test/startup/gateway-v2-guard.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/edge/gateway-v2-startup.ts, apps/api/src/processes/bootstrap.ts, apps/api/src/main.edge.ts, apps/api/test/unit/edge/gateway-v2-startup.spec.ts, apps/api/test/integration/edge/process/**, apps/api/test/unit/processes.spec.ts, apps/api/test/unit/production-guard.spec.ts, apps/gateway/src/processes/startup-guard.ts, apps/gateway/test/startup/startup-guard.spec.ts, apps/gateway/test/startup/gateway-v2-guard.spec.ts, apps/gateway/test/e2e/production-refusals.spec.ts]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 : Démarrage refusé en production

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2.3 et §2.4 (font foi) ; `<M>/spec.md` US3, FR-005, C-004 ; `<M>/plan.md` IC-03 ;
- `apps/api/src/processes/bootstrap.ts` : `serve` (l. ~207-260) et `assertProcessIsSafe` (l. ~51-75) ;
  `apps/api/src/main.edge.ts` ; `apps/api/src/config/config.ts` (champ `production`) ;
- `apps/api/test/support/edge-fixtures.ts` `startEdge` (l. ~149-185) ;
  `apps/api/test/integration/edge/process/edge-process-start.spec.ts` (modèle des refus de démarrage réels) ;
- `apps/gateway/src/processes/startup-guard.ts` (en-tête, `registerProductionRule`, temps 1) et
  `apps/gateway/test/startup/startup-guard.spec.ts` ; `apps/gateway/test/e2e/production-refusals.spec.ts`
  (`COVERAGE`).

## Objective

Le processus `edge` de l'API et la passerelle (`apps/gateway`) refusent de démarrer en configuration de production,
avant d'ouvrir un port, avec un message qui nomme le report en V2 (règle 2 de `CLAUDE.md`, C-004). Hors production, le
processus `edge` refuse aussi tant qu'aucun interrupteur n'est ouvert en base ; la passerelle démarre (tests manuels).

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Dépend de WP01 et WP03 : `bash <R>/docs/passation-A/scripts/merge-deps.sh <lettre>` avant de commencer.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- Aucun réglage, variable d'environnement ou drapeau ne lève le refus en production. Toute idée de dérogation est un
  écart à soumettre (règle 1), pas à coder.
- Production = `transport.production` / `config.production` (déjà calculé par `loadConfig`) ; ne relis pas `NODE_ENV`.
- **Retouche hors carte autorisée** : `apps/api/test/support/edge-fixtures.ts` (`startEdge`, propriété de WP03),
  pour ouvrir l'interrupteur d'un prestataire **dédié** au démarrage (créé une fois par processus Jest, jamais
  utilisé par un test de refus). Nomme-la dans la note de lane.
- Les refus existants de `edge-process-start.spec.ts` (TLS, port, `EDGE_CA` factice…) gardent leurs attentes. Si
  l'ordre des refus change la cause observée d'un cas existant en production (le refus V2 arrive maintenant avant),
  **garde l'intention du test** : prouve la cause visée par une configuration hors production, ou par la fonction de
  garde concernée, et ajoute le cas V2 ; ne remplace pas une attente précise par « une erreur quelconque ».

## Subtask T016 — Garde `edge` en production

- Crée `apps/api/src/edge/gateway-v2-startup.ts` (`interfaces.md` §2.3) : `GatewayV2StartupRefusedError`,
  `GATEWAY_V2_REFUSAL`, `assertEdgeProcessAllowed(production)`.
- Dans `serve`, pour `options.listener === 'edge'` : appel juste après `loadConfig()`, avant `NestFactory.create`.
  Le processus public et les autres processus ne changent pas.
- `main.edge.ts` : commentaire d'en-tête mis à jour (passerelle reportée en V2), rien d'autre.

## Subtask T017 — Garde `edge` hors production

- `assertGatewaySwitchOpen(query)` : `SELECT gateway_v2_any_enabled() AS open` ; `false` → même erreur, message
  « aucun interrupteur de test ouvert (ADR-308) ».
- Dans `serve`, hors production et pour `edge` seulement, avant `app.listen` : connexion `cashless_edge`
  (`DATABASE_URL_EDGE`) brève, fermée dans un `finally`, ou pool du processus s'il est déjà disponible. Une erreur de
  connexion fait échouer le démarrage (échec sûr), avec l'application créée refermée (voir le `catch` de `startEdge`).
- Fixture `startEdge` : ouverture de l'interrupteur du prestataire dédié avant `serve` (retouche hors carte).

## Subtask T018 — Règle de production de la passerelle

- `startup-guard.ts` : `registerProductionRule('GATEWAY_V2', () => 'GATEWAY_V2: passerelle locale reportée en V2
  (ADR-304)')` (toujours en violation en production, temps 1, sans connexion), à côté des règles existantes, avec
  une ligne dans l'en-tête du fichier.
- `production-refusals.spec.ts` (`COVERAGE`) : recense la règle s'il recense chaque règle (même si la suite ne tourne
  plus en CI après WP05 : elle reste lançable à la main).

## Subtask T019 — Tests de démarrage

- `test/unit/edge/gateway-v2-startup.spec.ts` : production → refus ; hors production, requête qui rend `false` →
  refus ; `true` → passe ; requête qui lève → refus.
- `test/integration/edge/process/edge-process-start.spec.ts` : cas réel « configuration de production → refus avant
  tout port, message qui contient `reportée en V2` » ; vérifier qu'aucun port n'est ouvert (comme les cas existants).
- `test/unit/processes.spec.ts`, `production-guard.spec.ts` : à mettre à jour seulement s'ils recensent les refus de
  démarrage par processus ; sinon n'y touche pas.
- `apps/gateway/test/startup/gateway-v2-guard.spec.ts` (ou un cas ajouté à `startup-guard.spec.ts`) : production →
  violation `GATEWAY_V2` listée ; hors production → aucune violation de cette règle.
- Mutations : appel retiré de `serve` → cas réel rouge ; règle de la passerelle retirée → rouge.

## Validation (base `cashless_wp04`)

- `reset-db`, puis : `test/unit/edge/`, `test/unit/processes.spec.ts`, `test/unit/production-guard.spec.ts`,
  `test/integration/edge/process/`, puis **tout** `test/integration/edge/` et `test/integration/debit-authority/`
  (le démarrage du processus sert à beaucoup de suites).
- `cd apps/gateway && npx jest test/startup --runInBand` (et la base de la passerelle si ces suites en demandent une :
  voir l'étape `gateway-integration` de `.github/workflows/ledger-tests.yml`).
- `npx tsc --noEmit -p apps/api/tsconfig.json` et `-p apps/gateway/tsconfig.json` ; eslint, prettier.

## Definition of Done

- Gardes et tests commités ; suites listées vertes ; retouche hors carte nommée.
- Compte rendu : ordre des refus avant/après, mutations, fichiers à faire relire : `bootstrap.ts` (partie `edge`),
  `gateway-v2-startup.ts`, `startup-guard.ts`.

## Reviewer Guidance

- Démarrer le processus `edge` en production de toutes les façons possibles (`main.edge.ts`, `serve` direct) :
  aucune ne doit passer. Un port ouvert avant le refus est bloquant.
- La passerelle refuse-t-elle en production même avec une configuration par ailleurs parfaite ?
- Le prestataire dédié de la fixture est-il isolé des tests de refus ?
- Aucune attente existante affaiblie (« une erreur quelconque »).
