---
work_package_id: WP02
title: Base - garde de conversion, dette du guichet, passage en créance (0107)
dependencies: [WP01]
requirement_refs:
- FR-002
- FR-004
- FR-005
- FR-006
- FR-008
- C-001
- C-004
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: e5c3f50afd15c6adee339ef8fd4f448d42c156ae
created_at: '2026-12-03T15:51:42.199310+00:00'
subtasks: [T005, T006, T007, T008, T009, T010]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0107_conversion_guard.sql, packages/ledger-sql/tests/tests_conversion_guard.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0107_conversion_guard.sql, packages/ledger-sql/tests/tests_conversion_guard.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP02 : Base, garde de conversion, dette du guichet, passage en créance (`0107`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0, §1.1, §1.2, §1.4, §1.5 en entier (fait foi : noms, messages, SQLSTATE) ;
- `<M>/plan.md` « Précisions du plan » (points 4 à 6) ; `<M>/data-model.md` (transactions, invariants) ;
- dernières définitions : `post_transaction` (`M/0104_refund_guards.sql:24-141`), `closing_new_conditions`
  (`M/0104:301-340`), `set_edge_setting` et `edge_platform_setting_key_check` (`M/0064_edge_fixes.sql:27-46`),
  listes `approval_request_action_check` (`M/0104:234-241`) et `anomaly_kind_check` (`M/0104:243-250`), contrainte
  `journal_transaction_type_check` (KIT:433-439) et la contrainte « types réservés au `BACKOFFICE` » (KIT:454-456).

## Objective

Dans un grand livre `PLATFORM`, aucune UV d'achat n'est émise sans l'écriture de conversion de la même transaction,
et `C-CONVERSION` est soldé à la fin de chaque transaction. Le passage en `SETTLING` est refusé tant que le
détenteur du guichet doit de l'argent. Le type `DESK_DEBT_TO_OPERATOR` (passage en créance) existe, réservé au
`BACKOFFICE` à deux personnes, au modèle `PLATFORM` et à la date d'ouverture. En `LEGACY`, rien ne change.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Dépend de WP01 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- `owned_files` seulement ; aucun rôle nommé, aucun `GRANT` (WP03) ; `.sql` générés et migrations existantes
  intouchés. Listes fermées réécrites en **reprenant toutes les valeurs actuelles** (relève-les sur la base du lot par
  `SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = '…'`, pas d'après une migration).
- `NOT VALID` sur chaque contrainte réécrite (les lignes existantes ne sont pas revérifiées).
- La garde ne regarde que `lg.funds_model = 'PLATFORM'` : un `IF` en tête de bloc ; un grand livre `LEGACY` ne doit
  exécuter aucune requête de plus (vérifie-le en lisant le plan, pas en mesurant).
- Aucun SQLSTATE nouveau ; messages exacts de `interfaces.md` §1.4.

## Subtask T005 — Garde de conversion dans `post_transaction`

- Reprends `M/0104:24-141` **à l'identique**. Après l'insertion des lignes et la boucle `CL007` (avant
  `check_wallet_limits` ou juste après : choisis, justifie), ajoute le bloc `IF lg.funds_model = 'PLATFORM' THEN …`
  avec les trois gardes de §1.4. Lis les lignes de la transaction par `posting` joint à `account` (code
  `C-CONVERSION`, purpose `WALLET_PAID`).
- Garde 2 : pour `TOPUP` et `TOPUP_CASH`, la somme des crédits `WALLET_PAID` (montants négatifs côté crédit : relis la
  convention de signe dans le KIT avant d'écrire) égale la somme des débits de `C-CONVERSION`.
- Garde 3 : `REVERSAL` est admis (il contre-passe les quatre lignes d'un achat) ; `CHARGEBACK` touche-t-il les lignes
  d'achat ? Lis `record_chargeback` (`M/0038`) : s'il ne touche pas `C-CONVERSION`, rien à faire ; sinon signale.
- `edge_counter_op` (passerelle V2) n'est **pas** adaptée (E6) : un test prouve qu'en `PLATFORM` son `TOPUP_CASH`
  est refusé par la garde.

## Subtask T006 — Type `DESK_DEBT_TO_OPERATOR`

- `journal_transaction_type_check` : `DROP CONSTRAINT` + `ADD CONSTRAINT … CHECK (type IN (…toutes les valeurs…,
  'DESK_DEBT_TO_OPERATOR')) NOT VALID`. Même nom.
- Contrainte « types réservés au `BACKOFFICE` » (KIT:456) : ajoute `DESK_DEBT_TO_OPERATOR` à la liste ; même nom,
  `NOT VALID`. La contrainte « `created_by` ≠ `approved_by` en `BACKOFFICE` » existe déjà (KIT:454) : rien à faire.
- Dans `post_transaction` (même `CREATE OR REPLACE` que T005), pour ce type : refus si `lg.funds_model <> 'PLATFORM'`
  (`CL001`), refus si `clock_timestamp() < desk_debt_writeoff_open_at(p_ledger)` (`CL019`, message §1.4). Les lignes
  (`L-OPE-PERTES` débit, `A-TRANSIT` crédit) sont écrites par le constructeur de WP05 ; ici, seulement les gardes.

## Subtask T007 — Action `DESK_DEBT_WRITEOFF`, anomalie `ISSUANCE_COVERAGE_GAP`

- `approval_request_action_check` : mêmes valeurs + `DESK_DEBT_WRITEOFF`, `NOT VALID`.
  `approval_request_platform_scope` inchangée (la demande vit chez le prestataire : `operator_id` non nul).
- `anomaly_kind_check` : mêmes valeurs + `ISSUANCE_COVERAGE_GAP`, `NOT VALID`.

## Subtask T008 — Condition `DESK_DEBT_OPEN`

- Reprends `closing_new_conditions` (`M/0104:301-340`) à l'identique ; ajoute un bloc `IF p_to = 'SETTLING'` : pour
  les grands livres `EVENT` de l'événement en `PLATFORM`, `met` = somme des soldes de `A-TRANSIT` et des `A-CAISSE-*`
  nulle ; `detail` = `Dette du guichet non soldée : <montant> <devise>`. Sans grand livre `PLATFORM` : `met = true`.
- `set_event_status` n'est pas modifié : il lève déjà `CL019` avec `detail` pour toute condition non remplie
  (`M/0104:450-452`). Vérifie-le par un test.

## Subtask T009 — Réglage du délai et `desk_debt_writeoff_open_at`

- `edge_platform_setting_key_check` et la regex de `set_edge_setting` (deux endroits) admettent la clé
  `desk_debt_writeoff_delay_days` (sans devise). `INSERT … ON CONFLICT DO NOTHING` de la valeur 15, commentaire
  « défaut provisoire (§17.2), jamais présenté comme validé ».
- `desk_debt_writeoff_open_at(p_ledger uuid) RETURNS timestamptz` : `event.ends_at` + délai en jours (lit
  `edge_setting_value` ou la table) ; `STABLE`, `SET search_path = public, pg_temp`.

## Subtask T010 — pgTAP : `tests_conversion_guard.sql`

Écris d'abord les cas, constate qu'ils échouent, puis code. Les grands livres de test sont ouverts par
`open_event_ledger` sur un événement `funds_model = 'PLATFORM'` (WP01).

1. `TOPUP` à deux paires (`A-PSP-WAVE` → `C-CONVERSION` → `L-WAL-P`) : accepté ; à une paire (`A-PSP-WAVE` →
   portefeuille) : `CL001` « UV sans conversion » ; `C-CONVERSION` non soldé : `CL001`.
2. `TOPUP_CASH` sur une caisse ouverte, deux paires : accepté ; sans conversion : `CL001`.
3. `PURCHASE` ou `CASH_DEPOSIT` qui touche `C-CONVERSION` : `CL001` (garde 3) ; `REVERSAL` d'un achat : accepté,
   `C-CONVERSION` reste à 0.
4. Même `TOPUP` à une paire sur un grand livre `LEGACY` : accepté (aucun changement).
5. `edge_counter_op('TOPUP_CASH')` sur un grand livre `PLATFORM` : refusé (E6) — si la fonction refuse plus tôt pour
   une autre raison, note laquelle.
6. `DESK_DEBT_TO_OPERATOR` : refusé en `LEGACY` (`CL001`) ; refusé avant le délai (`CL019`) ; refusé hors
   `BACKOFFICE` ou avec une seule personne (contraintes) ; accepté après le délai (fais reculer `ends_at`).
7. `set_event_status(…, 'SETTLING', …)` avec `A-TRANSIT` non nul : `CL019` dont le message nomme le montant ; après
   `CASH_DEPOSIT` du solde : accepté ; dépôt supérieur : `CL007`. En `LEGACY` avec `A-TRANSIT` non nul : la condition
   ne s'applique pas.
8. Listes : `DESK_DEBT_WRITEOFF` et `ISSUANCE_COVERAGE_GAP` acceptées ; une valeur ancienne de chaque liste reste
   acceptée ; `convalidated = false` pour les contraintes réécrites.
9. Réglage : clé acceptée par `set_edge_setting` ; valeur 15 présente.

Suites existantes à relancer sans modification : `tests_closing_conditions.sql`, `tests_payments.sql`,
`tests_psp_topups.sql`, `tests_cash_sessions.sql`, `tests_approvals.sql`, `tests_edge_counter_ops.sql`,
`tests_edge_fixes.sql`, `tests_refund_removal.sql`, puis les deux suites générées.

## Validation (base `cashless_wp02`)

- `reset-db.sh` puis `pgtap.sh` sur la suite nouvelle et la liste ci-dessus.
- Mutations : garde 2 retirée → cas 1 et 2 ; garde 1 → cas 1 ; garde 3 → cas 3 ; `IF funds_model` retiré (garde
  appliquée partout) → cas 4 ; délai retiré → cas 6 ; condition `DESK_DEBT_OPEN` retirée → cas 7.

## Definition of Done

- `0107_conversion_guard.sql`, `tests_conversion_guard.sql` commités ; suites existantes vertes sans retouche ; `diff`
  de `post_transaction` et `closing_new_conditions` dans la note ; mutations notées.
- Compte rendu : convention de signe retenue, place de la garde, comportement de `record_chargeback`, fichiers à
  faire relire par une personne : `0107_conversion_guard.sql` (argent, droits du `BACKOFFICE`).

## Reviewer Guidance

- `diff` des corps repris ; liste fermée : aucune valeur perdue (comparer `pg_get_constraintdef` avant et après).
- Tenter : UV émise par un `TOPUP` à deux paires de montants différents ; `C-CONVERSION` utilisé par un `ADJUSTMENT`
  ou un `ANOMALY_RESOLUTION` ; passage en créance par une seule personne ; passage en `SETTLING` avec une caisse
  encore ouverte (la condition `NO_OPEN_CASH_SESSION` existe déjà en amont : vérifier l'ordre).
