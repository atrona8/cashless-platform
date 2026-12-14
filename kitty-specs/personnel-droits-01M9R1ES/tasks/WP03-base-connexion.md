---
work_package_id: WP03
title: 'Base : connexion du personnel'
dependencies: [WP02]
requirement_refs:
- FR-009
- FR-010
- FR-011
- FR-013
- FR-014
- FR-015
- NFR-002
- NFR-003
- NFR-005
- C-005
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: a9856d33995aa284f633d070b98105deb92a23f8
created_at: '2026-12-13T21:30:54.329247+00:00'
subtasks: [T014, T015, T016, T017, T018, T019]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/migrations/0129_staff_login.sql
create_intent: [packages/ledger-sql/migrations/0129_staff_login.sql, packages/ledger-sql/tests/tests_staff_login.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0129_staff_login.sql, packages/ledger-sql/tests/tests_staff_login.sql, packages/ledger-sql/tests/tests_vendors.sql, packages/ledger-sql/tests/tests_approvals.sql, packages/ledger-sql/tests/tests_identity.sql, packages/ledger-sql/tests/tests_14m_rights.sql]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP03 : Base : connexion du personnel

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la recopie pas), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E1, E3, E6, E8), §3 **entier** (sauf le groupe « Droits », fait par WP02), §5 (liste fermée) ;
  `<M>/data-model.md` §1 (cinq tables), §2 (`vendor`, `vendor_admin_allowed`), §4 invariants 5-10, §5.2 à §5.5 ;
  `<M>/research.md` R-02, R-09, R-11, R-15, R-16, R-20 ;
- la migration de WP02 (`0128_staff_rights.sql`, fusionnée par `merge-deps.sh` : gardes, déclencheur de clôture, droits) ;
- modèles : `migrations/0120_sms_account_cashier_code.sql` (table `cashier_activation_code` l.58 et
  `cashier_activation_code_issue` l.84 : **le modèle** des codes), `0031_vendors.sql` (`vendor`, vue `vendor_public`,
  `create_vendor` l.151, `set_vendor_pin` l.187, `begin_vendor_pin_check` l.261, `open_vendor_session` l.325),
  `0005_approvals.sql` (`approval_token_use`), `0080_customer_auth.sql:12-20` (RLS d'une table nouvelle) ;
- `post-roles.sql` : la section de WP02 (ta section vient **après**, en fin de fichier) ;
- garde-fous transverses : `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`,
  `tests_definer_trigger_writers.sql` ; pgTAP existants à ajuster : `tests_vendors.sql`, `tests_approvals.sql`,
  `tests_identity.sql`, `tests_14m_rights.sql`.

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E11** : `staff_session.id uuid PK DEFAULT gen_random_uuid()`, `jti text UNIQUE NOT NULL` (data-model 1.4 ajusté).
- **E9** : `cashier_code_attempt`, `cashier_code_consume` et la création du miroir valent pour une personne qui a un rôle
  `CASHIER` **ou** `SUPERVISOR` actif ; `staff_session_open` reste réservé au `CASHIER`.
- **E12** : le rôle de maintenance est `cashless_maint` (coquille de l'`interfaces.md` corrigée).

## Objective

`M/0129_staff_login.sql` : codes d'activation du caissier (fonctions) et du vendeur (table et fonctions), compteurs de
PIN du personnel, comptes miroirs, session du caissier liée au terminal, liaison du jeton d'approbation à l'action. Toute
écriture passe par une fonction `SECURITY DEFINER` étroite ; aucun droit direct d'écriture à `cashless_app`.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP02 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission personnel-droits-01M9R1ES`.

## Périmètre et arbitrages

- Chaque table nouvelle : `operator_id`, `ENABLE` et `FORCE ROW LEVEL SECURITY`, politique `tenant_isolation`, `REVOKE ALL`
  à `cashless_app`. **Aucun nom de rôle dans la migration.** SQLSTATE : `CL087` à `CL091` ; jamais `CL065` à `CL085`.
- Fonctions `DEFINER`, `search_path = public, pg_temp`, `REVOKE … FROM PUBLIC`. Celles qui prennent `p_actor` le
  **revérifient** (modèle `vendor_admin_allowed`). Rôles réels : `cashless_app`, `cashless_pin`, `cashless_maint`
  (l'`interfaces.md` §3 écrit `cashless_maintenance` : suis le code et signale l'écart).
- **Droits dans `post-roles.sql`** : une section ajoutée **en fin de fichier** (retouche hors carte déclarée, WP02 possède
  le fichier) ; **`tests_execute_grants.sql`** : tu y ajoutes tes lignes aux listes figées (retouche hors carte, WP02 le
  possède). Dis-le en une ligne dans la note du lot.
- Un secret n'est jamais en clair : empreintes HMAC des codes, `pin_hash` argon2id du vendeur, **aucun PIN de caissier ni
  de valideur** en base (Keycloak seul, invariant 10). Aucune ligne d'audit ne contient code, PIN ni jeton.

## Subtask T014 : codes du caissier

- `cashier_code_attempt(p_user) → TABLE(code_id, code_hmac)` : `FOR UPDATE`, **compte l'essai avant** de rendre l'empreinte
  du code ouvert (ou NULL), `CL087` au 6e ; `attempts` plafonné à 5 par CHECK (déjà en 0120). `cashier_code_consume(p_user,
  p_code_id, p_actor)` : `used_at`, `CL087` si déjà consommé ou annulé. La comparaison de l'empreinte est **côté API**
  (`timingSafeEqual`, WP07) : la base ne compare jamais le code.

## Subtask T015 : codes et fonctions du vendeur

- Table `vendor_activation_code` (data-model §1.1, index unique partiel : un seul code ouvert). Fonctions
  `vendor_code_issue`, `vendor_code_attempt` (`CL090`), `vendor_activate` (P : pose `pin_hash` si NULL, consomme le code),
  `vendor_change_pin` (P : remplace `pin_hash`, ferme les autres sessions, raison `PIN_CHANGED`), `vendor_unlock`
  (`failed_attempts = 0`, `locked_at = NULL`, **`pin_hash` intact** ; refus si `p_actor` est la personne du vendeur).
- Vendeur sans PIN : `vendor.pin_hash` nullable (le CHECK `vendor_pin_hash` reste valable pour une valeur non NULL) ;
  `begin_vendor_pin_check` et `open_vendor_session` traitent `pin_hash IS NULL` comme un PIN faux (réponse unique, essai
  compté) ; `create_vendor` accepte `p_pin_hash` NULL (`SELF_CHOSEN`) ; vue `vendor_public` : `pin_set boolean`.
  `vendor_admin_allowed` est fait par WP02 : ne le redéfinis pas.

## Subtask T016 : compteurs du PIN du personnel

- Table `staff_pin_lock` (§1.3, CHECK `failed_attempts = 5 ⇔ locked_until` posé). `begin_staff_pin_check(p_user, p_device)
  → text` : **incrémente avant** la vérification (verrou de ligne), pose `locked_until = now() + 15 min` au 5e essai, rend
  `'OK'` ou `'REFUSED'` **sans distinguer** verrouillé, désactivé, sans rôle `CASHIER`/`SUPERVISOR` sur l'événement du
  terminal ; `CL088` si verrouillé. `staff_pin_check_ok` remet à zéro ; un essai après l'échéance remet d'abord à zéro ;
  `staff_unlock(p_user, p_actor)` remet à zéro sans toucher au PIN, `p_actor` ≠ `p_user`, auteur revérifié.

## Subtask T017 : comptes miroirs

- Table `staff_mirror_account` (§1.2). `staff_mirror_upsert(p_user, p_kc_subject, p_enabled, p_pin_set)` ;
  `staff_mirror_reconcile()` (M : lignes où l'état voulu ≠ synchronisé ; `desired_enabled` vrai seulement si la
  personne est `ACTIVE` avec un rôle actif `CASHIER` ou `SUPERVISOR`, **jamais `ORGANIZER_ADMIN`**, OP-N336) ;
  `identify_staff_mirror(p_issuer, p_subject)` sur le modèle d'`identify_person`.

## Subtask T018 : `staff_session` et `approval_token_grant`

- `staff_session` (§1.4) : `staff_session_open` (une session ouverte par couple personne-terminal : l'ancienne passe à
  `REPLACED`), `staff_session_check(p_jti, p_device) → uuid` (NULL si absente, révoquée, expirée ou d'un autre terminal),
  `staff_session_revoke_user(p_user, p_reason) → int`. **Branche** la révocation `EVENT_CLOSED` et `ROLE_REVOKED`
  (dernier rôle `CASHIER` de l'événement) sur les déclencheurs de WP02 ; la désactivation du compte appelle la fonction par
  l'API (WP05).
- `approval_token_grant` (§1.5) : `approval_token_grant_create` (`CL091` si l'approbateur n'a pas le rôle `SUPERVISOR` de
  l'événement du terminal, ou si valideur = appelant) et `approval_token_grant_check(p_jti, p_act, p_act_hash) → uuid`
  (`CL091` si absent, expiré, `act` ou `act_hash` différent ; exige `approval_token_use.operation_id = act`). Ajout seul :
  `UPDATE` et `DELETE` interdits (modèle `approval_token_use`). L'usage unique reste l'`INSERT` de `approval_token_use`.

## Subtask T019 : droits et pgTAP

- Droits (section en fin de `post-roles.sql`) exactement comme la colonne « Rôle / Droit » de §3 : `A` à `cashless_app`, `P`
  à `cashless_pin` seul pour `vendor_activate` et `vendor_change_pin`, `M` à `cashless_maint` seul pour
  `staff_mirror_reconcile`. Aucun `INSERT/UPDATE/DELETE` direct sur les cinq tables pour `cashless_app`.
- `tests_staff_login.sql` : droits de table et de fonction exacts ; `search_path` figé ; code (5 faux → `CL087`, 6e refusé
  même avec le bon code, usage unique, expiré, annulé) ; **20 essais de PIN simultanés : 0 dépassement de 5** (deux
  sessions `dblink` ou boucle d'`UPDATE` verrouillées, au choix, documente-le) ; blocage de 15 min, déblocage, `p_actor` =
  la personne refusé ; session d'un autre terminal → NULL ; jeton rejoué ou d'une autre action → `CL091`.
- Ajuste `tests_vendors.sql`, `tests_approvals.sql`, `tests_identity.sql`, `tests_14m_rights.sql` **sans changer
  d'attente** sauf celles que le lot change (vendeur sans PIN) ; nomme-les dans la note.

## Points de sécurité du lot

- Écarts acceptés : ADR-361 / OP-N334 (`staff_session` en base), ADR-362 / OP-N335 (`approval_token_grant`), ADR-360 (PIN
  chez Keycloak). Tests de borne : la liste exacte des droits de `tests_staff_login.sql` échoue si un droit direct revient
  ou si `approval_token_grant` accepte un `UPDATE`.
- Fichiers à faire relire par une personne : `0129` (compteurs de PIN, sessions, liaison d'approbation), la section de
  `post-roles.sql`.

## Tests ciblés à lancer

`PGDATABASE=cashless_ewp03 bash packages/ledger-sql/scripts/reset-db.sh`, puis `pgtap.sh` sur `tests_staff_login.sql`,
`tests_staff_rights.sql`, `tests_vendors.sql`, `tests_approvals.sql`, `tests_identity.sql`, `tests_14m_rights.sql`,
`tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql`, `tests_definer_trigger_writers.sql`.

## Ce que le relecteur doit tenter de casser

- Un essai compté **après** la comparaison ou après l'appel à Keycloak ; un 6e essai de code ou de PIN accepté ; un
  blocage de plus ou moins de 15 min ; un blocage propre au terminal et non à la personne ; un déblocage qui change le PIN.
- Un code cherché par empreinte seule (sans la personne), un code réutilisable, deux codes ouverts ; un `pin_hash` rendu
  par une fonction ou une vue ; un vendeur sans PIN qui ouvre une session.
- Une session acceptée d'un autre terminal, après révocation ou après expiration ; un jeton d'approbation accepté deux fois,
  pour une autre action, un autre corps, par le valideur lui-même ou un `ORGANIZER_ADMIN`.
- Un `GRANT` direct sur une des cinq tables ; une migration qui nomme un rôle ; un `.sql` généré modifié.

## Definition of Done

- `reset-db` puis `pgtap.sh` vert sur la liste ci-dessus ; mutations vérifiées (retire chaque contrôle, constate l'échec,
  rétablis, `cmp`) ; note : retouches hors carte (`post-roles.sql`, `tests_execute_grants.sql`).
- Commit, `mark-status T014 … T019`, `align-lane`, `move-task --to for_review`.
