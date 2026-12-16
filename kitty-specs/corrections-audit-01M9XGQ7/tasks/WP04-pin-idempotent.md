---
work_package_id: WP04
title: PIN des vendeurs cohérent après une coupure
dependencies: []
requirement_refs:
- FR-025
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 9a3244fbcc25ba7e0550aad66db799fbd744562c
created_at: '2026-12-16T09:50:45.648840+00:00'
subtasks: [T015, T016, T017]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/vendor-pin/
create_intent: [apps/api/test/unit/vendor-pin/vendor-pin-idempotency.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/vendor-pin/**, apps/api/src/vendors/vendor-pin.client.ts, apps/api/test/integration/vendor-pin/**, apps/api/test/integration/vendors/vendor-pin-call-replay.spec.ts, apps/api/test/unit/vendor-pin/vendor-pin-idempotency.spec.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP04 : PIN des vendeurs cohérent après une coupure

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` §2.2 (dernier point, fait foi) ; `<M>/research.md` R-05 ; `<M>/data-model.md` « Idempotence du
  processus `vendor-pin` » ; `<M>/spec.md` FR-025, récit 6.
- Rapport de revue de E : RISK-4 (`vendor-pin.client.ts:23,229-232`, `vendor-pin/vendor-pin-change.service.ts:89-129`).
- Code : `apps/api/src/vendors/vendor-pin.client.ts` ; `apps/api/src/vendor-pin/` (`vendor-pin-internal.controller.ts`,
  `vendor-pin-change.service.ts`, `vendor-pin-open.service.ts`, `vendor-pin-call-signature.ts`,
  `vendor-pin-call.guard.ts`) ; tests `apps/api/test/integration/vendor-pin/vendor-pin-process.spec.ts`,
  `vendor-pin-fixtures.ts`, `apps/api/test/integration/vendors/vendor-pin-call-replay.spec.ts`.

## Objective

Une coupure entre l'API et le processus des PIN, survenue après l'enregistrement, ne laisse pas un vendeur avec un PIN
changé ou un code d'activation consommé sans le savoir (FR-025). Le processus garde le **résultat** (jamais le PIN)
sous une clé d'idempotence ; l'API rejoue **une** fois avec la même clé.

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : aucune.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T015 — Processus `vendor-pin` : résultat gardé par clé

- Les appels internes `activate` et `change` portent l'en-tête `Idempotency-Key` (UUID ; absent ou mal formé : refus
  `400` avant tout travail). L'en-tête entre dans la signature d'appel interne existante
  (`vendor-pin-call-signature.ts`) : un rejeu avec une autre clé, ou la même clé sur un autre corps, est refusé comme
  aujourd'hui.
- Mémoire du processus : `Map<clé, {status, code, expiresAt}>`, 10 min, taille bornée (éviction des plus anciennes) ;
  **rien d'autre** : ni PIN, ni empreinte, ni code d'activation, ni identifiant du vendeur en clair au-delà de ce qui
  sert à vérifier que la clé porte le même appel (une empreinte du corps signé, déjà calculée par la signature, suffit).
- Un appel dont la clé est connue rend le résultat gardé **sans** exécuter (aucun essai compté, aucun argon2). Un appel
  encore en cours sous la même clé : attendre son résultat (une seule exécution), jamais deux.

### T016 — Client de l'API (`vendor-pin.client.ts`)

- Une clé par opération (`randomUUID()`), créée une fois et réutilisée pour le seul rejeu.
- À la coupure de 2 s : **un** nouvel appel avec la même clé ; s'il échoue aussi, `503 SERVICE_UNAVAILABLE` (jamais
  `INTERNAL_ERROR` quand l'état a pu changer). Le délai total reste borné (deux fois 2 s au plus).

### T017 — Tests

- `vendor-pin-idempotency.spec.ts` (unitaire) : la structure gardée ne contient aucun champ qui ressemble à un PIN, à
  une empreinte ou à un code (inspection des valeurs après `activate` et `change`) ; expiration à 10 min (horloge
  simulée) ; taille bornée.
- Intégration (`vendor-pin-process.spec.ts` ou `vendor-pin-call-replay.spec.ts`) : coupure simulée après
  l'enregistrement → le rejeu rend le même résultat, le compteur d'essais n'a bougé qu'une fois ; mauvais PIN puis
  rejeu → un seul essai compté ; même clé, autre corps → refusé ; deux appels simultanés de même clé → une exécution.
- Base de ton lot ; `SKIP_LATENCY=1` (ne lance pas `vendor-pin-latency.spec.ts`).

## Points de sécurité du lot

- Aucun écart. Renforcement : l'état vu par le vendeur suit l'état réel. Le processus ne garde **aucun** secret : le
  test de T017 le prouve.
- Fichiers à faire relire par une personne : `vendor-pin-call-signature.ts` (si modifié), le cache du processus.

## Ce que le relecteur doit tenter de casser

Un PIN, une empreinte ou un code dans le cache ; un rejeu qui compte un second essai ; un rejeu accepté avec une autre
clé ou un autre corps ; deux exécutions pour une même clé ; une clé non signée ; un `INTERNAL_ERROR` rendu alors que le
changement est validé ; un cache sans borne.

## Definition of Done

- T015 à T017 faits ; tests ciblés verts ; mutations vérifiées : exécution au lieu du résultat gardé, PIN ajouté au
  cache, clé hors signature.
- Note du lot : texte à consigner pour WP15 (RISK-4 levé, tests).
- Commit `feat(WP04): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
