---
work_package_id: WP03
title: Suites de la base dans le modèle unique
dependencies:
- WP02
requirement_refs:
- FR-007
- NFR-005
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-modele-unique-01MAMQCC
base_commit: 9647066c2111608c7f1a85050cabba8e50f9d924
created_at: '2026-12-24T20:45:08.764185+00:00'
subtasks:
- T011
- T012
- T013
- T014
- T015
phase: Phase 2 - Tests au vert
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- docs/passation-MU/protection/WP03.md
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/gen_tests.py
- packages/ledger-sql/tests_grand_livre_cashless.sql
- docs/passation-MU/protection/WP03.md
- packages/ledger-sql/tests/tests_10a_rights.sql
- packages/ledger-sql/tests/tests_11a_rights.sql
- packages/ledger-sql/tests/tests_14i_royalty.sql
- packages/ledger-sql/tests/tests_14m_reversal_requests.sql
- packages/ledger-sql/tests/tests_9b_rights.sql
- packages/ledger-sql/tests/tests_backoffice_read_views.sql
- packages/ledger-sql/tests/tests_backoffice_writes.sql
- packages/ledger-sql/tests/tests_cash_close_by_method.sql
- packages/ledger-sql/tests/tests_cash_psp_rights.sql
- packages/ledger-sql/tests/tests_cash_sessions.sql
- packages/ledger-sql/tests/tests_catalog.sql
- packages/ledger-sql/tests/tests_claim_key_version.sql
- packages/ledger-sql/tests/tests_closing_conditions.sql
- packages/ledger-sql/tests/tests_consume_tap_claim.sql
- packages/ledger-sql/tests/tests_conversion_guard.sql
- packages/ledger-sql/tests/tests_definer_search_path.sql
- packages/ledger-sql/tests/tests_definer_trigger_writers.sql
- packages/ledger-sql/tests/tests_desk_debt_open_at.sql
- packages/ledger-sql/tests/tests_desk_other_payment.sql
- packages/ledger-sql/tests/tests_edge_counter_ops.sql
- packages/ledger-sql/tests/tests_edge_fixes.sql
- packages/ledger-sql/tests/tests_edge_gateway.sql
- packages/ledger-sql/tests/tests_edge_post_transaction.sql
- packages/ledger-sql/tests/tests_edge_replay_anomaly.sql
- packages/ledger-sql/tests/tests_edge_replication.sql
- packages/ledger-sql/tests/tests_edge_sync.sql
- packages/ledger-sql/tests/tests_event_ledger.sql
- packages/ledger-sql/tests/tests_execute_grants.sql
- packages/ledger-sql/tests/tests_gateway_v2_guard.sql
- packages/ledger-sql/tests/tests_kyc_functions.sql
- packages/ledger-sql/tests/tests_media_batch_functions.sql
- packages/ledger-sql/tests/tests_media_claim_tap.sql
- packages/ledger-sql/tests/tests_media_claims.sql
- packages/ledger-sql/tests/tests_media_reinstate.sql
- packages/ledger-sql/tests/tests_offline_anomalies.sql
- packages/ledger-sql/tests/tests_offline_batches.sql
- packages/ledger-sql/tests/tests_offline_device_vendor.sql
- packages/ledger-sql/tests/tests_offline_exposure_bounded.sql
- packages/ledger-sql/tests/tests_offline_snapshot_source_candidates.sql
- packages/ledger-sql/tests/tests_offline_snapshots.sql
- packages/ledger-sql/tests/tests_ops_functions.sql
- packages/ledger-sql/tests/tests_payment_requests.sql
- packages/ledger-sql/tests/tests_payment_rights.sql
- packages/ledger-sql/tests/tests_payments.sql
- packages/ledger-sql/tests/tests_payout_schedule.sql
- packages/ledger-sql/tests/tests_payouts.sql
- packages/ledger-sql/tests/tests_pending_offline_notice.sql
- packages/ledger-sql/tests/tests_platform_ledger.sql
- packages/ledger-sql/tests/tests_platform_views_payout.sql
- packages/ledger-sql/tests/tests_psp_configurations.sql
- packages/ledger-sql/tests/tests_psp_topups.sql
- packages/ledger-sql/tests/tests_receipts_gaps_loss.sql
- packages/ledger-sql/tests/tests_user_profile_functions.sql
- packages/ledger-sql/tests/tests_vendor_session_key.sql
- packages/ledger-sql/tests/tests_offline_rights.sql
role: implementer
---
# WP03 : Suites de la base dans le modèle unique

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- la note de WP02 (liste des suites rouges)
- `packages/ledger-sql/gen_tests.py:28-60, 147-200, 434-505, 636-860` : grands livres montés à la main
- `packages/ledger-sql/tests/tests_platform_ledger.sql` : grand livre conforme
- `docs/passation-MU/protection/README.md`

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Toutes les suites pgTAP montent un grand livre conforme et repassent au vert sans perdre une règle. La suite générée sort de son générateur.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP02 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T011 : Inventaire avant de toucher

- Pour chaque suite rouge, classe la cause : titulaire à l'organisateur, `C-CONVERSION` absent, recharge écrite sans passer par la conversion, attente propre à l'ancien modèle.
- Écris ce tableau dans `WP03.md`. Seule la dernière cause permet de changer une attente.

## Sous-tâche T012 : Suites écrites à la main

- Pour un grand livre d'événement réel, remplace l'insertion manuelle par `open_event_ledger`. Garde l'insertion manuelle si la suite a besoin d'identifiants fixes, avec une partie `PLATFORM` pour titulaire et émetteur, et `C-CONVERSION`.
- Une recharge s'écrit en quatre lignes : l'argent entre, `C-CONVERSION` se crédite puis se débite, le portefeuille se crédite. Lis `0107` et `tests_conversion_guard.sql` pour la forme exacte.
- Un script peut faire le remplacement mécanique ; relis le diff fichier par fichier.

## Sous-tâche T013 : Suite générée

- Reprends `gen_tests.py` : parties, titulaires, comptes et recharges des cinq grands livres qu'il monte. Régénère, puis `npm run check:generated -w @cashless/ledger-sql`.
- Le nombre d'assertions ne baisse pas. S'il change, dis lesquelles et pourquoi dans `WP03.md`.

## Sous-tâche T014 : Tests propres à l'ancien modèle

- `tests_platform_ledger.sql`, `tests_platform_views_payout.sql`, `tests_conversion_guard.sql`, `tests_desk_other_payment.sql`, `tests_payout_schedule.sql`, `tests_14i_royalty.sql` et les autres comparent les deux modèles : garde la moitié `PLATFORM`, retire l'autre, une ligne de table par test retiré.
- Une règle que seul un test `LEGACY` vérifiait (par exemple un refus général) se réécrit dans le modèle unique. Ne la supprime pas.
- Aucune suite ne nomme plus `funds_model`, sauf `tests_single_funds_model*.sql`.

## Sous-tâche T015 : Batterie complète

- `reset-db`, puis `PARTS=4 pgtap-par.sh`. Seuls les trois échecs connus de la fiche et `scenario_reference_test.sql` (WP06) restent rouges.
- Compare le nombre d'assertions par suite avec `main` et mets le tableau dans la note.

## Definition of Done

- Suites vertes, hors échecs connus et scénario
- `WP03.md` complet : aucune attente changée sans ligne
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- La tentation est d'affaiblir un test. Une attente qui change sans que l'ancien modèle l'explique est un défaut du code : arrête et signale.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une assertion disparue ou devenue vraie par construction
- Un `allow_negative` ou un déclencheur désactivé pour passer
- Une suite générée retouchée à la main
