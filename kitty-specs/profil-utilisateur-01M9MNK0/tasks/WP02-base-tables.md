---
work_package_id: WP02
title: 'Base : tables du profil, photo, défis, gardes'
dependencies: []
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-006
- FR-014
- NFR-003
- C-007
planning_base_branch: feat/profil-utilisateur
merge_target_branch: feat/profil-utilisateur
branch_strategy: Planning artifacts for this mission were generated on feat/profil-utilisateur. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/profil-utilisateur unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-profil-utilisateur-01M9MNK0
base_commit: baa8a2c83616c668bd9f2d725e8b2b25793634bb
created_at: '2026-12-12T09:21:12.687988+00:00'
subtasks: [T005, T006, T007, T008, T009]
phase: Phase 2 - Base
agent: claude
history:
- timestamp: '2026-12-12T10:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0126_user_profile.sql
create_intent: [packages/ledger-sql/migrations/0126_user_profile.sql, packages/ledger-sql/tests/tests_user_profile.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0126_user_profile.sql, packages/ledger-sql/tests/tests_user_profile.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP02 : Base : tables du profil, photo, défis, gardes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-K/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E1, E5, E6, E8), §1.1, §1.2 ; `<M>/data-model.md` ; `<M>/spec.md` FR-003, FR-014 ;
- modèles : `packages/ledger-sql/migrations/0080_customer_auth.sql` l. 1-60 (tables cloisonnées, RLS, `otp_challenge`),
  `0003_identity.sql` l. 1-30 (`app_user`), `0081_refund_requests.sql` l. 100-110 et `0104_refund_guards.sql` l. 245-255
  (`otp_challenge.purpose`, `subject_id`, contraintes `NOT VALID`) ; cherche une éventuelle redéfinition plus récente
  (`grep -n "otp_challenge" packages/ledger-sql/migrations/01*.sql`) ;
- un déclencheur de garde avec SQLSTATE `CLxxx` récent (`grep -ln "RAISE EXCEPTION.*CL07" migrations/`) ;
- pgTAP : `packages/ledger-sql/tests/tests_w_whatsapp.sql` (en-tête, `pg_temp.code`, contrôles de RLS) et
  `tests/_grants_for_tests.sql`.

## Objective

`M/0126_user_profile.sql` crée les tables du profil, de la photo chiffrée et des défis du numéro du personnel,
cloisonnées par prestataire, avec leurs gardes ; elle ajoute `app_user.phone_verified_at` et l'usage `PHONE_CHANGE`
d'`otp_challenge`. **Aucun droit** (WP03 tient `post-roles.sql`), **aucune fonction d'accès** (WP03).

## Branch Strategy

- Planification et fusion : `feat/profil-utilisateur`. Aucune dépendance.
- Worktree de la lane de WP02 seulement.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission profil-utilisateur-01M9MNK0`.

## Périmètre et arbitrages

- Numéro **0126** (E1). Si `0126` existe déjà dans la lane (la mission C ne devrait aller que jusqu'à 0125),
  arrête-toi et signale-le.
- **Aucune migration ne nomme un rôle `cashless_*`.** Pas de `GRANT`, pas de `REVOKE` ici.
- Codes : **CL083** (date future) et **CL085** (prestataire incohérent) seulement ; CL084 est levé par WP03.
- Lignes ≤ 100 caractères ; commentaire d'en-tête à la manière de `0080` (mission, ADR-353, ADR-354, ce que la
  migration fait et ne fait pas).

## Subtask T005 : `customer_profile` et `staff_profile`

- Colonnes et CHECK : `interfaces.md` §1.1, mot pour mot. `staff_profile.operator_id` NULL permis.
- RLS `ENABLE` + `FORCE`, politique `tenant_isolation` comme `0080` (une ligne `operator_id IS NULL` est donc
  invisible sous RLS : voulu, E4).
- CHECK d'anonymisation : `anonymized_at IS NULL OR (birth_date, sex, city, district) IS NULL` (écris-le colonne par
  colonne, la forme ligne `IS NULL` est piégeuse sur PostgreSQL : teste-la).
- Aucune colonne de média, bracelet ou portefeuille (FR-014).

## Subtask T006 : gardes

- Déclencheur `BEFORE INSERT OR UPDATE` sur chaque table de profil :
  - `NEW.birth_date > current_date` → `RAISE EXCEPTION … USING ERRCODE = 'CL083'` (message sans la date) ;
  - `customer_profile.operator_id` ≠ `customer_identity.operator_id` du compte, ou `staff_profile.operator_id`
    distinct (`IS DISTINCT FROM`) de `app_user.operator_id` → **CL085**. La lecture de `customer_identity` /
    `app_user` doit fonctionner sous RLS du même prestataire **et** depuis les fonctions DEFINER de WP03 pour une
    personne de la plateforme : la fonction du déclencheur est `SECURITY DEFINER SET search_path = public, pg_temp`.
- `updated_at = clock_timestamp()` à chaque mise à jour.

## Subtask T007 : `profile_photo` et `staff_phone_challenge`

- Selon §1.1. `profile_photo` : `operator_id` NULL seulement si `owner_type = 'APP_USER'` (CHECK) ; garde CL085 :
  `owner_id` existe pour `owner_type` et son prestataire est `operator_id`.
- `staff_phone_challenge` : CHECK E.164 comme `0080:42`, `attempts BETWEEN 0 AND 5`, `consumed_at`/`invalidated_at`
  exclusifs, `expires_at > created_at`. RLS `ENABLE` + `FORCE`, politique `tenant_isolation`.

## Subtask T008 : `app_user` et `otp_challenge`

- `ALTER TABLE app_user ADD COLUMN phone_verified_at timestamptz` ; déclencheur `BEFORE UPDATE OF phone` : si
  `NEW.phone IS DISTINCT FROM OLD.phone AND NEW.phone_verified_at IS NOT DISTINCT FROM OLD.phone_verified_at`, alors
  `NEW.phone_verified_at := NULL`. Vérifie qu'aucun déclencheur ni règle existants sur `app_user` ne s'y oppose
  (`0003`, `roles.sql`).
- `otp_challenge` : refais `otp_challenge_purpose_check` (`NOT VALID`) avec `('LOGIN','PHONE_CHANGE')` et
  `otp_challenge_purpose_subject` : `LOGIN` ⇒ `subject_id IS NULL`, `PHONE_CHANGE` ⇒ `subject_id IS NOT NULL`.
  Reprends le nom exact des contraintes de leur dernière définition.

## Subtask T009 : pgTAP `tests_user_profile.sql`

Au moins (chaque cas d'abord rouge, mutation vérifiée sur les gardes) :
- RLS activée et forcée sur les 4 tables ; politique unique `tenant_isolation` ; sous un prestataire A, une ligne de B
  invisible ; une ligne `operator_id NULL` invisible.
- `birth_date` future → CL083 ; `1899-12-31` → violation de CHECK ; date du jour acceptée.
- `sex = 'OTHER'` refusé ; `UNDISCLOSED` accepté ; `city` de 81 caractères refusée ; vide refusé.
- Profil d'un compte de A posé avec `operator_id` de B → CL085 ; personne de la plateforme avec `operator_id` non NULL
  → CL085.
- Anonymisé avec un champ non NULL → refus.
- `profile_photo` : `operator_id` NULL pour `CUSTOMER` refusé ; `media_type = 'image/gif'` refusé ; chiffré de
  2 097 152 + 65 octets refusé.
- `app_user.phone` changé sans `phone_verified_at` → remis à NULL ; changé avec → gardé.
- `otp_challenge` : `PHONE_CHANGE` sans `subject_id` refusé ; `LOGIN` avec refusé ; `REFUND_HOLDER` refusé.
- Aucune colonne `media_id`, `wallet_id` dans les tables de profil (FR-014, requête sur `information_schema`).

## Definition of Done

- `reset-db` puis `pgtap.sh tests/tests_user_profile.sql` vert, et `pgtap.sh` complet vert (aucune régression,
  notamment les suites qui touchent `otp_challenge` et `app_user`).
- Mutations notées dans la note (garde CL083, CL085, déclencheur du numéro).
- Commit, `mark-status T005 … T009`, `align-lane`, `move-task --to for_review`.

## Reviewer Guidance

- Une ligne de profil peut-elle être lue ou écrite d'un autre prestataire ? Une personne de la plateforme peut-elle
  être rattachée à un prestataire ? La garde DEFINER a-t-elle un `search_path` figé ?
- Rien qui ressemble à un droit ou à une fonction d'accès (c'est WP03).
