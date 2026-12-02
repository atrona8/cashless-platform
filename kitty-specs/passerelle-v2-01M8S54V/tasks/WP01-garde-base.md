---
work_package_id: WP01
title: Garde en base de la passerelle
dependencies: []
requirement_refs:
- FR-001
- FR-002
- NFR-002
- C-001
- C-002
- C-006
- SC-001
planning_base_branch: feat/passerelle-v2
merge_target_branch: feat/passerelle-v2
branch_strategy: Planning artifacts for this mission were generated on feat/passerelle-v2. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/passerelle-v2 unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-passerelle-v2-01M8S54V
base_commit: d07961574dc66fcc75a3343190088b6ebdbeda2a
created_at: '2026-12-02T07:15:30.071205+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-02T06:43:12Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: packages/ledger-sql/
create_intent: [packages/ledger-sql/migrations/0103_gateway_v2_guard.sql, packages/ledger-sql/tests/tests_gateway_v2_guard.sql]
execution_mode: code_change
model: sonnet
owned_files: [packages/ledger-sql/migrations/0103_gateway_v2_guard.sql, packages/ledger-sql/post-roles.sql, packages/ledger-sql/tests/tests_gateway_v2_guard.sql, packages/ledger-sql/tests/tests_edge_*.sql, packages/ledger-sql/tests/tests_11a_rights.sql, packages/ledger-sql/tests/tests_execute_grants.sql, packages/ledger-sql/tests/tests_definer_search_path.sql, packages/ledger-sql/tests/tests_default_acl.sql]
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 : Garde en base de la passerelle

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-A/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1 en entier (fait foi) ;
- `<M>/data-model.md`, `<M>/contracts/database-guard.md`, `<M>/research.md` R-02 et R-03 ;
- `<M>/spec.md` : FR-001, FR-002, NFR-002, C-001, C-002 ;
- `packages/ledger-sql/migrations/0094_register_edge_gateway_ledger.sql` (dernière définition de
  `register_edge_gateway`) ; `0059_edge_handover.sql` l. 140-215 (`edge_grant_authority`, `edge_ack_handover`) et
  l. 415-425 (`REVOKE … FROM PUBLIC`) ;
- `packages/ledger-sql/post-roles.sql` §9b à 9e (l. ~966-1035) ;
- une migration récente comme modèle d'en-tête et de forme (`0101_…`, `0102_…`).

## Objective

En V1, aucune passerelle ne peut être inscrite et aucune autorité de débit ne peut passer à une passerelle : la base
refuse par **CL070** dans les trois enveloppes exécutables par un rôle applicatif, tant que l'interrupteur
`gateway_v2_switch` du prestataire est fermé (absence de ligne). Seul le propriétaire de la base peut l'ouvrir, pour
les tests de la passerelle lancés à la main (D1, ADR-308). Aucun objet de la passerelle n'est supprimé (C-001).

## Branch Strategy

- Branche de planification et de fusion : `feat/passerelle-v2`. Worktree alloué par lane (`lanes.json`).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission passerelle-v2-01M8S54V`.

## Périmètre et arbitrages

- Fichiers : `owned_files` seulement. Aucun fichier TypeScript. Aucun `.sql` généré (`tests_grand_livre_cashless.sql`,
  `scenario_reference_test.sql`, `schema_grand_livre_cashless.sql`), aucune migration existante.
- **Pourquoi pas de déclencheur** sur `ledger` ou `edge_gateway` : la suite de référence générée insère des
  passerelles et appelle `grant_edge_authority` / `set_debit_authority` en propriétaire ; un déclencheur la casserait
  (priorité 1 des sources). Les fonctions brutes du kit restent révoquées de tout rôle applicatif (`post-roles.sql`
  §9c) : les trois enveloppes sont les seuls chemins applicatifs. Vérifie-le toi-même (`grep` des `GRANT EXECUTE` de
  `post-roles.sql`) et dis-le dans ton compte rendu. Si tu trouves un **autre** chemin exécutable par un rôle
  applicatif qui crée une passerelle ou donne l'autorité `EDGE`, garde-le aussi et signale-le.
- **Pourquoi par prestataire** : les suites Jest tournent en parallèle sur une base partagée ; une ligne globale
  ouverte par une suite de la passerelle fausserait les tests du refus (amendement du 02/12/2026).

## Subtask T001 — Table et fonctions de lecture

- Migration `0103_gateway_v2_guard.sql` : en-tête (mission A, WP01, ADR-304 P10, ADR-307, ADR-308, D1 et amendement,
  « fichier à faire relire par une personne »), puis table et fonctions **exactement** comme `interfaces.md` §1.2-1.3.
- Vérifie le nom de la table des prestataires (`operator`) et de sa clé ; si la clé étrangère gêne (purge, verrou),
  retire-la et dis-le.
- `REVOKE ALL ON gateway_v2_switch FROM PUBLIC` ; `REVOKE ALL ON FUNCTION … FROM PUBLIC` pour les deux fonctions.
- **Aucun nom de rôle `cashless_*`** dans la migration.

## Subtask T002 — Garde CL070 sur les trois enveloppes

- `CREATE OR REPLACE FUNCTION` des trois enveloppes de `interfaces.md` §1.4 : signature, type de retour, attributs
  (`LANGUAGE`, `SECURITY DEFINER`, `SET search_path`, `#variable_conflict`, `STABLE`/volatile) **identiques** ; corps
  **repris à l'identique** de la dernière définition, avec une seule insertion :
  ```sql
  IF NOT gateway_v2_enabled(<prestataire>) THEN
    RAISE EXCEPTION 'Passerelle locale reportée en V2 (ADR-304)' USING ERRCODE = 'CL070';
  END IF;
  ```
  à la place indiquée dans le tableau d'`interfaces.md` (après `assert_tenant`, avant tout verrou ou écriture).
- Pour `edge_ack_handover`, regarde comment le prestataire de la passerelle est obtenu (`edge_bind_gateway` rend la
  ligne ; `tenant_of_gateway` existe) et place la garde avant la première écriture.
- Preuve d'identité des corps : extrais l'ancienne et la nouvelle définition dans le scratchpad et fais un `diff` ; le
  seul écart doit être le bloc de garde. Colle le `diff` dans la note de lane.
- `CREATE OR REPLACE` garde l'OID et les droits : **ne refais aucun `GRANT`**.

## Subtask T003 — Droits dans `post-roles.sql`

- Ajoute une section datée (mission A, WP01) après §9e :
  - `REVOKE ALL ON gateway_v2_switch FROM <tous les rôles cashless_* qui reçoivent des droits par défaut>` (regarde
    `roles.sql` et la boucle de §9a pour la liste ; au minimum `cashless_app`, `cashless_platform`) ;
  - `GRANT EXECUTE ON FUNCTION gateway_v2_enabled(uuid) TO cashless_app` ;
  - `GRANT EXECUTE ON FUNCTION gateway_v2_any_enabled() TO cashless_edge`.
- Rien d'autre. Toute idée de droit supplémentaire = écart à soumettre (règle 1).

## Subtask T004 — Suite pgTAP `tests_gateway_v2_guard.sql`

Modèle de forme : une suite récente de `packages/ledger-sql/tests/` (`BEGIN; SELECT plan(n); … ROLLBACK;`). Cas
attendus (chacun avec sa mutation notée) :

1. Interrupteur fermé (aucune ligne) : `register_edge_gateway` avec des paramètres valides → `CL070` ; aucune ligne
   dans `edge_gateway`, aucun audit `EDGE_GATEWAY_REGISTERED` pour le prestataire (NFR-002).
2. Fermé : `edge_grant_authority` sur une passerelle insérée en propriétaire (ligne `edge_gateway` posée directement)
   → `CL070` ; `get_debit_authority` rend `CENTRAL`, époque inchangée, aucune ligne `debit_authority_handover`.
3. Fermé : `edge_ack_handover` sur un handover `TO_EDGE` `GRANTED` posé en propriétaire (cas « passerelle déjà
   inscrite ») → `CL070`, autorité `CENTRAL`.
4. Ligne présente avec `enabled = false` → refus identiques (au moins un cas).
5. Ouvert pour le prestataire A : `register_edge_gateway` réussit pour A ; **fermé pour B** dans la même base →
   `CL070` pour B (l'interrupteur de A n'ouvre pas B).
6. Droits : pour chaque rôle `cashless_*` existant (boucle sur `pg_roles`), `has_table_privilege` INSERT, UPDATE,
   DELETE, TRUNCATE sur `gateway_v2_switch` = faux ; `cashless_app` a EXECUTE sur `gateway_v2_enabled(uuid)` et pas
   sur `gateway_v2_any_enabled()` ; `cashless_edge` l'inverse ; aucun autre rôle `cashless_*` n'a EXECUTE sur l'une ou
   l'autre.
7. Les deux fonctions sont `SECURITY DEFINER` avec `search_path` fixé (`pg_proc.proconfig`).
8. Les fonctions brutes `grant_edge_authority`, `set_debit_authority` restent non exécutables par `cashless_app`.
9. Test de borne (règle 3) : un cas qui échoue si un rôle `cashless_*` obtient un droit d'écriture sur la table.

## Subtask T005 — Suites pgTAP existantes de la passerelle

- Les suites qui appellent les enveloppes (`tests_edge_gateway.sql` 16 appels, `tests_edge_handover.sql` 31,
  `tests_edge_rights.sql` 6, `tests_edge_replication.sql` 3, `tests_11a_rights.sql` 2, `tests_execute_grants.sql` 4)
  vont échouer en CL070. Pour chacune : **ouvrir l'interrupteur du ou des prestataires de la suite** au début de sa
  transaction (`interfaces.md` §1.5), en propriétaire, **sans changer une seule attente**. Si le prestataire de la
  suite est créé en cours de suite, ouvre juste après sa création.
- Si un appel vérifie un **refus de droit** (rôle applicatif sans EXECUTE), l'ouverture ne change rien : garde tel.
- `tests_execute_grants.sql`, `tests_definer_search_path.sql`, `tests_default_acl.sql` : s'ils recensent les fonctions
  `SECURITY DEFINER` ou les droits par défaut, ajoute les deux fonctions nouvelles comme ces suites l'exigent.
- Toute suite pgTAP rouge non listée ici : retouche hors carte justifiée, ou signale-la.

## Validation (base du lot `cashless_wp01`)

- `reset-db`, puis `npm run test:pgtap -w @cashless/ledger-sql` complet : vert, **suite de référence comprise, sans
  modification**.
- Rejeu sur cluster vierge (piège des rôles inexistants) : `docker run --rm -d -p 55439:5432 -e
  POSTGRES_HOST_AUTH_METHOD=trust postgres:17`, puis `npm run migrate` avec `DATABASE_URL_OWNER` vers ce cluster et
  les `CASHLESS_*_PASSWORD` de `.github/workflows/ledger-tests.yml` ; arrête le conteneur par son identifiant.
- Mutations à noter : garde retirée d'une enveloppe → cas 1, 2 ou 3 rouge ; clé de l'interrupteur ignorée
  (`gateway_v2_any_enabled` à la place de `gateway_v2_enabled`) → cas 5 rouge ; `GRANT INSERT` donné à
  `cashless_app` → cas 6 ou 9 rouge.

## Definition of Done

- Migration 0103, `post-roles.sql`, nouvelle suite et suites adaptées commitées ; pgTAP complet vert ; rejeu vierge
  réussi ; `diff` des corps dans la note.
- Compte rendu : chemins applicatifs inventoriés, mutations, fichiers à faire relire (`0103_gateway_v2_guard.sql`,
  ajout de `post-roles.sql`).

## Reviewer Guidance

- Refaire le `diff` des trois corps contre la dernière définition ; tout écart autre que la garde est bloquant.
- Chercher un chemin applicatif non gardé (`grep GRANT EXECUTE` dans `post-roles.sql`, `roles.sql`).
- Vérifier qu'aucune attente d'une suite existante n'a changé (`git diff` des suites : seules des lignes
  d'ouverture de l'interrupteur ajoutées).
- Vérifier qu'aucun `.sql` généré ni migration existante n'est touché, et qu'aucun objet n'est supprimé.
