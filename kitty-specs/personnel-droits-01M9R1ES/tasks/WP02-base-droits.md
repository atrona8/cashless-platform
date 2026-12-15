---
work_package_id: WP02
title: 'Base : droits, réactivation, nettoyage'
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-007
- FR-008
- NFR-001
- NFR-003
- C-003
- C-005
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 061c692510cc3fb99f11c90fe0b8ec324e4a24ca
created_at: '2026-12-13T20:55:44.845562+00:00'
subtasks: [T007, T008, T009, T010, T011, T012, T013]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0128_staff_rights.sql
create_intent: [packages/ledger-sql/migrations/0128_staff_rights.sql, packages/ledger-sql/tests/tests_staff_rights.sql, packages/ledger-sql/tests/tests_role_scope_bound.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0128_staff_rights.sql, packages/ledger-sql/post-roles.sql, packages/ledger-sql/tests/tests_staff_rights.sql, packages/ledger-sql/tests/tests_role_scope_bound.sql, packages/ledger-sql/tests/tests_execute_grants.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP02 : Base : droits, réactivation, nettoyage

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la recopie pas), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E1, E8), §2 (table « qui gère qui »), §3 (fonctions du groupe « Droits ») ;
  `<M>/data-model.md` §2 (`party`, `app_user_guard`, `role_assignment_guard`, `role_assignment`), §4 invariants 1-4, §5.1,
  §6 (migration de retrait) ; `<M>/research.md` R-17, R-18, R-21 ;
- code existant : `migrations/0003_identity.sql` (tables `app_user`, `role_assignment`, déclencheurs `app_user_guard` l.100
  et `role_assignment_guard` l.150, CHECK `role_assignment_role_scope`) et `migrations/0115_backoffice_finition.sql`
  (dernière version des deux gardes : **pars d'elle**) ; `0006_platform_admin.sql` et `0027` pour `create_platform_admin`
  (modèle de fonction du propriétaire qui pose le prestataire ligne à ligne) ; `0004_audit_log.sql` (`actor_id` nullable) ;
- `packages/ledger-sql/post-roles.sql` : section 24 (Mission K, dernière présente) pour la forme, « Rejouable » ;
- garde-fous transverses : `tests/tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`,
  `tests_definer_trigger_writers.sql` ; modèle de pgTAP : `tests/tests_14m_rights.sql`.

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E12** : le rôle de maintenance est `cashless_maint` (coquille de l'`interfaces.md` corrigée, plus d'écart à signaler).

## Objective

`M/0128_staff_rights.sql` : réactivation d'un compte (fonction seule), gardes (dernier `OPERATOR_ADMIN`, `CASHIER` et
`SUPERVISOR` du même événement, événement `CLOSED`), fin des rôles d'événement à la clôture, `party.parent_id` des
commerçants, `user_scope_check`, retrait audité des rôles hors règle. `post-roles.sql` accorde les droits.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Aucune dépendance (parallèle de WP01 et WP06).
- `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission personnel-droits-01M9R1ES`.

## Périmètre et arbitrages

- **Aucun nom de rôle `cashless_*` dans la migration** : tout `GRANT` va dans `post-roles.sql`, section nouvelle
  numérotée après la dernière présente (la mission C peut ajouter la 25 : prends la suivante ; conflit de fin de fichier
  résolu par l'orchestrateur). Rejouable (`REVOKE` puis `GRANT`). Les rôles réels sont `cashless_app`, `cashless_pin`,
  `cashless_maint` (l'`interfaces.md` §3 écrit `cashless_maintenance` : suis le code, signale l'écart).
- Fonctions `SECURITY DEFINER`, `SET search_path = public, pg_temp`, `REVOKE ALL … FROM PUBLIC`. SQLSTATE : `CL086`
  (dernier `OPERATOR_ADMIN`), `CL089`, `CL092` ; `CL001` si la fonction n'est pas le chemin. Jamais `CL065` à `CL085`.
- **Barrière de la règle « qui gère qui » = l'API** (ADR-358, OP-N331) ; la base ne porte que `vendor_admin_allowed`, le
  dernier administrateur et les gardes ci-dessous. CHECK `role_assignment_role_scope` **inchangé** (un pgTAP fige sa
  définition).
- Fichiers partagés : `tests_execute_grants.sql` (listes figées) est à toi ; WP03 y ajoute ses lignes en retouche hors
  carte. `post-roles.sql` : WP03 ajoute une section en fin, après la tienne.

## Subtask T007 : réactivation

- `app_user_guard` : `DISABLED → ACTIVE` accepté **seulement** quand `current_setting('app.reactivating')` égale
  `NEW.id` et que l'appelant est le propriétaire (modèle de la variable posée par une fonction DEFINER) ; tout autre
  chemin : `CL001` (data-model §5.1, R-21).
- `user_reactivate(p_user, p_actor)` (A) : lève `CL001` si la personne est déjà `ACTIVE` ou si `p_actor` ne gère pas la
  cible et n'est pas `OPERATOR_ADMIN` du prestataire (**revérifié en base**, modèle `vendor_admin_allowed`) ; jamais
  `p_actor = p_user`. Elle ne touche à aucune attribution (`revoked_at` conservé : on ne ressuscite rien).

## Subtask T008 : gardes

- `role_assignment_guard` : retirer ou désactiver le dernier `OPERATOR_ADMIN` actif d'un prestataire : `CL086` (même
  verrou d'ensemble que `revoke_platform_admin`, pour la course). `app_user_guard` : désactivation du dernier : `CL086`.
  Fonction d'appui `active_operator_admins(p_operator) → int`.
- Déclencheur `INSERT` sur `role_assignment` : `CASHIER` et `SUPERVISOR` actifs d'une même personne sur un même
  événement : `CL089` ; rôle `SUPERVISOR` ou `CASHIER` sur un événement `CLOSED` : `CL092`.

## Subtask T009 : fin des rôles `EVENT` à `CLOSED`

- Déclencheur sur `event` (passage à `CLOSED`) : retire les `SUPERVISOR` et `CASHIER` de l'événement (`revoked_at`,
  `revoked_by` = la personne, audit `ROLE_REVOKED` raison `EVENT_CLOSED`). **Ne révoque pas `staff_session`** : la table
  naît en WP03 ; WP03 branche la révocation (`EVENT_CLOSED`) sur ce même déclencheur. Note-le dans la migration.

## Subtask T010 : `party.parent_id` des commerçants

- Remplissage par la migration (research R-18) : l'organisateur parent du commerçant (participations). **Contrôle préalable** :
  un commerçant sans organisateur ou avec deux fait **échouer la migration** (`P0001`, liste nommée) : échec voulu.
- Index `party (parent_id)`. `CHECK (party_type <> 'MERCHANT' OR parent_id IS NOT NULL)` posé après le remplissage.
  **Risque à signaler avant de coder le CHECK** : une cinquantaine de fichiers de test créent des commerçants
  (`grep -rl "'MERCHANT'" packages/ledger-sql/tests apps/api/test`). Compte ceux qui n'ont pas de `parent_id` ; si le
  CHECK en casse plus de quelques-uns, **arrête-toi** et soumets les options (ex. `NOT VALID`, valeur par défaut de
  fixture) à l'orchestrateur : ne corrige pas les tests d'autres lots.
- `vendor_admin_allowed(p_operator, p_merchant, p_actor)` : sans `OPERATOR_ADMIN` ; avec l'`ORGANIZER_ADMIN` de
  l'organisateur parent d'un commerçant **interne** (aucune participation `EXTERNAL`, R-18) ; `MERCHANT_ADMIN` inchangé.

## Subtask T011 : `user_scope_check`

- `user_scope_check(p_caller, p_target) → text` (A) : `'MANAGES'`, `'READS'` ou `'NONE'` en **une requête**, temps
  stable (NFR-001) ; descendance : data-model §4 invariant 2 ; jamais `MANAGES` pour soi-même (invariant 4). Index
  nécessaires à 2 000 personnes en < 1 s (NFR-004), prouvés par `EXPLAIN` dans la note du lot.

## Subtask T012 : `retire_out_of_rule_roles`

- Fonction du propriétaire, **appelée une fois par la migration**, `EXECUTE` à personne d'autre (data-model §6) :
  attributions `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN` accordées par un `OPERATOR_ADMIN` qui n'est pas
  `ORGANIZER_ADMIN` de l'organisateur concerné, plus les `SUPERVISOR`/`CASHIER` de portée `ORGANIZER` ; `revoked_by` = la
  personne elle-même (R-17, OP-N336 décidé) ; une ligne `audit_log` `ROLE_REVOKED`, `actor_id` NULL, source
  `MIGRATION_0128`. Conserve `granted_by NULL` de portée `EVENT` et celles d'un `ORGANIZER_ADMIN`. Fin : nombre retiré =
  nombre de lignes d'audit, sinon la migration échoue.

## Subtask T013 : droits et pgTAP

- `post-roles.sql` : `EXECUTE` de `user_scope_check` et `user_reactivate` à `cashless_app` seul ; `active_operator_admins`
  et `retire_out_of_rule_roles` à personne.
- `tests_staff_rights.sql` : réactivation (chemin direct refusé `CL001`, fonction acceptée, rôles retirés non rendus) ;
  `CL086` (retrait et désactivation, en parallèle de deux sessions si possible) ; `CL089`, `CL092` ; fin à `CLOSED` ;
  `parent_id` (échec nommé pour un commerçant à deux organisateurs) ; `user_scope_check` sur la table §2 ; retrait
  hors règle (conformes intacts, SC-002 ; nombre = nombre d'audits).
- `tests_role_scope_bound.sql` : fige la définition du CHECK `role_assignment_role_scope` (ADR-358, OP-N331 : si la base
  durcit la portée, ce test doit être réécrit **avec** un ADR). Met à jour `tests_execute_grants.sql` (listes exactes).

## Points de sécurité du lot

- Écart accepté : ADR-358 / OP-N331 (portée `EVENT` tenue par l'API seule, CHECK large en base). Test de borne :
  `tests_role_scope_bound.sql`.
- Réductions de droits (retrait des rôles hors règle) : renforcement ; consignées par ADR-363 (WP14), pas ici.
- Fichiers à faire relire par une personne : `0128` (fonctions DEFINER sur les droits) et la section de `post-roles.sql`.

## Tests ciblés à lancer

`PGDATABASE=cashless_ewp02 bash packages/ledger-sql/scripts/reset-db.sh`, puis `pgtap.sh` sur `tests_staff_rights.sql`,
`tests_role_scope_bound.sql`, `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`,
`tests_definer_trigger_writers.sql`, `tests_identity.sql`, `tests_platform_admin.sql`, `tests_14m_rights.sql`.

## Ce que le relecteur doit tenter de casser

- Un `UPDATE app_user SET status='ACTIVE'` direct accepté ; `user_reactivate` appelée par la personne elle-même ou par un
  gestionnaire qui ne la gère pas ; la réactivation qui rend un rôle retiré ou d'un événement `CLOSED`.
- Deux retraits simultanés qui laissent zéro `OPERATOR_ADMIN` ; `CASHIER` + `SUPERVISOR` du même événement ; un rôle sur
  événement `CLOSED` ; une migration qui retire un rôle conforme ou oublie l'audit ; `revoked_by` ≠ la personne.
- `user_scope_check` dont le temps ou le résultat diffère entre « hors périmètre » et « inconnu » ; un `GRANT` à `PUBLIC`.

## Definition of Done

- `reset-db` puis tous les pgTAP ci-dessus verts ; `tests_14k_rights`, `tests_9b_rights`, `tests_refund_drops` : rouges
  préexistants, ignorés. Mutations vérifiées (retire chaque garde, constate l'échec, rétablis, `cmp`).
- Commit, `mark-status T007 … T013`, `align-lane`, `move-task --to for_review` (retouches hors carte nommées).
