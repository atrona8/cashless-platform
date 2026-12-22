---
work_package_id: WP12
title: 'Base : caution figée après la publication (D)'
dependencies:
- WP02
requirement_refs:
- FR-202
- C-001
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
subtasks:
- T063
- T064
- T065
- T066
phase: Phase 1 - Base
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0139_deposit_freeze.sql
- packages/ledger-sql/tests/tests_deposit_freeze.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0139_deposit_freeze.sql
- packages/ledger-sql/tests/tests_deposit_freeze.sql
role: implementer
---
# Work Package Prompt: WP12 : Base : caution figée après la publication (D)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP02.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP12 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

La caution d'un lot de bracelets (`media_batch.deposit_amount`, `deposit_mode`) ne change plus dès que l'événement du
lot a quitté `DRAFT` (FR-202, SPEC §7.9 telle qu'écrite par WP02). Le refus est **en base** (`CL097
DEPOSIT_FROZEN`), pour couvrir toute écriture, API ou non.

## Lire
- `<M>/interfaces.md` §0 (caution), §1 (`CL097`), §3 (D) ; `packages/ledger-sql/migrations/0091_media_batch_functions.sql:13-80`
  (création et modification des lots) ; la table `media_batch` et son lien à l'événement sur une base recréée
  (`\d+ media_batch`) ; une garde existante comme modèle (`payout_transition_guard` dans `0085_payouts.sql`).

## Subtasks

### T063 — Test qui échoue d'abord (pgTAP)
- `packages/ledger-sql/tests/tests_deposit_freeze.sql` : lot d'un événement `DRAFT` → changement de `deposit_amount`
  accepté ; même lot après passage de l'événement à `LIVE` → `throws_ok(…, 'CL097')` pour `deposit_amount` et pour
  `deposit_mode` ; un `UPDATE` d'une autre colonne du lot (ex. statut) reste accepté ; un lot sans caution ne change
  pas de mode non plus après `DRAFT`.
- Lancer : `PGDATABASE=cashless_wp12 bash <R>/docs/passation-RS/scripts/pgtap.sh tests/tests_deposit_freeze.sql` :
  il doit échouer avant la migration.

### T064 — Migration `0139_deposit_freeze.sql`
- Fonction `media_batch_deposit_freeze_guard()` (BEFORE UPDATE OF `deposit_amount`, `deposit_mode` ON `media_batch`,
  FOR EACH ROW) : si `NEW.deposit_amount IS DISTINCT FROM OLD.deposit_amount` ou idem pour `deposit_mode`, et si
  l'événement du lot n'est plus `DRAFT`, `RAISE EXCEPTION USING ERRCODE = 'CL097', MESSAGE = 'DEPOSIT_FROZEN'`.
- `SECURITY INVOKER`, `SET search_path` comme les gardes existantes ; **aucun rôle nommé** (règle de la fiche).
- En-tête de migration : but, ADR-411, mission RS, FR-202.

### T065 — Mutation vérifiée
- Retirer la condition sur `DRAFT`, constater l'échec de T063, rétablir, `cmp` avec la sauvegarde.

### T066 — Gardes transverses
- `tests_definer_search_path.sql`, `tests_default_acl.sql`, `tests_media_batch_functions.sql` verts sur la base du lot.

## Definition of Done
- pgTAP vert ; la migration ne touche aucun `.sql` généré ; lignes de 100 caractères au plus.
- Note du lot : sous-tâches, commit, mutation, aucune retouche hors carte.

## Risques
- Un lot créé après `LIVE` (s'il est permis) : sa caution est posée à l'insertion, la garde ne porte que sur `UPDATE`.
- Ne pas confondre l'état du lot (`ORDERED`…) et l'état de l'événement : c'est l'événement qui fige.

## Pour le relecteur
- Tenter un `UPDATE` direct de `deposit_mode` après `LIVE` sous `cashless_app` : refus attendu `CL097`.
