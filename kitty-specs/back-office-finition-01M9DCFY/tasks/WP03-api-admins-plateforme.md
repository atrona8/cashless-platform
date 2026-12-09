---
work_package_id: WP03
title: 'Base et API : administrateurs de la plateforme'
dependencies: [WP02]
requirement_refs:
- FR-001
- C-002
- NFR-004
planning_base_branch: feat/back-office-finition
merge_target_branch: feat/back-office-finition
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-finition. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-finition unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-finition-01M9DCFY
base_commit: 0d97e92b6ff34b8992eafb9382d412983cd03b13
created_at: '2026-12-09T14:47:57.587896+00:00'
subtasks: [T012, T013, T014, T015, T016]
phase: Phase 2 - API
agent: claude
history:
- timestamp: '2026-12-09T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/users/
create_intent:
- packages/ledger-sql/migrations/0115_backoffice_finition.sql
- packages/ledger-sql/tests/tests_14k_rights.sql
- apps/api/test/integration/identity/platform-admins-14k.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- packages/ledger-sql/migrations/0115_*.sql
- packages/ledger-sql/post-roles.sql
- packages/ledger-sql/tests/tests_14k_rights.sql
- apps/api/src/identity/users/platform-admins.*
- apps/api/src/identity/users/users.module.ts
- apps/api/test/integration/identity/platform-admins*.spec.ts
role: implementer
tags: []
---
# Work Package Prompt: WP03 — Base et API : administrateurs de la plateforme

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/spk-charter-profile-load implementer-ivan`. Lis **`docs/passation-bo14k/fiche-implementation.md`**, **`<M>/contracts/interfaces-lots.md`** (`<M>` = `kitty-specs/back-office-finition-01M9DCFY`), ce prompt, puis seulement :

- `<M>/contracts/contract-additions.md`, `<M>/data-model.md` (PlatformAdmin, retrait)
- `apps/api/src/identity/users/platform-admins.controller.ts` et son service (création existante)
- `apps/api/src/identity/users/role-rules.ts`, le retrait existant (`revokeRole`) et son refus du dernier `PLATFORM_ADMIN`
- `apps/api/src/identity/recent-auth.guard.ts` (`@RequireRecentAuth`), un contrôleur qui l'utilise (`royalty.controller.ts`)
- `packages/ledger-sql/post-roles.sql` § 20 (forme des droits), `tests_14i_rights.sql` (forme pgTAP)

## Branch Strategy

Planification et fusion : `feat/back-office-finition`. Le runtime alloue le worktree de la lane calculée (`lanes.json`). Dépend de WP02 : ne pas commencer avant leur approbation. Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-finition-01M9DCFY`.

## Objective

Servir la liste et le retrait des administrateurs de la plateforme, avec les droits de base minimaux et un retrait qui ne peut jamais laisser la plateforme sans administrateur.

## Subtasks

### T012 — Migration `0115_backoffice_finition.sql`

Fonction(s) `SECURITY DEFINER` (ou politique existante si elle suffit : le justifier) pour lire les attributions
`PLATFORM_ADMIN` actives et pour retirer une attribution : dans la même transaction, `SELECT … FOR UPDATE` des
attributions `PLATFORM_ADMIN` actives, refus si l'appelant retire la sienne ou s'il n'en resterait aucune (codes SQL
distincts, traduits en 403 par l'API), écriture de `revoked_at`, `revoked_by`, ligne d'audit. **Aucun nom de rôle
`cashless_*` dans la migration** (droits dans `post-roles.sql`). Si WP04 a besoin d'une fonction de lecture pour les
identifications ou les dépôts, l'écrire ici aussi (lire WP04 : liste de l'organisateur bornée à un événement de son
organisateur) — sinon le dire dans le rapport.

### T013 — Droits et pgTAP

`post-roles.sql` : section « 14k » (EXECUTE au seul rôle du processus qui sert la plateforme, rien au public).
`tests_14k_rights.sql` : droits exacts par rôle (`has_function_privilege`), refus du public, et inventaire des rôles
inchangé. Lancer `npm run migrate` sur un cluster vierge (mémoire : `docker run --rm -p 55439:5432 postgres:17`) et
`npm run test:pgtap -w @cashless/ledger-sql` sur la base du lot.

### T014 — `listPlatformAdmins`

Contrôleur à côté de la création (`platform-admins.controller.ts`), `PLATFORM_ADMIN` seul, pagination par curseur
(modèle des listes voisines), champs du schéma, tri `granted_at` croissant.

### T015 — `revokePlatformAdmin`

`@RequireRecentAuth()`, idempotence (portée `plt:` comme les écritures de la plateforme), 403 sur soi-même et sur le
dernier, 404 inconnu ou pas `PLATFORM_ADMIN`, 409 déjà retiré, audit `PLATFORM_ADMIN_REVOKED` objet `role_assignment`.

### T016 — Tests

`platform-admins-14k.spec.ts` : liste (rôles refusés : 403), retrait réussi après réauthentification, 401
`REAUTH_REQUIRED` sans, 403 soi-même, 403 dernier, **deux retraits concurrents des deux derniers administrateurs : un
seul réussit**, rejeu idempotent, audit écrit.

## Owned files

- `packages/ledger-sql/migrations/0115_*.sql`
- `packages/ledger-sql/post-roles.sql`
- `packages/ledger-sql/tests/tests_14k_rights.sql`
- `apps/api/src/identity/users/platform-admins.*`
- `apps/api/src/identity/users/users.module.ts`
- `apps/api/test/integration/identity/platform-admins*.spec.ts`

## Definition of Done

- Migration rejouée sur cluster vierge ; pgTAP vert ; aucun rôle nommé dans la migration
- Les deux opérations servies conformes au contrat ; tests verts dont la concurrence
- Fichiers à relire listés dans le rapport
- `npm run lint` et `npm run typecheck` à 0 (code de sortie) ; tests du lot verts ; rapport : fichiers touchés, écarts, commandes lancées et résultats, fichiers à faire relire par une personne

## Reviewer guidance

- Vérifier les `owned_files`, l'absence de droit élargi hors des quatre opérations du plan, l'absence de texte en dur et de saisie libre d'une valeur connue, les cinq langues des dossiers nouveaux.
- Relancer les tests cités ; refuser un test qui ne peut pas échouer (contrôle du contrôle).
