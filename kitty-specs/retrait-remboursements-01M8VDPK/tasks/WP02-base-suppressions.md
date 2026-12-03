---
work_package_id: WP02
title: Base - suppressions, droits et inventaire (0105)
dependencies: [WP01]
requirement_refs:
- FR-001
- FR-008
- FR-010
- NFR-002
- C-001
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: Planning artifacts for this mission were generated on feat/retrait-remboursements. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/retrait-remboursements unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 8f07e46170752bed83c0ded0a545ecf6002bd401
created_at: '2026-12-02T16:19:40.444773+00:00'
subtasks: [T007, T008, T009, T010, T011, T012, T013]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0105_refund_drops.sql, packages/ledger-sql/tests/tests_refund_drops.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0105_refund_drops.sql, packages/ledger-sql/tests/tests_refund_drops.sql, packages/ledger-sql/post-roles.sql, packages/ledger-sql/tests/tests_refund_requests.sql, packages/ledger-sql/tests/tests_refund_transitions.sql, packages/ledger-sql/tests/tests_refund_insert_guard.sql, packages/ledger-sql/tests/tests_iban_sealed.sql, packages/ledger-sql/tests/tests_11a_rights.sql, packages/ledger-sql/tests/tests_11a_bounds.sql, packages/ledger-sql/tests/tests_9b_rights.sql, packages/ledger-sql/tests/tests_execute_grants.sql, packages/ledger-sql/tests/tests_definer_trigger_writers.sql, packages/ledger-sql/tests/tests_offline_rights.sql, packages/ledger-sql/tests/tests_statements.sql, packages/ledger-sql/tests/tests_cash_partial_refund.sql, packages/ledger-sql/tests/tests_replace_cash_due.sql, packages/ledger-sql/tests/tests_cash_sessions.sql, packages/ledger-sql/tests/tests_cash_psp_rights.sql, packages/ledger-sql/tests/tests_edge_counter_ops.sql, packages/ledger-sql/tests/tests_edge_fixes.sql]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 : Base, suppressions, droits et inventaire

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles, base de test, commandes, fin de lot : ne les
redemande pas ici), ce prompt, puis seulement :

- `<M>/interfaces.md` §1.1 et §1.7 à §1.8 (ordre imposé, colonnes gardées, inventaire) ;
- `<M>/contracts/database-changes.md` (étapes 1 à 3 et lignes « Refus attendus » relevant de 0105) ;
- `<M>/research.md` R-04, R-05, R-07 ; `<M>/data-model.md` ; `<M>/spec.md` : FR-001, FR-008, FR-010,
  NFR-002, C-001 ;
- dernières définitions, à retrouver par `grep -n "FUNCTION <nom>(" migrations/*.sql` :
  `import_statement_lines` (`0083` l. 201) et `match_statement_line` (`0083` l. 351) ;
  `open_event_ledger` (`0008` l. 15, ligne `L-ESP-A-RENDRE` l. 68) ; `replace_media` (`0082` l.
  12-67, UPDATE l. 47-48) ; `merchant_account_hot` (kit l. 404-411) ; `release_media` (kit l.
  1360-1380, message l. 1371) ;
- `post-roles.sql` :
  `grep -nE "refund_request|refund_cash_due|open_cash_due|promote_due|anomaly_cash_due"` (l.
  713-715, 738, 1045, 1075-1085, 1120, 1174-1178, 1202, 1286) ;
- modèle de rejeu sur cluster vierge : la mission A,
  `kitty-specs/passerelle-v2-01M8S54V/tasks/WP01-garde-base.md` (section Validation).

## Objective

`refund_request`, ses fonctions, les espèces dues (fonctions, déclencheur, index) et le compte
`L-ESP-A-RENDRE` cessent d'exister ou d'être créés ; le rapprochement des relevés fonctionne sans
`refund_request` ; les comptes de casse ne passent plus en négatif ; `post-roles.sql` ne cite plus
un objet supprimé et se rejoue sans erreur ; un inventaire figé (NFR-002) échoue si un chemin de
sortie d'argent vers un festivalier réapparaît.

**Numéro de migration** : `database-changes.md` parle d'une seule migration
`0104_refund_removal.sql` ; `interfaces.md` §1.1 fait foi : WP01 a écrit `0104_refund_guards.sql`,
ce lot écrit **`0105_refund_drops.sql`**.

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane
  (`lanes.json`) ; dépend de WP01 : `bash <R>/docs/passation-B/scripts/merge-deps.sh <lettre>`
  d'abord (fiche, étape 3).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude`
  `--mission retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Aucun TypeScript, aucun `.sql` généré, aucune migration
  existante, aucun rôle `cashless_*` dans une migration (les droits sont dans `post-roles.sql`, ce
  lot seul).
- **Aucun droit ajouté ni élargi** : `post-roles.sql` ne fait que perdre des lignes. Tout `GRANT`
  nouveau est un écart à soumettre (règle 1). `roles.sql` : la mention de `check_late_claim` est
  retirée par WP01 ; vérifie par `grep` qu'il ne cite aucun objet supprimé ici (la ligne 37 est un
  commentaire sur `anomaly_cash_due_guard` : laisse-la, hors carte, et mentionne-la).
- Ordre de la migration : exactement `interfaces.md` §1.7 (1 à 4). `edge_counter_op` (`0070`) n'est
  **pas** modifiée : OP-N223 est un écart accepté (le découpage échoue, passerelle désactivée par la
  mission A).
- Les références plpgsql ne sont pas suivies par `pg_depend` : un `DROP` réussit et laisse une
  fonction cassée. Preuve exigée par T008/T009 : après la migration,
  `SELECT proname FROM pg_proc WHERE prosrc ~*`
  `'(refund_request|refund_cash_due|open_cash_due_anomaly|promote_due_refund|`
  `anomaly_cash_due_guard)'`
  ne rend que `edge_counter_op` (`0070`, OP-N223 : attendu, jamais modifiée) ; liste le résultat
  dans la note.
- Colonnes gardées (§1.7, dernier paragraphe) : ne les touche pas ; `psp_chargeback.late` reste.
- Tests : C-006 ; une suite entièrement consacrée au domaine retiré (`tests_refund_requests`,
  `tests_refund_transitions`, `tests_refund_insert_guard`, `tests_iban_sealed`,
  `tests_cash_partial_refund`, `tests_replace_cash_due`) est supprimée (`git rm`) **ou** réduite à
  ce qui prouve l'absence ; dans une suite transverse (`11a`, `9b`, `execute_grants`…), seuls les
  cas du domaine retiré partent, jamais l'attente d'un autre domaine. Ajuste chaque `plan(n)`. Greps
  faits au 02/12 : aucune autre suite pgTAP ne cite ces objets.
- `tests_edge_*` (`edge_counter_ops`, `edge_fixes`) comptaient sur le découpage de la recharge :
  OP-N223 accepté, les cas de découpage deviennent la preuve du **nouveau refus** (le test dit ce
  qui échoue et pourquoi), sans toucher aux cas d'un autre domaine. `tests_edge_fixes.sql` ne cite
  aucun terme retiré au 02/12 : vérifie, et si rien n'est à changer, ne le modifie pas.

## Subtask T007 — Rapprochement des relevés sans `refund_request`

- `CREATE OR REPLACE` de `import_statement_lines(jsonb, jsonb)` et
  `match_statement_line(bigint, uuid, uuid, uuid)` repris de `0083` : retire seulement les branches
  qui touchent `refund_request` (l. 282, 307, 323, 365, 376) et la décision « 14 » de rapprochement
  d'une demande. Le reste à l'identique ; `diff` collé dans la note.
- Relis l'enveloppe des décisions : si une décision numérotée suivante dépend de « 14 », signale-le
  sans renuméroter.

## Subtask T008 — Suppression de `refund_request` et de ses fonctions

- Dans l'ordre : `DROP FUNCTION refund_request_operator(uuid)`, `promote_due_refund_requests()`,
  `DROP TABLE refund_request` (emporte déclencheurs, index, RLS), puis
  `refund_request_scope_guard()`, `refund_request_transition_guard()`,
  `refund_request_insert_guard()`. Pas de `CASCADE`.
- Avant : `grep -rn "refund_request" migrations/ post-roles.sql` et `pg_depend` sur la base du lot :
  aucune FK entrante, aucune vue dépendante (R-04) ; sinon, signale.

## Subtask T009 — Suppression des espèces dues

- `DROP FUNCTION refund_cash_due_for_session(uuid, uuid, text, uuid, uuid, uuid)`,
  `refund_cash_due(uuid, uuid, text, uuid, uuid, uuid)`,
  `open_cash_due_anomaly(uuid, uuid, bigint, uuid)` ; `DROP TRIGGER` puis
  `DROP FUNCTION anomaly_cash_due_guard()` ; `DROP INDEX journal_transaction_partial_refund_idx`.
  Relève le nom du déclencheur et de la table par `\d anomaly`. Sans `CASCADE`.

## Subtask T010 — `open_event_ledger`, `replace_media`, `merchant_account_hot`, restitution

- `open_event_ledger(uuid)` sans la ligne `L-ESP-A-RENDRE` : plus aucun compte `CUSTOMER_CASH_DUE`
  pour un nouveau grand livre ; les comptes existants restent (référencés par `posting`).
- `replace_media(uuid, uuid)` sans l'UPDATE d'anomalie (l. 47-48 de `0082`).
- `merchant_account_hot()` : sans la ligne qui force `allow_negative` des comptes de casse (comptes
  existants inchangés). Effet attendu : casse qui ferait passer un compte de casse en négatif →
  `CL007` (nouveau grand livre).
- Fonction de restitution du kit (`release_media`, dernière définition par `grep`) : message sans
  nom `refund_cash_due`, contrôle `CL020` et tout le reste identiques ; la condition sur l'anomalie
  `CASH_TOPUP_OVER_LIMIT` ouverte est conservée telle quelle (anomalies historiques) : signale-le.
- Pour chacune : `diff` contre la dernière définition, signature et attributs identiques, aucun
  `GRANT`.

## Subtask T011 — `post-roles.sql`

- Retire les lignes des objets supprimés (liste des repères ci-dessus), sections datées comprises,
  sans toucher aux autres. Si une instruction groupe un objet supprimé et d'autres (`REVOKE EXECUTE
  ON FUNCTION a, b, c`), garde la même forme sans le nom supprimé.
- Rejeu : sur la base du lot (`reset-db`) **et** sur cluster vierge, comme dans la mission A :
  `docker run --rm -d -p 55439:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17`, puis
  `npm run migrate` avec `DATABASE_URL_OWNER` vers ce cluster et les `CASHLESS_*_PASSWORD` de
  `.github/workflows/ledger-tests.yml` ; rejoue **deux fois** (idempotence) ; arrête le conteneur
  par son identifiant (`docker stop <id>`), jamais `pkill`.

## Subtask T012 — pgTAP : suites des domaines retirés et suites de droits

- Suites de domaine retiré : `tests_refund_requests`, `tests_refund_transitions`,
  `tests_refund_insert_guard`, `tests_iban_sealed`, `tests_cash_partial_refund`,
  `tests_replace_cash_due` : supprimées ou réduites (voir plus haut).
- Suites transverses : `tests_11a_rights`, `tests_11a_bounds`, `tests_9b_rights`,
  `tests_execute_grants`, `tests_definer_trigger_writers`, `tests_offline_rights`,
  `tests_statements` (décision « 14 » retirée, reste intact), `tests_cash_sessions`,
  `tests_cash_psp_rights` : retire les cas qui citent un objet supprimé, ajuste `plan(n)`, ne change
  aucune attente des autres cas. `tests_execute_grants` et `tests_definer_trigger_writers` recensent
  des fonctions : leurs listes perdent les objets supprimés, rien d'autre.
- Liste, dans la note, chaque cas retiré avec le domaine qui le justifie.

## Subtask T013 — `tests_refund_drops.sql` et inventaire NFR-002

Suite `BEGIN; plan(n); … ROLLBACK;`. Écris les cas avant la migration (ils échouent), puis code. Cas
:

1. `to_regclass('refund_request')` nul ; chaque fonction supprimée absente de `pg_proc` (par nom).
2. `import_statement_lines` et `match_statement_line` : import et rapprochement d'une ligne
   fonctionnent ; aucune référence à `refund_request` dans leur `prosrc`.
3. Nouveau grand livre d'événement : aucun compte `CUSTOMER_CASH_DUE` ; comptes de casse
   `allow_negative` faux ; casse qui ferait passer un compte de casse en négatif : `CL007`.
4. `replace_media` d'un bracelet sans espèces dues : inchangé ; message de restitution sans
   `refund_cash_due`.
5. Inventaire NFR-002 (§1.8) : pour chaque rôle `cashless_*`, aucune fonction exécutable
   (`has_function_privilege`) ne s'appelle `refund_cash_due%`, `refund_request_%`,
   `promote_due_refund_requests`, `check_late_claim` ; aucune ne contient `'WALLET_REFUND'` ni
   `'BREAKAGE_REVERSAL'` dans `prosrc` hors `post_transaction` ; aucune ligne de
   `event_status_transition` ne cite `REFUND_WINDOW`.
6. Borne (règle 3) : le test d'inventaire échoue si une fonction de test nommée `refund_cash_due_x`
   est créée puis rendue exécutable à un rôle (cas construit dans la suite, annulé par `ROLLBACK`).

## Validation (base du lot `cashless_wp02`)

- `PGDATABASE=cashless_wp02 bash packages/ledger-sql/scripts/reset-db.sh` (jouer 0104 et 0105,
  `post-roles.sql` compris, sans erreur), puis
  `PGDATABASE=cashless_wp02 bash <R>/docs/passation-B/scripts/pgtap.sh tests/<f>.sql` pour
  `tests_refund_drops` et chaque suite touchée. La suite de référence générée rougit tant que WP03
  n'est pas fait : relève-le, ne la corrige pas (C-002). Rejeu sur cluster vierge (T011).
- Mutations à noter (au premier plan, `cmp` avec la sauvegarde) : table `refund_request` recréée →
  cas 1 rouge ; branche `refund_request` remise dans `match_statement_line` → cas 2 ; ligne
  `L-ESP-A-RENDRE` remise → cas 3 ; `allow_negative` remis → cas 3 ; `GRANT EXECUTE` d'une fonction
  nommée `refund_cash_due*` → cas 5 et 6.

## Definition of Done

- `0105_refund_drops.sql`, `tests_refund_drops.sql`, `post-roles.sql` et suites alignées commités ;
  rejeu sur cluster vierge réussi deux fois ; `pg_proc.prosrc` sans appel à un objet supprimé ;
  mutations notées.
- Compte rendu : cas retirés par suite, suites supprimées, `diff` des corps redéfinis, fichiers à
  faire relire par une personne (`0105_refund_drops.sql`, retraits de `post-roles.sql` : droits de
  la base), OP-N223 rappelé.

## Reviewer Guidance

- Refaire le `diff` des cinq fonctions redéfinies ; chercher un `GRANT` ajouté ou un `CASCADE`.
- Chercher une fonction plpgsql restante qui nomme un objet supprimé (`prosrc ~*`), y compris dans
  `0070` (`edge_counter_op` : attendu, OP-N223) et lister ce qui reste pour l'arbitrage du porteur.
- Vérifier qu'aucune attente d'un autre domaine n'a changé dans les suites transverses (`git diff`).
- Vérifier qu'aucun `.sql` généré ni migration existante n'est touché, et que `post-roles.sql` ne
  fait que perdre des lignes.
