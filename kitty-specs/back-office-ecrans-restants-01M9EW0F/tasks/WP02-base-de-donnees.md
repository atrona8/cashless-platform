---
work_package_id: WP02
title: Base de données de la mission
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-005
- FR-006
- FR-012
- FR-016
- FR-017
- C-003
- C-005
- C-006
planning_base_branch: feat/back-office-ecrans-restants
merge_target_branch: feat/back-office-ecrans-restants
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecrans-restants. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecrans-restants unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecrans-restants-01M9EW0F
base_commit: a4a0a7a6c8fb822c27200180d2ed25dc8ff9edb3
created_at: '2026-12-10T03:32:58.104462+00:00'
subtasks: [T008, T009, T010, T011, T012, T013, T014, T015]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-10T05:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent:
- packages/ledger-sql/migrations/0116_sale_reversal_requests.sql
- packages/ledger-sql/migrations/0117_wallet_unblock_operator.sql
- packages/ledger-sql/migrations/0118_closing_reminders.sql
- packages/ledger-sql/migrations/0119_notifier.sql
- packages/ledger-sql/migrations/0120_sms_account_cashier_code.sql
- packages/ledger-sql/tests/tests_14m_reminders.sql
- packages/ledger-sql/tests/tests_14m_reversal_requests.sql
- packages/ledger-sql/tests/tests_14m_rights.sql
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0116_*.sql
- packages/ledger-sql/migrations/0117_*.sql
- packages/ledger-sql/migrations/0118_*.sql
- packages/ledger-sql/migrations/0119_*.sql
- packages/ledger-sql/migrations/0120_*.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/roles.sql
- packages/ledger-sql/tests/tests_14m_*.sql
- packages/ledger-sql/tests/tests_9b_rights.sql
- packages/ledger-sql/tests/tests_10a_rights.sql
- packages/ledger-sql/tests/tests_14k_rights.sql
- packages/ledger-sql/tests/tests_execute_grants.sql
- packages/ledger-sql/tests/tests_psp_topups.sql
- packages/ledger-sql/tests/tests_payments.sql
role: implementer
tags: []
---
# Work Package Prompt: WP02 — Base de données de la mission

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14m/fiche-implementation.md`**,
**`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-ecrans-restants-01M9EW0F`), ce prompt, puis seulement :

- `<M>/data-model.md` (source), `<M>/contracts/interfaces-lots.md` § 4 (signatures exactes), `<M>/research.md` R1 à R4, R6
- modèles : `migrations/0112_stand_calls.sql` (table, RLS, fonctions DEFINER), `0033_payments.sql` l. 341-508 (`assert_reversible`), `0042_wallet_block_causes.sql` l. 99-148 (`unblock_wallet`), `0037` (`psp_operator_admin`), `0084` (`closing_new_conditions`), `0111` (réglages d'e-mail, RLS), `post-roles.sql` § 20 et § 21
- règle : ne jamais modifier les `.sql` générés (`gen_tests.py`, `gen_golden.py`) ; vérifier que les suites touchées ne le sont pas

## Branch Strategy

Planification sur `feat/back-office-ecrans-restants` ; fusion finale dans `feat/back-office-ecrans-restants`. L'espace de travail (worktree de lane) est attribué par
`lanes.json` ; ne pas choisir de base à la main. Commande : `spec-kitty agent action implement WP02 --agent claude
--mission back-office-ecrans-restants-01M9EW0F`. Dépendances : aucune.

## Objective

Base de données de la mission : voir les sous-tâches ; exigences FR-001, FR-002, FR-005, FR-006, FR-012, FR-016, FR-017, C-003, C-005, C-006.

## Subtasks

### T008 — 0116 demandes d'annulation

Table `sale_reversal_request` (data-model), RLS forcée, index unique partiel `(transaction_id) WHERE
status='PENDING'`, index de lecture. `sale_reversal_request_create` : terminal ACTIVE, session ouverte de ce terminal,
vendeur actif non bloqué, vente PURCHASE de ce terminal et de ce vendeur, non annulée, événement LIVE, **délai
dépassé** (sinon refus : utiliser l'annulation ordinaire). `sale_reversal_request_decide` : `FOR UPDATE`, `PENDING`
seulement (sinon code distinct), relit que `p_user` est une personne ACTIVE avec `SUPERVISOR` de portée EVENT non
retiré sur l'événement. Déclencheur `AFTER UPDATE OF status ON event` : demandes `PENDING` → `REFUSED`,
`refusal_reason='EVENT_CLOSED'` quand l'événement quitte LIVE/CLOSING. Codes SQL : numéros libres
(`apps/api/src/errors/sqlstate-map.ts`, jamais CL065 à CL070), à lister dans le rapport pour WP03.

### T009 — `assert_reversible` à 7 paramètres

`DROP` puis `CREATE` avec `p_request uuid DEFAULT NULL` ; mode `SUPERVISOR_REQUEST` (research R1) qui lève délai et
session ouverte, exige la demande `VALIDATED` décidée dans la transaction (`decided_at >= now()`), terminal et vendeur
identiques. Les appels positionnels à 6 arguments restent valides (le prouver). `record_reversal_request_attribution`.
Mettre à jour les GRANT/REVOKE à la nouvelle signature (`post-roles.sql` § 6 et § 22).

### T010 — 0117 `unblock_wallet`

`CREATE OR REPLACE` : corps de 0042 identique sauf `psp_operator_admin` pour l'auteur et le valideur (distincts) ;
garder le refus hors événement (CL023) ; message mis à jour.

### T011 — 0118 rappels

Tables `event_reminder`, `staff_notification`, `notification_delivery` (data-model), RLS. Fonction
`ops_issue_closing_reminders(p_now)` (SECURITY DEFINER, sans `assert_tenant`, horloge `clock_timestamp()` si `p_now`
nul) : cadence de research R3 (LIVE tardif : `ends_at`+1 h puis +6 h ; étapes suivantes : quotidien si les conditions
de l'étape suivante sont remplies, via une fonction `ops_*` qui réutilise `closing_new_conditions` ; date limite de
synchronisation dépassée : quotidien) ; escalade unique au lieu du 4e rappel ; destinataires (ORGANIZER_ADMIN de
l'organisateur, puis OPERATOR_ADMIN du prestataire, personnes ACTIVE, attributions non retirées) ; notifications
`ON CONFLICT DO NOTHING` ; livraisons `PENDING` par canal ; `FOR UPDATE SKIP LOCKED` ; un seul cran par passage ;
résolution quand l'étape est atteinte.

### T012 — 0119 `notifier`

Type `delivery_job` et fonctions `ops_claim_deliveries` (bail `claimed_until`, `SKIP LOCKED`, 5 tentatives, attente
croissante, rend les champs du § 4 des interfaces, secret SMTP et SMS **scellés** seulement), `ops_finish_delivery`.

### T013 — 0120 compte SMS et code du caissier

`operator_sms_account` (CHECK actif ⇒ secret et essai réussi sur la version courante ; essais récents pour la limite
5 / 10 min) avec politique nominative pour `cashless_platform` ; `cashier_activation_code` (empreinte seule, un code
ouvert par caissier).

### T014 — Droits

`roles.sql` : `cashless_notifier` (LOGIN, aucun droit de table). `post-roles.sql` § 22 : `cashless_app` (SELECT et
EXECUTE nécessaires), `cashless_maint` (EXECUTE `ops_issue_closing_reminders`), `cashless_notifier` (EXECUTE des deux
fonctions seulement), `cashless_platform` (compte SMS, rien d'autre). **Aucun nom de rôle dans une migration.**

### T015 — pgTAP

`tests_14m_rights.sql` (droits exacts par rôle, public refusé, `cashless_notifier` sans table),
`tests_14m_reversal_requests.sql` (une demande en attente, décision concurrente, superviseur hors portée refusé,
déclencheur de clôture, nouveau mode), `tests_14m_reminders.sql` (cadence aux bornes à la seconde, escalade unique,
`SKIP LOCKED`). Inventaires de rôles à jour (`tests_9b_rights.sql`, `tests_10a_rights.sql`, `tests_14k_rights.sql`,
`tests_execute_grants.sql`) : **ne jamais attendre `cashless_bo_app`** (rôle de la base de développement). Mettre à jour
`tests_psp_topups.sql` (déblocage par OPERATOR_ADMIN) et `tests_payments.sql` (signature). Rejouer sur un PostgreSQL
neuf (`docker run --rm -p 55439:5432 postgres:17`) : `npm run migrate`, puis pgTAP complet.

## Owned files

- `packages/ledger-sql/migrations/0116_*.sql`
- `packages/ledger-sql/migrations/0117_*.sql`
- `packages/ledger-sql/migrations/0118_*.sql`
- `packages/ledger-sql/migrations/0119_*.sql`
- `packages/ledger-sql/migrations/0120_*.sql`
- `packages/ledger-sql/post-roles.sql`
- `packages/ledger-sql/roles.sql`
- `packages/ledger-sql/tests/tests_14m_*.sql`
- `packages/ledger-sql/tests/tests_9b_rights.sql`
- `packages/ledger-sql/tests/tests_10a_rights.sql`
- `packages/ledger-sql/tests/tests_14k_rights.sql`
- `packages/ledger-sql/tests/tests_execute_grants.sql`
- `packages/ledger-sql/tests/tests_psp_topups.sql`
- `packages/ledger-sql/tests/tests_payments.sql`

## Definition of Done

- Migrations rejouées sur cluster vierge ; pgTAP complet vert sur base neuve (pas la base partagée) ; aucun rôle nommé
  dans une migration ; codes SQL listés pour WP03
- `npm run lint` et `npm run typecheck` à 0 (code de sortie lu, jamais à travers `| tail`) ; tests du lot verts sur la
  base du lot ; rapport : fichiers touchés, écarts (et pourquoi), commandes lancées et résultats, fichiers à faire
  relire par une personne

## Reviewer guidance

- Vérifier les `owned_files` (et les seules éditions hors lot admises de `interfaces-lots.md` § 9), l'absence de droit
  élargi hors du plan, de secret journalisé, de texte en dur, de saisie libre d'une valeur connue ; cinq langues.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (le faire échouer une fois en retirant la garde).
