---
work_package_id: WP15
title: API et travail planifié des versements (F)
dependencies:
- WP06
- WP14
- WP07
- WP08
requirement_refs:
- FR-301
- FR-303
- FR-304
- FR-305
- FR-306
- FR-307
- SC-004
- SC-005
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T079
- T080
- T081
- T082
- T083
- T084
phase: Phase 3 - Serveur
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/payouts/
create_intent:
- apps/api/src/processes/controls/payout-due.worker.ts
- apps/api/test/integration/payouts/payout-schedule.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/payouts/**
- apps/api/src/platform/closed-days/**
- apps/api/src/royalty/**
- apps/api/src/processes/controls/payout-due.worker.ts
- apps/api/src/organization/tenant/contracts.service.ts
- apps/api/src/configuration/jurisdiction.service.ts
- apps/api/test/integration/payouts/**
- apps/api/test/integration/royalty/**
- apps/api/test/integration/closed-days/**
role: implementer
---
# Work Package Prompt: WP15 : API et travail planifié des versements (F)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP06, WP14, WP07, WP08.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP15 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Servir les opérations de F (contrat accepté, `<M>/interfaces.md` §2) sur les fonctions de WP14, et ajouter le travail
planifié qui prépare les versements dus. La plateforme agit ; le prestataire lit (ADR-413).

## Lire
- `<M>/interfaces.md` §0, §2, §4 ; `<M>/data-model.md` (F) ; contrat régénéré (WP06).
- `apps/api/src/payouts/*` (`payout-action.ts:1-20`, `payouts.service.ts`, `operator-payout-justification.controller.ts:3-25`),
  `platform/closed-days/*`, `royalty/*`, `processes/controls/payout-overdue.worker.ts` (modèle de travail),
  `processes/controls/controls.module.ts`, `processes/maintenance.module.ts`, chemin `PlatformTx` (`platform-tx.spec.ts`).

## Subtasks

### T079 — Tests qui échouent d'abord (`payout-schedule.spec.ts` et suites existantes)
- Événement `PLATFORM` réglé, date passée : après un tour du travail, `listPayouts` (plateforme et prestataire) montre
  un versement `PREPARED` avec `due_date`.
- `validatePayout`, `blockPayout` (motif), `unblockPayout`, `confirmPayout` puis `validatePayoutResult` par un autre
  `PLATFORM_ADMIN` ; même personne → `409 PAYOUT_SAME_PERSON`.
- `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` → 403 sur toutes les écritures du versement unique ; lecture permise au
  prestataire pour les siens ; un autre prestataire → 404.
- `requestPayoutBatch` sur `PLATFORM` → `409 PAYOUT_TRANSITION_REFUSED` ; `LEGACY` inchangé.
- `getOperatorPayoutJustification` par `PLATFORM_ADMIN` → 200 (OP-N237) ; par un autre prestataire → 404.
- Jours fermés : `OPERATOR_ADMIN` ajoute et lit les siens ; retrait d'un jour verrouillé → `409 CLOSED_DAY_LOCKED`.
- `confirmRoyaltyPayment` sans `payout_id` ou avec un versement non lié → `409 ROYALTY_PAYOUT_MISMATCH`.
- Délai au contrat de l'organisateur et défauts du profil : écriture et lecture, borne `payout_delay_max`.

### T080 — Opérations des versements
- Contrôleurs et service : nouvelles routes de `interfaces.md` §2, rôles par `x-roles` et contrôle en service ;
  `payout-action.ts` ne donne plus au prestataire l'action sur le versement unique ; réauthentification récente sur les
  écritures de la plateforme, comme les autres écritures d'argent de la plateforme.

### T081 — Travail planifié `payout-due.worker.ts`
- Patron `payout-overdue.worker.ts` ; toutes les 15 min ; appelle `ops_prepare_due_payouts(now())` ; journalise le
  compteur seul. Une ligne d'import dans `maintenance.module.ts` (fichier de WP07 : retouche annoncée).

### T082 — Jours fermés, redevance, délai
- `closed-days` : `operator_id` (le sien pour `OPERATOR_ADMIN`, null pour la plateforme), `409` traduit.
- `royalty` : `payout_id` exigé et vérifié par la base.
- `contracts.service.ts`, `jurisdiction.service.ts` : nouveaux champs ; entrées du catalogue de réglages
  (`configuration/settings-catalog.ts`, fichier de WP08 : retouche annoncée).

### T083 — Tests existants alignés
- `payouts/*.spec.ts`, `royalty.spec.ts`, `closed-days` : aligner sur la SPEC (citer ADR-411), sans retirer de cas
  `LEGACY`.

### T084 — Mutations et fin
- Retirer le contrôle de rôle de la validation, la vérification « personne distincte » côté API : tests rouges ;
  rétablir. `tsc` (code de sortie), eslint, prettier.

## Definition of Done
- Suites ciblées vertes sur `cashless_wp15` ; OP-N237 levé ; aucune écriture du versement unique ouverte au prestataire.

## Pour le relecteur
- Tenter chaque écriture avec `OPERATOR_ADMIN` du prestataire concerné, avec un `PLATFORM_ADMIN` sans
  réauthentification, et la lecture d'un versement d'un autre prestataire.
