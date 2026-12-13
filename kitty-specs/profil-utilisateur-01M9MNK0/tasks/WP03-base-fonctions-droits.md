---
work_package_id: WP03
title: 'Base : fonctions, statistiques, purge, droits'
dependencies: [WP02]
requirement_refs:
- FR-002
- FR-005
- FR-011
- FR-012
- FR-013
- NFR-003
- NFR-005
- C-007
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: afd739711b76feda9a99817eed63d12717e32103
created_at: '2026-12-12T09:45:32.629686+00:00'
subtasks: [T010, T011, T012, T013, T014, T015]
phase: Phase 2 - Base
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0127_user_profile_functions.sql
create_intent: [packages/ledger-sql/migrations/0127_user_profile_functions.sql, packages/ledger-sql/tests/tests_user_profile_functions.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0127_user_profile_functions.sql, packages/ledger-sql/post-roles.sql, packages/ledger-sql/tests/tests_user_profile_functions.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP03 : Base : fonctions, statistiques, purge, droits

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E4 à E8), §1 entier ; `<M>/research.md` R-04, R-06, R-07 ; `<M>/spec.md` FR-011 à FR-013 ;
- la migration de WP02 (`0126_user_profile.sql`, fusionnée par `merge-deps.sh`) ;
- modèles : `operator_by_public_code` dans `0080_customer_auth.sql` (DEFINER qui ne rend qu'un identifiant),
  `ops_issue_closing_reminders` (migration 0118 : travail de maintenance, `FOR UPDATE SKIP LOCKED`), `ledger_jurisdiction`
  (`schema_grand_livre_cashless.sql:1793`, profil de législation, `rules` jsonb) ;
- tables : `wallet` (`schema_grand_livre_cashless.sql:220` : `customer_id`, `ledger_id`, `last_activity_at`), `ledger`
  (`scope_type`, `scope_id`), `event` (`starts_at`), `party.country_code`, `customer_refresh_token` (`0080:74`) ;
- droits : `packages/ledger-sql/post-roles.sql` sections 22 et 23 (forme, « Rejouable »), et la section de la mission C
  si elle est présente dans la lane ; garde-fous transverses `tests/tests_execute_grants.sql`,
  `tests/tests_definer_search_path.sql`, `tests/tests_default_acl.sql`.

## Objective

`M/0127_user_profile_functions.sql` fournit les fonctions d'accès du personnel (profil, photo, défis du numéro, E4,
E5), la grille de statistiques et la purge ; `post-roles.sql` reçoit la section « Mission K » qui accorde au plus juste
tous les droits de la mission (tables de WP02 comprises).

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Dépend de WP02 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Fonctions `SECURITY DEFINER` : `SET search_path = public, pg_temp` (forme exigée par
  `tests_definer_search_path.sql`) ; `event_audience_stats` est `SECURITY INVOKER`.
- **Toute fonction du personnel vérifie** `app_user.operator_id IS NOT DISTINCT FROM p_operator_id` et `status =
  'ACTIVE'` ; sinon aucune ligne (lecture) ou refus `CL085` (écriture). L'identifiant vient du jeton côté API : la
  fonction ne fait confiance à rien d'autre.
- `post-roles.sql` : nouvelle section numérotée **après** la dernière présente (la mission C ajoute sans doute la 24 :
  prends le numéro suivant ; un conflit de fin de fichier est attendu à la consolidation, l'orchestrateur garde les
  deux). « Rejouable » (`REVOKE` puis `GRANT`).
- Aucun droit plus large que §1.3. Tout besoin d'élargir : arrête-toi et signale-le (règle 1).

## Subtask T010 : profil et photo du personnel

- `staff_profile_get`, `staff_profile_put`, `staff_photo_put`, `staff_photo_get`, `staff_photo_delete` :
  signatures de §1.3. `get` pose `last_activity_at = clock_timestamp()` si la valeur a plus d'un jour (E8) ; `put`
  pose `last_activity_at`, `anonymized_at = NULL`. `phone` et `phone_verified` viennent d'`app_user`.
- `has_photo` = existence d'une ligne `profile_photo ('APP_USER', p_user_id)`.

## Subtask T011 : défis du numéro du personnel

- `staff_phone_challenge_create(p_user_id, p_operator_id, p_phone, p_channel, p_code_hash, p_ttl_seconds)` :
  verrou consultatif sur `(p_operator_id, p_phone)` ; **CL084** si une autre personne **active** du même prestataire
  (ou de la plateforme si NULL) a ce numéro avec `phone_verified_at` non NULL ; **NULL** si la personne a déjà 3 défis
  dans les 15 dernières minutes ; sinon invalide ses défis vivants et insère.
- `staff_phone_challenge_check(p_user_id, p_operator_id, p_challenge_id, p_code_hash)` : défi de la personne, vivant,
  non expiré ; comparaison à temps constant inutile en SQL, mais **aucune** information rendue sur la cause ;
  code faux : `attempts + 1`, `'INVALID'` ; 5e essai faux : invalide, `'BLOCKED'` ; bon code : consomme, revérifie
  CL084 (course), pose `app_user.phone` et `phone_verified_at` dans la même transaction, `'OK'`.

## Subtask T012 : `event_audience_stats`

- `SECURITY INVOKER`, sous la RLS du prestataire de l'appelant. Population et règles : E7 et §1.3. **18 lignes
  toujours** (6 tranches × 3 sexes, ordre fixe), `count` NULL et `masked` vrai si 1 ≤ n ≤ 4. Âge révolu à la date de
  référence (`age(ref, birth_date)`), date de référence = `event.starts_at::date` (UTC) ou `current_date` si NULL.
- Un festivalier qui a plusieurs portefeuilles sur le grand livre compte une fois (`DISTINCT customer_id`).
- Événement absent ou d'un autre prestataire : aucune ligne (l'API rend 404).

## Subtask T013 : `purge_expired_profiles`

- `SECURITY DEFINER`, accordée à `cashless_maint` seul. Échéance par prestataire : `retention_days` du dernier
  `jurisdiction_profile` du pays du prestataire (`rules->>'retention_days'`, entier > 0, sinon **395**).
- Dernière activité (E8) : festivalier = plus récent de `customer_profile.last_activity_at`,
  `max(wallet.last_activity_at)`, `max(customer_refresh_token.created_at)` ; personnel = `staff_profile.last_activity_at`.
- Profils non anonymisés échus : champs à NULL, `anonymized_at`, suppression de la photo et des défis de la personne
  (`staff_phone_challenge`, ou `otp_challenge` `PHONE_CHANGE` du compte). Lot de `p_batch`, `FOR UPDATE SKIP LOCKED`,
  rend le nombre traité. **Prouve par pgTAP qu'elle traverse la RLS forcée sous `cashless_maint`** ; si non, arrête-toi
  et signale-le (aucun contournement).

## Subtask T014 : droits

- §1.3 « Droits », mot pour mot, plus `REVOKE ALL … FROM PUBLIC` sur chaque fonction nouvelle. `cashless_app` n'a
  **aucun** droit direct sur `staff_phone_challenge` ni `INSERT/UPDATE/DELETE` sur `staff_profile`.

## Subtask T015 : pgTAP `tests_user_profile_functions.sql`

- Liste exacte des rôles ayant `EXECUTE` sur chaque fonction ; droits de table exacts (sur le modèle de
  `tests_w_whatsapp.sql`) ; `search_path` figé.
- Personnel : une personne de A lit et écrit son profil ; `p_operator_id` faux → aucune ligne / CL085 ; personne de la
  plateforme (`NULL`) lit et écrit le sien ; personne désactivée refusée.
- Défis : 4e demande en 15 min → NULL ; numéro vérifié d'un autre → CL084 ; 5 essais faux → `BLOCKED` ; bon code →
  `phone_verified_at` posé ; code d'un autre défi refusé.
- Statistiques : jeu de 12 femmes 18-24 et 3 hommes 25-34 → 12 visible, la case des hommes masquée ; 5 → visible ;
  18 lignes ; aucun total possible ; autre prestataire → 0 ligne ; profil incomplet exclu.
- Purge : profil échu anonymisé, photo supprimée ; profil récent intact ; `retention_days` absent → 395 ; sous
  `cashless_maint`, à travers la RLS forcée.

## Definition of Done

- `reset-db` puis `pgtap.sh` complet vert (garde-fous transverses compris). Mutations notées.
- Commit, `mark-status T010 … T015`, `align-lane`, `move-task --to for_review`. **Fichiers à faire relire par une
  personne** : `post-roles.sql` (section K), `0127` (fonctions DEFINER).

## Reviewer Guidance

- Une fonction du personnel peut-elle agir pour une autre personne, un autre prestataire, une personne désactivée ?
  La purge peut-elle toucher un profil récent ? Une case de 1 à 4 est-elle déductible ?
