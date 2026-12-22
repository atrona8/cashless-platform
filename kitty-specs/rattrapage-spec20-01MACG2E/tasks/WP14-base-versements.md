---
work_package_id: WP14
title: 'Base : versement unique préparé par le système, validé par la plateforme (F)'
dependencies:
- WP02
- WP05
requirement_refs:
- FR-301
- FR-302
- FR-303
- FR-304
- FR-306
- NFR-005
- C-002
- C-005
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: fdfee2e9deb0319df386cf2a5962b58aa24dac04
created_at: '2026-12-22T10:33:08.491178+00:00'
subtasks:
- T072
- T073
- T074
- T075
- T076
- T077
- T078
phase: Phase 1 - Base
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: créé par /spec-kitty.tasks (mission RS)
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0140_payout_schedule.sql
- packages/ledger-sql/tests/tests_payout_schedule.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0140_payout_schedule.sql
- packages/ledger-sql/tests/tests_payout_schedule.sql
- packages/ledger-sql/tests/tests_payouts.sql
- packages/ledger-sql/tests/tests_14i_closed_days.sql
- packages/ledger-sql/tests/tests_14i_royalty.sql
- packages/ledger-sql/tests/tests_platform_views_payout.sql
role: implementer
---
# Work Package Prompt: WP14 : Base : versement unique préparé par le système, validé par la plateforme (F)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent : claude). Lis
ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement les fichiers cités
ci-dessous (`<M>` = `kitty-specs/rattrapage-spec20-01MACG2E`). `<M>/interfaces.md` fait foi sur les noms et les codes.

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20` ; la lane et son worktree viennent de `<M>/lanes.json`.
- Dépendances : WP02, WP05.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP14 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Objective

Tout le modèle de F en base, migration `0140_payout_schedule.sql` : délai de versement, date due, jours fermés du
prestataire, préparation par le système, validation par **une** personne de la plateforme (écart accepté ADR-413,
OP-N378), blocage, résultat à deux personnes (ADR-397), lien redevance-versement, lecture du justificatif par la
plateforme. Droits dans `post-roles.sql`, bloc « Mission RS, F » à la suite du bloc de C (retouche hors carte
annoncée : ce fichier appartient à WP05, dont ce lot dépend). **Fichiers à faire relire par une personne.**

## Lire
- `<M>/interfaces.md` §0 (versements, jours fermés, redevance), §1 (`CL098` à `CL101`), §3 (F) ; `<M>/data-model.md` (F).
- `0085_payouts.sql` (table, gardes, `create_payout_batch`), `0089_payout_failed_second_person.sql`,
  `0132_settle_close_offline_approvals.sql` (dernière `settle_payout`), `0108_platform_views_payout.sql:98-112`,
  `0113_royalty_lines.sql`, `0114_closed_days.sql`, `0087_ops_functions.sql` (modèle `ops_*` pour `cashless_maint`),
  `post-roles.sql` (blocs `cashless_maint` `:1120-1141`, `closed_day` `:119`, `:1357-1364`, justificatif `:1329-1331`).

## Subtasks

### T072 — Tests qui échouent d'abord (`tests_payout_schedule.sql`)
- Date due : fin un vendredi, délai 3 jours ouvrés, pays avec week-end → mercredi ; un jour fermé du prestataire dans
  l'intervalle → jeudi ; jours calendaires tombant un jour fermé → ce jour-là ; règlement plus tardif → date du
  règlement ; défaut du profil quand le contrat n'a pas de délai ; délai > `payout_delay_max` refusé.
- Préparation : `ops_prepare_due_payouts(now)` sous `cashless_maint` prépare un seul versement `PREPARED` (bénéficiaire
  `OPERATOR`, montant = justificatif) pour un événement `PLATFORM` en `SETTLING` dont la date est passée ; rien avant la
  date, rien avant `SETTLING`, rien pour `LEGACY`, rien si le montant est ≤ 0 ; deux appels → un seul versement ; aucune
  ligne de `posting` écrite ; la fonction ne rend qu'un entier.
- Validation : `validate_payout` par un `PLATFORM_ADMIN` → `INITIATED` et `PAYOUT_INITIATED` écrit ; par toute autre
  personne → refus ; montant > justificatif → refus ; sur `BLOCKED` → `CL098`.
- Blocage : motif obligatoire, `PREPARED` ⇄ `BLOCKED`, un versement bloqué n'est pas validable.
- Résultat : `enter_payout_result` puis `validate_payout_result` par la même personne → `CL099` ; par une autre → état
  final ; l'échec garde la règle d'ADR-214 (personne distincte du valideur).
- Jours fermés : un prestataire n'écrit que les siens ; retrait d'un jour passé ou ayant servi à dater un versement
  `PREPARED` → `CL100`.
- Redevance : `confirm` d'une ligne sans versement `PLATFORM` `CONFIRMED` du même événement et du même montant →
  `CL101` ; deux lignes sur le même versement → refus (unicité).
- Justificatif : la fonction de lecture pour `cashless_platform` rend les lignes d'un prestataire donné ; `cashless_platform`
  n'a toujours **aucun** droit de table sur `payout` ni sur la vue.

### T073 — Schéma
- Colonnes et statuts de `<M>/interfaces.md` §3 ; contraintes CHECK (`payout_day_type`, bornes du délai, motif non vide
  si `BLOCKED`) ; `closed_day.operator_id` + RLS (lecture : pays + les siens ; écriture : les siens ; la plateforme :
  pays) ; `royalty_line.payout_id` unique.

### T074 — Fonctions
- `payout_due_date`, `ops_prepare_due_payouts` (DEFINER, `SET search_path`, ne rend qu'un compteur), `validate_payout`,
  `block_payout`, `unblock_payout`, `enter_payout_result`, `validate_payout_result`, gardes `CL098` à `CL101`,
  `operator_payout_justification_for_platform`. Le montant de validation est relu dans `operator_payout_justification`
  au moment de la validation.
- `create_payout_batch` reste pour `LEGACY` ; pour un grand livre `PLATFORM`, il refuse (`CL098`) : la préparation est
  celle du système.

### T075 — Droits (`post-roles.sql`, bloc à la suite de C)
- `cashless_maint` : `EXECUTE` sur `ops_prepare_due_payouts` seulement. `cashless_app` : les fonctions d'écriture
  appelées par l'API (contrôle du rôle `PLATFORM_ADMIN` dans la fonction **et** dans l'API). `cashless_platform` :
  `EXECUTE` sur la fonction de lecture du justificatif et sur les fonctions de jours fermés du pays.
- `tests_execute_grants.sql` mis à jour (retouche annoncée, fichier de WP05).

### T076 — Tests existants alignés
- `tests_payouts.sql`, `tests_platform_views_payout.sql`, `tests_14i_closed_days.sql`, `tests_14i_royalty.sql` :
  aligner sur les règles de la SPEC (WP02) en citant ADR-411 ; ne rien retirer sans le remplacer.

### T077 — Mutations
- Retirer tour à tour : la condition `SETTLING`, le contrôle de rôle de la validation, la règle « personne distincte »,
  la garde de retrait du jour fermé, la garde de la redevance ; chaque fois un test rouge ; rétablir, `cmp`.

### T078 — Gardes transverses
- `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`, `tests_platform_ledger.sql`
  verts ; scénario de référence intact (aucun `.sql` généré touché).

## Definition of Done
- pgTAP vert sur `cashless_wp14` ; écart OP-N378 borné par les tests ci-dessus (ce sont ses tests de borne).
- Note : retouches hors carte (`post-roles.sql`, `tests_execute_grants.sql`), mutations, fichiers à faire relire.

## Risques
- `cashless_maint` ne doit lire aucun montant : la préparation calcule le montant **dans** la fonction DEFINER.
- Concurrence : deux passages simultanés ne préparent qu'un versement (contrainte d'unicité partielle par événement et
  bénéficiaire en `PREPARED`/`BLOCKED`/`INITIATED`).

## Pour le relecteur
- Tenter une validation par `OPERATOR_ADMIN`, par le système, au-delà du justificatif ; une préparation par
  `cashless_app` ; un résultat validé par la même personne ; une lecture du justificatif d'un autre prestataire.
