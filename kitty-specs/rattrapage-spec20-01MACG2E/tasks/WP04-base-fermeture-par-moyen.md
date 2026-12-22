---
work_package_id: WP04
title: 'Base : comptage par moyen et dette (0124)'
dependencies:
- WP03
requirement_refs:
- FR-110
- FR-111
- FR-112
- NFR-001
- C-001
- C-005
- C-006
planning_base_branch: feat/rattrapage-spec20
merge_target_branch: feat/rattrapage-spec20
branch_strategy: Planning artifacts for this mission were generated on feat/rattrapage-spec20. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/rattrapage-spec20 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-rattrapage-spec20-01MACG2E
base_commit: ca416641b8aefe8e0a03cb28160ec4c5ab48eee8
created_at: '2026-12-21T19:40:41.639355+00:00'
subtasks:
- T016
- T017
- T018
- T019
- T020
phase: Phase 1 - Base de données
agent: claude
history:
- at: '2026-12-21T15:00:00Z'
  by: claude
  action: repris de guichet-deux-detenteurs-01M9K9KD/WP02 (mission RS, ADR-412)
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0137_cash_close_by_method.sql
- packages/ledger-sql/tests/tests_cash_close_by_method.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0137_cash_close_by_method.sql
- packages/ledger-sql/tests/tests_cash_close_by_method.sql
role: implementer
---
# Work Package Prompt: WP04 : Base, comptage par moyen et dette (`0137`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-RS/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces-guichet.md` §0, §1.2, §1.4 (ligne `CASH_CLOSE`), §1.5 ; `<M>/data-model-guichet.md` (`cash_session_other_count`,
  vues, écritures) ; `<M>/research/guichet.md` R-08, R-09 ; le corps de `0136` de WP03 (`other_payment`, comptes `A-AUTRE-*`),
  disponible après `merge-deps.sh` ;
- dernières définitions à reprendre : `begin_cash_close` **`M/0059_edge_handover.sql:347-413`** (pas `0040:19`) ;
  `finish_cash_close` `M/0036_cash_sessions.sql:423-489` ; `count_cash_session` `M/0036:316-358` (modèle de la fonction
  d'écriture des comptes) ; `closing_new_conditions` `M/0107_conversion_guard.sql:308-377` (bloc `SETTLING`,
  `:329-345`) ; vue `desk_debt` `M/0108_platform_views_payout.sql:46-72` ; tables et RLS `M/0036:121-155` ;
- tests modèles : `tests/tests_cash_sessions.sql` (comptage, fermeture, `CL041`), `tests_closing_conditions.sql`,
  `tests_desk_debt_open_at.sql`, `tests_conversion_guard.sql` (condition `DESK_DEBT_OPEN`).

> **Les corrections E4 de `interfaces-guichet.md` §0 (11/12/2026) priment sur ce prompt** (dernières définitions,
> fonctions d'écriture, répartition des fichiers, frais sur `TOPUP_OTHER`).

> **Mission RS** : prompt repris de la mission C (11/12/2026). Les numéros de ligne et les comptes (opérations du
> contrat, tests) sont indicatifs : la mission 14o et les audits ont changé `openapi.yaml` et plusieurs fichiers depuis.
> Revérifie-les avant de t'y fier.

## Objective

Une session de caisse ne ferme que si le caissier a déclaré, au dernier comptage, un total pour chaque moyen « Autre »
utilisé ; la fermeture contrôle `CASH_CLOSE` moyen par moyen ; la dette du guichet (vue `desk_debt` et condition
`DESK_DEBT_OPEN`) compte les comptes `A-AUTRE-*`. Aucun comportement en espèces seules ne change (suites actuelles
vertes, sans changement d'attente).

## Branch Strategy

- Planification et fusion : `feat/rattrapage-spec20`. Dépend de WP03 : `bash <R>/docs/passation-RS/scripts/merge-deps.sh
  <lettre>` depuis la racine du dépôt avant de coder (`0136` est nécessaire).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission rattrapage-spec20-01MACG2E`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement ; aucun `GRANT`/`REVOKE`, aucun rôle `cashless_*`, aucun `.sql` généré, aucune
  migration existante. `CREATE OR REPLACE` conserve signature, OID, droits : **ne change ni les paramètres ni le
  `RETURNS TABLE`** de `begin_cash_close` et `finish_cash_close`.
- **Écarts à `interfaces-guichet.md` §1.2 (à signaler dans la note)** :
  1. dernière définition de `begin_cash_close` = `0059:347`, pas `0040:19` ; garde d'autorité de débit (`d2`) et verrou
     du terminal (`a0`) à conserver tels quels ;
  2. `cash_session_count` n'a pas de `count_id` : sa clé est `(cash_session_id, count_no)` (`M/0036:121-131`) ;
     `cash_session_other_count` référence cette paire, clé `(cash_session_id, count_no, other_method)` ;
  3. **`finish_cash_close` doit être redéfinie** (`0036:423`), ce que §1.2 ne dit pas : elle exige
     `v_transit_sum = counted_amount` (`:479`) et traite « compté et théorique nuls » comme sans écriture (`:446`) ; avec
     les totaux « Autre » sur `A-TRANSIT` elle refuserait toute fermeture à moyen « Autre » ;
  4. **aucun chemin d'écriture de `cash_session_other_count` n'est prévu** (§1.3 n'accorde que le `SELECT`) : ajoute la
     fonction `record_other_counts` ci-dessous (WP05 y pose le `GRANT EXECUTE` ; signale-le à l'orchestrateur).
  5. « TOPUP_OTHER attachés » (§1.2) se lit : `other_payment.cash_session_id` (`attach_cash_tx` exige une ligne sur
     `A-CAISSE`, impossible ici).
- Le `CASH_DIFF` (anomalie d'écart d'espèces) reste celui des espèces seules ; aucune anomalie nouvelle pour un écart
  « Autre » (l'écart est imputé au payeur dans `CASH_CLOSE`).

## Subtask T016 : table `cash_session_other_count`, fonction d'écriture

- Table : `cash_session_id`, `count_no`, `other_method` (même liste de cinq valeurs que `other_payment`),
  `declared_amount bigint CHECK (>= 0)`, `operator_id` ; `FOREIGN KEY (cash_session_id, count_no) REFERENCES
  cash_session_count`, PK `(cash_session_id, count_no, other_method)`. RLS `tenant_isolation` forcée (`M/0036:144-155`).
  Déclencheur `BEFORE UPDATE OR DELETE` qui refuse (renforcement léger, à consigner : `cash_session_count` n'en a pas,
  l'immuabilité y vient du retrait des droits).
- `record_other_counts(p_session uuid, p_count_no int, p_actor uuid, p_lines jsonb) RETURNS int` (`SECURITY DEFINER`,
  `search_path = public, pg_temp`, `REVOKE ALL … FROM PUBLIC`, aucun rôle nommé) : même contrôle de session que
  `count_cash_session` (prestataire, session `OPEN` sinon `CL029`, `cash_actor_allowed(…, ARRAY['CASHIER','SUPERVISOR'])`
  sinon `no_data_found`), `p_count_no` est un comptage de cette session fait par `p_actor`, `p_lines` =
  `[{other_method, amount}]` sans doublon, montants ≥ 0, méthode connue ; un moyen **sans achat dans la session**
  est refusé (`CL001` : `cash_session_other_totals` n'a aucune ligne pour lui). Rend le nombre de lignes écrites.
  Un second appel pour le même `count_no` : `CL001` (un comptage ne se complète pas).
- Cas : écriture normale, double appel, moyen inconnu, moyen non utilisé, doublon, montant négatif, session `CLOSING`,
  comptage d'une autre personne, autre prestataire (RLS : aucune ligne visible).

## Subtask T017 : `cash_session_other_totals`

- `cash_session_other_totals(p_session uuid) RETURNS TABLE (other_method text, account_id uuid, expected bigint)` :
  `SECURITY INVOKER`, `STABLE`, `search_path = public, pg_temp`. Un moyen est **utilisé** s'il a au moins une ligne
  `other_payment` pour la session ; `expected` = somme des écritures `A-AUTRE-<suffixe>` de ces achats **moins leurs
  contre-passations** (lignes des transactions `REVERSAL` dont `reverses_id` est l'achat, sur le même compte) ; un moyen
  entièrement contre-passé reste utilisé, `expected = 0` (une déclaration de 0 est alors exigée : choix prudent, à
  signaler). Le compte se retrouve par `code = 'A-AUTRE-' || suffixe` (table des suffixes de `interfaces-guichet.md` §1.1).
- Cas : une session, deux moyens ; achat puis contre-passation ; deux sessions (ne se mélangent pas) ; session sans achat
  « Autre » (aucune ligne) ; session d'un autre prestataire (aucune ligne).
- Piège : ne lis jamais `account_balance` (il cumule toutes les sessions d'un même compte `A-AUTRE`, contrairement à
  `A-CAISSE` propre à un terminal).

## Subtask T018 : `begin_cash_close` : refus CL096

- Reprends `0059:347-413` mot à mot ; ajoute après l'étape « c » (comptage retenu) un contrôle : pour chaque ligne de
  `cash_session_other_totals(s.cash_session_id)`, une ligne de `cash_session_other_count` existe pour le **dernier**
  `count_no`, sinon `RAISE … USING ERRCODE = 'CL096'`. `diff` dans la note.
- Cas : espèces seules sans moyen « Autre » (comportement actuel) ; un moyen utilisé non déclaré `CL096` ; déclaré à 0
  accepté ; déclaré au comptage 1 mais pas au comptage 2 (le dernier fait foi) `CL096` ; moyen déclaré non utilisé
  impossible (T016). `CL041` (fermeur qui a compté) et la garde d'autorité de débit inchangés.

## Subtask T019 : `finish_cash_close`, `desk_debt`, `DESK_DEBT_OPEN`

- `finish_cash_close` (depuis `0036:423-489`) : (a) « sans écriture » seulement si théorique, compté, Σ attendus
  « Autre » et Σ déclarés sont tous nuls ; (b) `v_transit_sum = compté + Σ déclarés` (dernier comptage) ; (c) pour chaque
  moyen, les lignes de la transaction sur le compte `A-AUTRE-m` somment à `−expected(m)` et le solde du compte revient
  à ce qu'il valait hors session (comme le contrôle de `A-CAISSE` à 0 : ici contrôle du seul total de la transaction,
  car le compte est partagé) ; (d) le reste identique (anomalie `CASH_DIFF` sur l'écart d'espèces, rattachement
  `cash_session_tx`, `CLOSED`). Refus : `CL001` « montants de CASH_CLOSE invalides ».
- `desk_debt` : `CREATE OR REPLACE VIEW … WITH (security_invoker = true)` depuis `0108:46-72` : filtre étendu à
  `A-AUTRE-%`, colonne `in_other_accounts` ajoutée **à la fin** (une vue ne se refait pas autrement), `outstanding` =
  `in_cash_desks + in_other_accounts + in_transit` (type et nom inchangés). Les colonnes `deposited` et `written_off`
  gardent leur calcul.
- `closing_new_conditions` : reprise de `0107:308-377`, seul le filtre `a.code` du bloc `SETTLING` gagne `A-AUTRE-%`
  (même détail de message). Cherche aussi tout autre calcul de la dette dans les migrations ≥ 0106 (`git grep
  "A-TRANSIT"` ; ne modifie que ce qui calcule la dette du guichet, signale le reste).
- Cas : session espèces 20 000 + Wave 30 000 déclarés 20 000 et 30 000 → `A-CAISSE` et `A-AUTRE-WAVE` (part de la
  session) à 0, `A-TRANSIT` +50 000, `desk_debt.outstanding` = 50 000 ; manque Wave (28 000 déclarés) → transit +48 000,
  2 000 au payeur ; surplus ; espèces nulles et moyen non nul (écriture quand même) ; tout nul (aucune écriture,
  comportement gardé) ; condition `DESK_DEBT_OPEN` bloquée par un solde `A-AUTRE-*` non fermé puis levée après `CASH_DEPOSIT` ;
  `LEGACY` sans ligne `DESK_DEBT_OPEN` ; suites `tests_closing_conditions.sql` et `tests_desk_debt_open_at.sql` vertes.
- Piège : le contrôle (c) ne doit pas laisser passer une fermeture qui écrit un autre montant que le total attendu, ni
  une écriture qui laisse un solde « Autre » de la session sur le compte.

## Subtask T020 : pgTAP `tests_cash_close_by_method.sql`

- Fichier écrit à la main, gabarit `tests_conversion_guard.sql`. Les écritures de fermeture sont posées par
  `post_transaction` avec les lignes de `interfaces-guichet.md` §1.4 (le constructeur TypeScript est à WP09 : reproduis ses
  lignes à la main). Lanceur : `PGDATABASE=cashless_wp02 bash <R>/docs/passation-RS/scripts/pgtap.sh
  tests/tests_cash_close_by_method.sql`. Couvre T016 à T019 et le non-effet sur les espèces seules.

## Tests

- Test qui échoue avant le code pour chaque règle ; **mutation vérifiée au premier plan** de : `CL096` (contrôle retiré),
  « dernier comptage » (remplacé par « un comptage »), contrôle de transit (b), contrôle par moyen (c), condition
  « sans écriture » (a), filtre `A-AUTRE-%` de `desk_debt` puis de `DESK_DEBT_OPEN`, refus d'écriture hors `OPEN`,
  immuabilité. Suites pgTAP complètes vertes après `reset-db.sh`.

## Definition of Done

- `0137` et son test, lignes ≤ 100 caractères, signatures et `RETURNS TABLE` des fonctions redéfinies inchangés,
  `git status --short` propre, `diff` de `begin_cash_close`, `finish_cash_close`, `closing_new_conditions`, `desk_debt` dans
  la note ; les cinq écarts ci-dessus signalés.

## Risques et points de sécurité

- `begin_cash_close` et `finish_cash_close` sont `SECURITY DEFINER` avec chemin de verrous (terminal, session, solde) :
  ne change pas l'ordre ; fichier **à faire relire par une personne**.
- Un contrôle de fermeture affaibli (déclaration facultative, total non vérifié) est un écart de sécurité : avant de coder,
  le soumettre au porteur (règle 1). La dette « Autre » doit rester bloquante pour `SETTLING`.

## Ce que le relecteur doit tenter de casser

- Fermer une session avec un moyen utilisé non déclaré, déclaré seulement à un ancien comptage, ou déclaré par quelqu'un
  d'autre que l'auteur du comptage.
- Une fermeture dont `CASH_CLOSE` écrit un total différent du déclaré ou de l'attendu, ou qui laisse un solde « Autre » de
  session sur `A-AUTRE-*`.
- Deux sessions de deux terminaux utilisant le même moyen : leurs attendus se mélangent-ils ?
- Une dette « Autre » non fermée qui n'empêche pas `SETTLING` ; une vue `desk_debt` qui perd `security_invoker`.
- Un appel de `record_other_counts` sur une session fermée ou d'un autre prestataire ; un second appel qui écrase.
- Le comportement en espèces seules : une seule ligne de différence de comportement est un constat.
