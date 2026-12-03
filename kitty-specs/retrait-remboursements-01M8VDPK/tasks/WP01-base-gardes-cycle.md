---
work_package_id: WP01
title: Base - gardes sur l'historique et cycle de l'événement (0104)
dependencies: []
requirement_refs:
- FR-002
- FR-006
- FR-007
- FR-011
- FR-012
- NFR-003
planning_base_branch: feat/retrait-remboursements
merge_target_branch: feat/retrait-remboursements
branch_strategy: Planning artifacts for this mission were generated on feat/retrait-remboursements. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/retrait-remboursements unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-retrait-remboursements-01M8VDPK
base_commit: 7905df777aabd3fd9dc8d6a67fc03b9a2139913b
created_at: '2026-12-02T15:56:24.627537+00:00'
subtasks: [T001, T002, T003, T004, T005, T006]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-02T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0104_refund_guards.sql, packages/ledger-sql/tests/tests_refund_removal.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0104_refund_guards.sql, packages/ledger-sql/tests/tests_refund_removal.sql, packages/ledger-sql/tests/tests_closing_conditions.sql, packages/ledger-sql/tests/tests_event_ledger.sql, packages/ledger-sql/tests/tests_enrollment_event_state.sql, packages/ledger-sql/tests/tests_pending_offline_notice.sql, packages/ledger-sql/tests/tests_configuration.sql, packages/ledger-sql/tests/tests_payments.sql, packages/ledger-sql/tests/tests_psp_topups.sql, packages/ledger-sql/tests/tests_backoffice_writes.sql, packages/ledger-sql/tests/tests_platform_scope.sql, packages/ledger-sql/roles.sql]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 : Base, gardes sur l'historique et cycle de l'événement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role :
implementer / Agent : claude). Lis ensuite la fiche commune
`docs/passation-B/fiche-implementation.md` (règles, base de test, commandes, fin de lot : ne les
redemande pas ici), ce prompt, puis seulement :

- `<M>/interfaces.md` §1 en entier (fait foi) ; §7 pour savoir ce que WP03 reprendra ;
- `<M>/contracts/database-changes.md` : tableau « Refus attendus » (la ligne « nouveau grand livre …
  » relève de WP02) ; `<M>/research.md` R-01, R-03, R-07, R-08 ; `<M>/data-model.md` ;
- `<M>/spec.md` : FR-002, FR-006, FR-007, FR-011, FR-012, NFR-003, C-001, C-002, C-003 ;
- dernières définitions, à retrouver par `grep -n "FUNCTION <nom>(" migrations/*.sql` avant de les
  lire : `post_transaction` (`0060` l. 319-455), `record_chargeback` (`0038` l. 1088),
  `record_closing_step`, `closing_new_conditions`, `event_transition_conditions`, `set_event_status`
  (`0084` l. 74-325), `lock_settled_ledger` et `event_status_transition` (kit
  `schema_grand_livre_cashless.sql` l. 3037 et 2983) ;
- contraintes : `0038` l. 1280-1297, `0081` l. 106, kit l. 28 ; `0007` l. 233-251
  (`event_jurisdiction_bounds`).

## Objective

Aucune nouvelle écriture de remboursement de solde ni d'annulation de casse ne passe, par aucun
chemin ; un grand livre `LOCKED` refuse toute écriture ; une contestation carte tardive est refusée
sans rien écrire ; les listes fermées n'acceptent plus les valeurs retirées pour les nouvelles
lignes ; l'événement va de `SETTLING` à `CLOSED` avec la casse en première étape. Les données
passées restent lisibles (D2, C-001).

**Une migration par lot** : `database-changes.md` parle d'un seul `0104_refund_removal.sql` ;
`interfaces.md` §1.1 fait foi : ce lot écrit `0104_refund_guards.sql`, WP02 écrira
`0105_refund_drops.sql`. Le contenu de `database-changes.md` qui relève des suppressions (étapes 1 à
3, `open_event_ledger`, `replace_media`, `merchant_account_hot`, restitution) n'est pas à ce lot.

## Branch Strategy

- Branche de planification et de fusion : `feat/retrait-remboursements`. Worktree alloué par lane
  (`lanes.json`).
- Commande :
  `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude`
  `--mission retrait-remboursements-01M8VDPK`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Aucun TypeScript, aucun `.sql` généré, aucune migration
  existante, aucun `GRANT` ni `REVOKE`, aucun rôle `cashless_*` (`post-roles.sql` est à WP02).
  `CREATE OR REPLACE` garde l'OID et les droits : rien à refaire.
- Ordre de la migration : en-tête (mission B, WP01, ADR-302, ADR-307, ADR-309, D2 à D4, « fichier à
  faire relire par une personne »), puis T001 à T005 dans l'ordre. `DROP FUNCTION check_late_claim`
  vient **après** le `CREATE OR REPLACE` de `post_transaction`.
- **Écart D3 accepté = OP-N222, aucun autre** : un grand livre `LOCKED` ne garde aucune exception
  (ni `BACKOFFICE`, ni contestation). Si tu vois un autre contrôle à retirer ou à reporter, ne le
  code pas : règle 1 de la fiche.
- Tout corps redéfini est repris **à l'identique** de la dernière définition, hors des lignes
  annoncées. Pour chaque fonction : extrais l'ancienne et la nouvelle dans
  `<scratchpad>/wp01-implementation/`, fais un `diff`, colle-le dans la note de lane. Signature,
  retour, `SECURITY`, `search_path`, `#variable_conflict` identiques (ajouter `pg_temp` à un
  `search_path` qui en manque est admis : signale-le).
- Les suites listées sont adaptées selon C-006 : un cas du domaine retiré (réclamation tardive,
  `REFUND_WINDOW`, annulation de casse, remboursement) est **retiré** ou **retourné en preuve du
  refus** ; l'attente d'un cas d'un autre domaine ne change jamais. Greps faits au 02/12 : aucune
  autre suite pgTAP hors lot WP02 ne cite ces termes.
- `tests_event_ledger.sql` 63-66 est instable (fiche) : ne le « répare » pas.

## Subtask T001 — En-tête et garde des types retirés (`post_transaction`)

- Reprends `post_transaction` de `0060` l. 319-455 (14 paramètres). Ajoute, **avant** toute lecture
  de verrou :
  `IF p_type IN ('WALLET_REFUND','BREAKAGE_REVERSAL') THEN RAISE EXCEPTION`
  `'Type d''écriture retiré : % (ADR-302)', p_type USING ERRCODE = 'CL001'; END IF;`
  (message exact de §1.2). La contrainte `journal_transaction.type` n'est pas touchée.
- Contrôle R-01 : vérifie par `grep` qu'aucun autre écrivain SQL de ces types ne subsiste hors
  fonctions supprimées par WP02 (`refund_cash_due` en était le seul) ; signale tout autre.

## Subtask T002 — `LOCKED` ferme tout, `check_late_claim` et `lock_settled_ledger`

- Dans `post_transaction`, le bloc `LOCKED` (l. 374-378) devient :
  `IF lg.status = 'LOCKED' THEN RAISE … CL003` (message existant inchangé). Retire la lecture de
  `late_claims_until` et l'appel à `check_late_claim` (l. 399-402). Le reste (`CL004` en `CLOSING`,
  `CL005`, `CL006`, contrôles de sens) à l'identique.
- `DROP FUNCTION check_late_claim(ledger, text, jsonb)` après le `CREATE OR REPLACE` ; vérifie par
  `grep` dans `migrations/` et dans `pg_proc.prosrc` qu'aucune autre fonction ne l'appelle (sinon,
  signale). `roles.sql` l. 47 cite dans un `REVOKE EXECUTE` rejoué après chaque série (`migrate.ts`)
  : le `DROP` ferait échouer le rejeu. Retire seulement ce nom de la liste (`roles.sql` est ajouté
  aux `owned_files` de ce lot pour cette ligne ; retouche à signaler dans la note, sans nouveau
  droit). Contrôle `grep check_late_claim` dans `post-roles.sql` : rien.
- `lock_settled_ledger(uuid)` (kit l. 3037-3060) : ne pose plus `late_claims_until` (colonne gardée,
  nulle).

## Subtask T003 — `record_chargeback` refuse `p_late`

- `record_chargeback(uuid, text, bigint, boolean DEFAULT false)`, dernière définition `0038` l. 1088
  : si `coalesce(p_late,false)` : `RAISE … CL003` avec « Contestation après verrouillage : non
  écrite avant la mission H (OP-N222) », **avant** toute écriture. La branche qui insère l'anomalie
  `LATE_CHARGEBACK` disparaît. Une contestation non tardive est inchangée.
- Vérifie la contrainte `psp_chargeback_late_anomaly` (`0038` l. 301) : elle ne doit plus pouvoir
  être sollicitée par un chemin applicatif ; si elle gêne un test existant, signale-le sans la
  modifier.

## Subtask T004 — Listes fermées en `NOT VALID`

- Pour les quatre contraintes de `interfaces.md` §1.4 : relève le nom réel par `\d` sur la base du
  lot, puis `ALTER TABLE … DROP CONSTRAINT` et `ADD CONSTRAINT … CHECK (…) NOT VALID` avec la liste
  privée des valeurs retirées (`approval_request_action_check`, `anomaly_kind_check`,
  `otp_challenge.purpose`, `jurisdiction_profile.breakage_destination`). Les autres valeurs de
  chaque liste restent **identiques**.
- Contrôle : `convalidated = false` pour les quatre ; une ligne historique reste lisible.
- `event_jurisdiction_bounds` (`0007` l. 233-251) : vérifie qu'il ne refuse pas un `refund_deadline`
  nul ; sinon signale-le dans la note (ne le modifie pas sans accord).

## Subtask T005 — Cycle `SETTLING → CLOSED`, étapes, conditions

- `event_status_transition` : `DELETE` de `('SETTLING','REFUND_WINDOW')` et
  `('REFUND_WINDOW','CLOSED')`, `INSERT` de `('SETTLING','CLOSED')`. La valeur d'enum reste.
- Réécris de `0084`, selon `interfaces.md` §1.6 : `record_closing_step` (toutes les étapes exigent
  `SETTLING`, étape précédente faite ou sans objet, constante `steps` =
  `ARRAY['BREAKAGE','DEPOSIT_FORFEIT','PROMO_EXPIRY','PITCH_FEES','OPERATOR_FEE','PLATFORM_FEE']`,
  `CL047` pour `OPERATOR_FEE_REGULARIZATION`) ; `closing_new_conditions` (`CLOSING_STEPS_DONE` vers
  `CLOSED` seulement, six étapes, `REFUND_DEADLINE_REACHED` retirée) ; `event_transition_conditions`
  et `set_event_status` (plus de `REFUND_WINDOW`, listes `keep` de `POSITIONS_SETTLED` réduites à
  `LEGAL_BREAKAGE`, branche l. 310-312 revue).
- La valeur `OPERATOR_FEE_REGULARIZATION` reste dans la contrainte de `closing_step.step`.
- Relis `closing_new_conditions`, `event_transition_conditions` et `set_event_status` ligne à ligne
  : chaque mention de `REFUND_WINDOW`, `refund_deadline` ou `CUSTOMER_CASH_DUE` doit être traitée ou
  justifiée dans la note.

## Subtask T006 — pgTAP : `tests_refund_removal.sql` et suites alignées

Écris d'abord les cas, constate qu'ils échouent avant la migration, puis code. Suite
`BEGIN; plan(n); … ROLLBACK;` sur le modèle d'une suite récente. Cas (tableau « Refus attendus » de
`database-changes.md`, part de 0104) :

1. `post_transaction` `WALLET_REFUND` : `CL001` pour chaque source (`ONLINE`, `BACKOFFICE`,
   `OFFLINE_SYNC`) et à chaque statut de grand livre ; `BREAKAGE_REVERSAL` : `CL001` ; aucune ligne
   `journal_transaction` ajoutée.
2. Grand livre `LOCKED` : toute écriture `CL003`, source `BACKOFFICE` comprise ; `late_claims_until`
   nul après `lock_settled_ledger`.
3. `record_chargeback(…, true)` : `CL003`, aucune anomalie, aucune écriture ; version non tardive :
   acceptée.
4. Insertion d'une `approval_request` `WALLET_REFUND`, `LATE_CLAIM`, `LATE_CHARGEBACK` : violation
   de contrainte ; anomalie `LATE_CHARGEBACK`, `CASH_TOPUP_OVER_LIMIT` : idem ; `otp_challenge`
   `REFUND_HOLDER` ; profil `breakage_destination = 'NONE'` : idem. Une valeur conservée reste
   acceptée (un cas par liste).
5. `set_event_status(…,'REFUND_WINDOW',…)` depuis `SETTLING` : `CL018` ; `SETTLING → CLOSED` avec
   six étapes faites et positions soldées : accepté, grand livre `LOCKED`, `late_claims_until` nul ;
   étape de clôture hors `SETTLING` : `CL019` ; `OPERATOR_FEE_REGULARIZATION` : `CL047` ; `BREAKAGE`
   première, `DEPOSIT_FORFEIT` avant `BREAKAGE` refusée.
6. Borne (règle 3) : aucune ligne de `event_status_transition` ne cite `REFUND_WINDOW`.

Suites existantes : `tests_closing_conditions`, `tests_event_ledger` (l. 291-294 : `REFUND_WINDOW`
attendu `CL019` devient `CL018`, c'est le domaine retiré), `tests_enrollment_event_state`,
`tests_pending_offline_notice`, `tests_configuration`, `tests_payments` (l. 267-275),
`tests_psp_topups` (l. 1141), `tests_backoffice_writes` (l. 24-32), `tests_platform_scope` (l. 203 :
`breakage_destination 'NONE'` à remplacer par une valeur valide ; le cas du refus d'insertion de
`NONE` va dans `tests_refund_removal.sql`). `grep -nE` des termes retirés dans chacune, puis retrait
ou retournement cas par cas, et liste des cas touchés dans la note.

## Validation (base du lot `cashless_wp01`)

- `PGDATABASE=cashless_wp01 bash packages/ledger-sql/scripts/reset-db.sh`, puis
  `PGDATABASE=cashless_wp01 bash <R>/docs/passation-B/scripts/pgtap.sh tests/<f>.sql` pour
  `tests_refund_removal` et chaque suite du lot ; puis la suite de référence générée
  (`tests_grand_livre_cashless.sql`) : **elle rougit** (blocs de remboursement, fenêtre) tant que
  WP03 n'est pas fait ; relève les échecs, ne les corrige pas (C-002).
- Mutations à noter (une par contrôle, au premier plan, `cmp` avec la sauvegarde) : garde de type
  retirée de `post_transaction` → cas 1 rouge ; exception `BACKOFFICE` rétablie sur `LOCKED` → cas 2
  ; `p_late` accepté → cas 3 ; une contrainte laissée sans `NOT VALID` ou sans la valeur retirée →
  cas 4 ; transition `REFUND_WINDOW` rétablie → cas 5 et 6 ; ordre des étapes inversé → cas 5.
- Pas de rejeu sur cluster vierge pour ce lot (aucun droit touché) ; WP02 le fait pour les deux
  migrations.

## Definition of Done

- `0104_refund_guards.sql` et `tests_refund_removal.sql` commités ; suites existantes alignées sans
  changement d'attente hors domaine retiré ; `diff` de chaque corps redéfini dans la note ;
  mutations notées.
- Compte rendu : cas retirés ou retournés par suite, points signalés (`event_jurisdiction_bounds`,
  autre écrivain de type retiré, `psp_chargeback_late_anomaly`), fichiers à faire relire par une
  personne : `0104_refund_guards.sql` (clôture, grand livre verrouillé), et OP-N222 rappelé comme
  seul écart.

## Reviewer Guidance

- Refaire le `diff` de chaque fonction contre sa dernière définition ; tout écart autre que ceux
  annoncés est bloquant. Chercher une exception restante sur `LOCKED` (tentative : écrire en
  `BACKOFFICE`, contester tard).
- Vérifier que `NOT VALID` est posé et que les valeurs conservées restent acceptées.
- `git diff` des suites : aucune attente d'un autre domaine modifiée ; aucun `GRANT`, aucun rôle
  nommé, aucun `.sql` généré ni migration existante touché.
