---
work_package_id: WP01
title: Base - modèle plateforme (0106)
dependencies: []
requirement_refs:
- FR-001
- FR-009
- FR-010
- C-003
- C-006
planning_base_branch: feat/conversion-uv
merge_target_branch: feat/conversion-uv
branch_strategy: Planning artifacts for this mission were generated on feat/conversion-uv. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/conversion-uv unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-conversion-uv-01M8VE70
base_commit: 6bb0c60a19bcecced63d51cea75b0a6213ae5697
created_at: '2026-12-03T15:36:20.103512+00:00'
subtasks: [T001, T002, T003, T004]
phase: Phase 1 - Base de données
agent: claude
history:
- timestamp: '2026-12-03T16:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0106_platform_ledger.sql, packages/ledger-sql/tests/tests_platform_ledger.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0106_platform_ledger.sql, packages/ledger-sql/tests/tests_platform_ledger.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP01 : Base, modèle plateforme (`0106`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-J/fiche-implementation.md` (règles, base de test, commandes, fin
de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E1, E6, E7), §1.1 à §1.3 en entier (fait foi) ;
- `<M>/data-model.md` (comptes du grand livre `PLATFORM`) ; `<M>/plan.md` « Précisions du plan » ;
- dernières définitions : `open_event_ledger` (`M/0105_refund_drops.sql:223-299`), `open_cash_session`
  (`M/0036_cash_sessions.sql:221-310`), `open_psp_accounts` (`M/0037_psp_configurations.sql:577-593`).

## Objective

Un événement dont `event.funds_model = 'PLATFORM'` ouvre un grand livre `PLATFORM` : la plateforme est émettrice et
titulaire de `A-BANQUE` (et des `A-PSP-*` par `open_psp_accounts`, inchangée), le détenteur du guichet est titulaire
de `A-TRANSIT` et des `A-CAISSE-*`, et le compte de passage `C-CONVERSION` existe. Tout le reste (événement
`LEGACY`, grands livres existants, toutes les suites actuelles) est **inchangé à l'octet près**.

## Branch Strategy

- Planification et fusion : `feat/conversion-uv`. Worktree alloué par lane (`lanes.json`).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission conversion-uv-01M8VE70`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Aucun TypeScript, aucun `.sql` généré, aucune migration existante, aucun
  `GRANT`/`REVOKE`, aucun rôle nommé (droits : WP03). `CREATE OR REPLACE` garde l'OID et les droits.
- `ledger_desk_holder` est une fonction **nouvelle** : ses droits viennent de WP03 (`post-roles.sql`). Si
  `open_cash_session` (`SECURITY DEFINER`) l'appelle, le droit d'exécution de `cashless_app` n'est pas requis.
  Déclare-la `SECURITY INVOKER`, `STABLE`, `SET search_path = public, pg_temp`.
- Tout corps redéfini part de la dernière définition ; `diff` dans la note de lane ; seules les lignes annoncées
  changent.

## Subtask T001 — Colonnes `funds_model`

- En-tête de `0106_platform_ledger.sql` : mission J, WP01, ADR-313, P1 et P6, E1 et E7, « fichier à faire relire
  par une personne ».
- `ALTER TABLE event ADD COLUMN funds_model …` et `ALTER TABLE ledger ADD COLUMN funds_model …`, exactement comme
  `interfaces.md` §1.3 (défaut `LEGACY`, `CHECK`). Les lignes existantes prennent `LEGACY` : aucun `UPDATE`.
- Déclencheur `event_funds_model_frozen` (`BEFORE UPDATE OF funds_model ON event`) : refuse le changement si un grand
  livre `EVENT` existe pour l'événement (`CL001`, message de §1.3). Fonction `SECURITY INVOKER`.
- Vérifie que la réplication de la passerelle (`M/0063` : déclencheurs `edge_ref_*` sur `event`) ne casse pas avec
  une colonne de plus (lis le déclencheur ; si une liste de colonnes est figée, signale-le sans la modifier).

## Subtask T002 — `open_event_ledger` en `PLATFORM`

- Reprends le corps de `M/0105:223-299`. Lis `ev.funds_model`.
- `LEGACY` : corps actuel **à l'identique** (y compris `issuer` et `holder`), `funds_model` du grand livre = `LEGACY`.
- `PLATFORM` : `INSERT INTO ledger (…, issuer_id, funds_holder_id, funds_model) VALUES (…, plt, plt, 'PLATFORM')` ;
  `holder` (détenteur du guichet) calculé comme aujourd'hui ; dans la liste des comptes, `A-BANQUE` prend le titulaire
  plateforme, `A-TRANSIT` le détenteur du guichet ; ajoute `C-CONVERSION` (§1.3) **seulement** en `PLATFORM`.
- Écris la branche de façon que le `diff` montre clairement le cas `LEGACY` inchangé (par exemple une variable
  `owner_h_bank` / `owner_h_transit` qui vaut `holder` en `LEGACY`).
- `open_psp_accounts` n'est pas touchée : contrôle par un test qu'en `PLATFORM` elle crée les `A-PSP-*` au nom de la
  plateforme.

## Subtask T003 — `ledger_desk_holder` et `open_cash_session`

- `ledger_desk_holder(p_ledger uuid) RETURNS uuid` : titulaire de `A-TRANSIT` du grand livre ; `NULL` si absent.
- `open_cash_session` (`M/0036:221-310`) : à la création de `A-CAISSE-<série>` (l. 268-271), le titulaire devient
  `CASE WHEN lg.funds_model = 'PLATFORM' THEN ledger_desk_holder(lg.id) ELSE lg.funds_holder_id END`. Rien d'autre ne
  change (`posting_cash_desk_guard`, `account_purpose_guard`, inscription `cash_desk`).
- Si `ledger_desk_holder` renvoie `NULL` en `PLATFORM`, refuse (`CL001`, « Caisse : détenteur du guichet introuvable »).

## Subtask T004 — pgTAP : `tests_platform_ledger.sql`

Écris d'abord les cas, constate qu'ils échouent avant la migration, puis code. Modèle : une suite récente
(`tests_refund_drops.sql`), `BEGIN; plan(n); … ROLLBACK;`.

1. Événement `PLATFORM` (organisateur détenteur du guichet) : grand livre `funds_model = 'PLATFORM'`, `issuer_id` et
   `funds_holder_id` = partie `PLATFORM` ; `A-BANQUE` au nom de la plateforme ; `A-TRANSIT` au nom de l'organisateur ;
   `C-CONVERSION` présent (`SUSPENSE`, `CONVERSION`, titulaire nul, non chaud, négatif interdit) ; comptes `L-*`
   identiques à un grand livre `LEGACY` (même liste, mêmes titulaires).
2. Même chose avec `funds_holder = 'OPERATOR'` et `THIRD_PARTY` (détenteur = prestataire, puis tiers).
3. Événement `LEGACY` : grand livre identique à aujourd'hui (comptes, titulaires, pas de `C-CONVERSION`, `issuer`
   lu) : compare à la liste attendue écrite en dur.
4. `open_cash_session` en `PLATFORM` : `A-CAISSE-<série>` au nom du détenteur du guichet ; en `LEGACY` : au nom de
   `funds_holder_id`.
5. `open_psp_accounts` en `PLATFORM` : `A-PSP-*` au nom de la plateforme.
6. `UPDATE event SET funds_model` après ouverture du grand livre : `CL001` ; avant : accepté.
7. Grands livres existants : après migration, `funds_model = 'LEGACY'` pour une ligne insérée avant (insère-la dans
   la suite avant de lire, puis vérifie la valeur par défaut).

Suites existantes à relancer **sans modification** : `tests_event_ledger.sql`, `tests_cash_sessions.sql`,
`tests_psp_configurations.sql`, `tests_platform_scope.sql`, `tests_closing_conditions.sql`, `tests_edge_sync.sql`,
`tests_edge_replication_deferred.sql`. Si l'une rougit, c'est que `LEGACY` a changé : corrige le code, pas le test.

## Validation (base du lot `cashless_wp01`)

- `PGDATABASE=cashless_wp01 bash packages/ledger-sql/scripts/reset-db.sh`, puis
  `PGDATABASE=cashless_wp01 bash <R>/docs/passation-J/scripts/pgtap.sh tests/<f>.sql` pour la suite nouvelle et
  chaque suite listée ; puis `tests_grand_livre_cashless.sql` et `scenario_reference_test.sql` : **verts**.
- Mutations (au premier plan, `cmp` avec la sauvegarde) : `A-BANQUE` laissé au détenteur → cas 1 rouge ;
  `C-CONVERSION` créé aussi en `LEGACY` → cas 3 ; caisse au nom de `funds_holder_id` en `PLATFORM` → cas 4 ;
  déclencheur de gel retiré → cas 6.

## Definition of Done

- `0106_platform_ledger.sql`, `tests_platform_ledger.sql` commités ; suites existantes vertes sans retouche ; `diff`
  des deux fonctions redéfinies dans la note ; mutations notées.
- Compte rendu : points signalés (réplication de la passerelle), fichiers à faire relire par une personne :
  `0106_platform_ledger.sql`.

## Reviewer Guidance

- Refaire le `diff` de `open_event_ledger` et `open_cash_session` : en `LEGACY`, aucun écart.
- Chercher un chemin où un grand livre `PLATFORM` naît sans `C-CONVERSION` ou avec `A-BANQUE` hors plateforme.
- Vérifier qu'aucun `UPDATE` de données existantes n'est fait et qu'aucun rôle n'est nommé.
