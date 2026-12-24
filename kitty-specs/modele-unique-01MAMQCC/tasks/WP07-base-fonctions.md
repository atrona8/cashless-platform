---
work_package_id: WP07
title: "Base : fonctions et vues sans double cas"
dependencies:
- WP03
- WP05
- WP16
- WP06
requirement_refs:
- FR-003
- FR-004
- C-001
- C-002
planning_base_branch: feat/modele-unique
merge_target_branch: feat/modele-unique
branch_strategy: Planning artifacts for this mission were generated on feat/modele-unique. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/modele-unique unless the human explicitly redirects the landing branch.
subtasks:
- T032
- T033
- T034
- T035
- T036
- T037
- T083
phase: Phase 3 - Retrait
agent: claude
history:
- at: '2026-12-24T20:04:07Z'
  by: claude
  action: créé par /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/
create_intent:
- packages/ledger-sql/migrations/0147_single_funds_model_functions.sql
- packages/ledger-sql/tests/tests_single_model_functions.sql
- packages/ledger-sql/tests/tests_payout_justification_retry.sql
- docs/passation-MU/protection/WP07.md
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0147_single_funds_model_functions.sql
- packages/ledger-sql/tests/tests_single_model_functions.sql
- packages/ledger-sql/tests/tests_payout_justification_retry.sql
- docs/passation-MU/protection/WP07.md
role: implementer
---
# WP07 : Base : fonctions et vues sans double cas

## ⚡ Do This First: Load Agent Profile

Charge le profil avec le skill `/spk-charter-profile-load implementer-ivan` (rôle : implementer, agent : claude), puis lis
`docs/passation-MU/fiche-implementation.md` et `<M>/interfaces.md`. Ensuite seulement :

- `<M>/research.md` R-01 : liste des 16 fonctions, 4 vues et 1 déclencheur
- les définitions réelles : `SELECT pg_get_functiondef(...)`, `pg_get_viewdef(...)` sur une base à jour
- `packages/ledger-sql/post-roles.sql` §20, §28, §29 : droits en place

`<M>` = `kitty-specs/modele-unique-01MAMQCC`. Les numéros de ligne sont ceux du 24/12/2026 : vérifie-les avant de t'y fier.

## Objectif

Plus aucune fonction ni vue ne lit `funds_model`. Pour un événement du modèle unique, chaque résultat est identique, à l'octet près.

## Branch Strategy

Planification et fusion finale : `feat/modele-unique`. Le worktree de la lane est attribué d'après `lanes.json`.
Dépend de WP03, WP05, WP06, WP16 : `bash <R>/docs/passation-MU/scripts/merge-deps.sh <lettre>` d'abord.

```bash
LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission modele-unique-01MAMQCC
```

## Sous-tâche T032 : État de départ

- Sauvegarde, dans `<scratchpad>/wp07/`, définition, propriétaire, droits, volatilité et `search_path` de chaque objet. Cette copie sert de comparaison finale.
- Requête de contrôle : objets de `pg_proc` et `pg_views` qui contiennent `funds_model`. Attendu : la liste de R-01, plus rien.

## Sous-tâche T033 : Test qui échoue d'abord

- `tests_single_model_functions.sql` : aucune fonction ni vue du schéma `public` ne cite `funds_model` ni `LEGACY`, sauf `event_funds_model_frozen` et la garde de `0146`, retirées par WP13.

## Sous-tâche T034 : Ouverture, caisse, écriture

- `open_event_ledger`, `open_cash_session`, `ensure_other_payment_account`, `post_transaction` : garde la branche `PLATFORM`, retire la condition. `post_transaction` : la garde de conversion s'applique toujours ; aucune autre ligne ne bouge.

## Sous-tâche T035 : Couverture, position, dette

- `check_issuance_coverage`, `closing_new_conditions`, vues `issuance_coverage`, `platform_cash_position`, `desk_debt`, `operator_payout_justification` : retire le filtre. Le filtre écartait les grands livres `LEGACY` ; vérifie qu'il n'écartait rien d'autre, comme `OPERATOR_BILLING`.
- Mêmes colonnes, même ordre, mêmes droits pour les vues (`CREATE OR REPLACE VIEW`).

## Sous-tâche T036 : Versements

- `create_payout_batch`, `create_payout_batch_core`, `enter_payout_result`, `settle_payout`, `validate_payout`, `validate_payout_result`, `payout_transition_guard`, `ops_prepare_due_payouts`, `royalty_payout_link_guard`.
- `settle_payout` permettait le règlement à une personne dans l'ancien modèle : après ce lot, aucun appel ne règle un versement seul (FR-004, ADR-397). Prouve-le en appelant chaque fonction ouverte à `cashless_app`. S'il ne reste aucun usage légitime, refuse l'appel direct et signale-le : c'est un renforcement.

## Sous-tâche T037 : Comparaison et mesure

- Diff définition par définition avec la sauvegarde : seules les lignes annoncées changent. Mets la liste dans la note.
- Batterie pgTAP complète, puis `payment-latency.spec.ts` seule, avant et après, sur la même machine (NFR-002).

## Sous-tâche T083 : Justificatif d'un versement refait (ADR-431, OP-N389)

- Ajout du porteur du 24/12/2026. Section séparée en fin de `0147`, et suite `tests_payout_justification_retry.sql` écrite d'abord, en échec.
- `operator_payout_justification` : la part de `L-OPE-VERS` venue d'un `PAYOUT_FAILED` est remplacée par les lignes du versement échoué, sur un versement `PREPARED`, `BLOCKED` ou engagé. Cas à prouver : aucun échec (lignes identiques à avant), un échec, deux échecs, échec puis nouveaux droits arrivés entre-temps.
- Le total reste égal au montant du versement dans chaque cas : `validate_payout` le relit ici. Mêmes colonnes, même ordre, mêmes droits. Aucune écriture au grand livre ne change ; si la vue ne suffit pas, arrête-toi et signale-le.

## Definition of Done

- Aucun objet ne lit plus `funds_model`, hors les deux exceptions
- Droits identiques : `tests_execute_grants.sql` verte sans changement
- Suites de la base et suites d'argent de l'API vertes
- ESLint, Prettier et typecheck verts sur les fichiers touchés ; mutations notées ; compte rendu conforme à la fiche

## Risques et sécurité

- **À faire relire par une personne** : `post_transaction`, vues de position et de versement, fonctions de versement.
- Partir d'une vieille définition effacerait des corrections : `0136`, `0137`, `0140`, `0145` ont repris plusieurs de ces fonctions.
- Tout écart qui affaiblit la sécurité est soumis au porteur avant d'être codé.

## À tenter de casser (relecteur)

- Une correction récente perdue dans un corps repris
- Un versement réglé par une seule personne en appelant la base sous `cashless_app`
- Une vue qui montre désormais un grand livre `OPERATOR_BILLING`
