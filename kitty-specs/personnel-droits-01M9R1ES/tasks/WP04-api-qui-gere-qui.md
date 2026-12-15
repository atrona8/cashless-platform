---
work_package_id: WP04
title: 'API : règle « qui gère qui », liste, fiche, attribution'
dependencies: [WP01, WP02]
requirement_refs:
- FR-001
- FR-002
- FR-003
- FR-004
- FR-005
- FR-006
- FR-017
- NFR-001
- NFR-003
- NFR-004
- C-006
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 1c9052c3c6c855964bb08e6d1cf89e63189bf2da
created_at: '2026-12-13T21:31:02.132061+00:00'
subtasks: [T020, T021, T022, T023, T024, T025]
phase: Phase 2 - Qui gère qui (API)
agent: claude
history:
- timestamp: '2026-12-13T00:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/users/role-rules.ts
create_intent: [apps/api/test/unit/identity/role-rules-bounds.spec.ts, apps/api/test/integration/identity/users-scope.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/identity/users/role-rules.ts, apps/api/src/identity/users/users.service.ts, apps/api/src/identity/users/users.controller.ts, apps/api/src/identity/users/users.dto.ts, apps/api/src/organization/tenant/tenant.controller.ts, apps/api/src/organization/tenant/parties.service.ts, apps/api/test/unit/identity/role-rules.spec.ts, apps/api/test/unit/identity/role-rules-bounds.spec.ts, apps/api/test/integration/identity/users.spec.ts, apps/api/test/integration/identity/users-scope.spec.ts, apps/api/test/integration/organization/tenant.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP04 : API : règle « qui gère qui », liste, fiche, attribution

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis la fiche commune `docs/passation-E/fiche-implementation.md` (ne la recopie pas, elle fait foi pour les
commandes, la base `cashless_ewp04`, les règles et la fin de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E2, E5), §1.1 (`enableUser` pour la forme `StaffUser`), §1.2 (lignes `listUsers`, `getUser`,
  `createUser`, `createStaffAccount`, `grantRole`, `revokeRole`, `createMerchant`), §2 entier, §3 (`user_scope_check`) ;
- `<M>/research.md` R-05, R-06, R-18, R-22, R-23, R-27 ; `<M>/spec.md` FR-001 à FR-006, NFR-001, NFR-004 ;
- `<M>/contracts/operations.md` (lignes des opérations ci-dessus) et `contracts/openapi-additions.yaml` (`StaffUser`,
  `RoleAssignment`, `UserAuditEntry`) ;
- code existant : `apps/api/src/identity/users/{role-rules,users.service,users.controller,users.dto}.ts`,
  `apps/api/src/identity/recent-auth.guard.ts` (`RequireRecentAuth`), `apps/api/src/identity/scope-resolver.ts`,
  `apps/api/src/organization/tenant/tenant.controller.ts` (`MERCHANT_WRITERS`, `createMerchant`, ~l.50 et ~l.325),
  `parties.service.ts` (`create`, ~l.58) ;
- base (fusionnée par `merge-deps.sh`) : `0128_staff_rights.sql` (WP02) : `user_scope_check`, `party.parent_id`.

## Objective

Une seule source de vérité de la règle « qui gère qui » dans `role-rules.ts`, appliquée à la liste, à la fiche, à
l'attribution et au retrait des rôles, à la création de personnes et de commerçants, **sans oracle** (NFR-001). Le
contrat (WP01) et la base (WP02) existent déjà ; ce lot n'écrit aucune migration, aucun registre commun.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP01 et WP02 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission personnel-droits-01M9R1ES`.

## Fichiers communs et retouches hors carte

- `users.service.ts`, `users.controller.ts`, `role-rules.ts`, `users.dto.ts` : **à ce lot seul**. WP05 y touche
  seulement pour retirer la route `disableUser` de `users.controller.ts` (une ligne, déclarée par WP05) : ne
  réorganise pas ce fichier au-delà de ton besoin pour limiter les conflits.
- Registres communs (`openapi.yaml`, `language.ts`, `sqlstate-map.ts`, `audit.service.ts`) : WP01. N'y touche pas ;
  s'il manque une action d'audit ou un message, signale-le dans la note.
- `x-roles` de `createMerchant`, `grantRole`, `revokeRole` : déjà posés par WP01 dans le contrat ; ici tu alignes
  seulement les contrôles du code (`MERCHANT_WRITERS`, `GRANTERS`) pour que le balayage `x-roles` colle.

## Subtask T020 : table de règles et test de borne

- `role-rules.ts` : remplacer la table `GRANTERS` par celle de `interfaces.md` §2 (colonnes « G »). `OPERATOR_ADMIN` :
  `OPERATOR_ADMIN`, `ORGANIZER_ADMIN`, `PERSONALIZER` seulement. `ORGANIZER_ADMIN` : `SUPERVISOR`, `CASHIER`,
  `MERCHANT_ADMIN` (commerçants de sa descendance). `MERCHANT_ADMIN` : `MERCHANT_ADMIN` de son commerçant.
  `PLATFORM_ADMIN` : `OPERATOR_ADMIN`. Exporter `GRANTERS`, `ROLE_SCOPES`, `canManage(caller, targetRole, scope)`.
- `ROLE_SCOPES` : `SUPERVISOR` et `CASHIER` en `['EVENT']` seul ; le reste inchangé. `grantTarget` rend `422
  VALIDATION_FAILED` pour `ORGANIZER` (ADR-358, OP-N331).
- Fournir aussi la fonction pure `canDisable(caller, rolesDeLaPersonne)` (tous les rôles gérés, ou `OPERATOR_ADMIN` du
  prestataire) : WP05 l'utilise pour la route, et `listUsers` pour `can_disable` (même fonction, jamais deux copies).
- **Test de borne** `role-rules-bounds.spec.ts` (nouveau) : la table complète (`GRANTERS` × `ROLE_SCOPES`) est figée
  par un instantané ; ajouter un rôle ou une portée sans ADR fait échouer. Adapter `role-rules.spec.ts` seulement pour
  les droits retirés à l'`OPERATOR_ADMIN` (à nommer dans la note).

## Subtask T021 : `grantRole`, `revokeRole`

- Matrice de §2 ; portée `EVENT` : événement de l'organisateur de l'administrateur, non `CLOSED` (`409` via `CL092`),
  un événement à la fois ; `SUPERVISOR` et `CASHIER` du même événement : `409` (`CL089`) ; jamais à soi-même ; jamais
  `VENDOR`, `CUSTOMER`, `PLATFORM_ADMIN` (C-006).
- Le contrôle de portée est **la première requête** : `user_scope_check` (R-23). Hors périmètre : `403` identique que la
  personne existe ou non. Ne lis rien d'autre avant. Garde la forme actuelle de `canGrant` si possible.
- Traduire `CL086`, `CL089`, `CL092` en `409` (les mappages sont posés par WP01 dans `sqlstate-map.ts`).
- `@RequireRecentAuth()` sur `grant` et `revoke` du contrôleur (`401 REAUTH_REQUIRED` avant l'idempotence).

## Subtask T022 : `listUsers`

- Filtre = descendance entière de l'administrateur (invariant 2) par **une** requête (récursive bornée par
  `operator_id`, indexée par WP02) à la place de `VISIBLE`. Chaque `StaffUser` gagne `managed`, `can_disable`, et
  chaque `role_assignments[]` gagne `managed` (R-27) ; aucun calcul côté écran.
- NFR-004 : première page < 1 s à 2 000 personnes ; pas de requête par ligne (les rôles de la page en une requête).
- `PLATFORM_ADMIN` : liste du prestataire demandé, tout en lecture sauf `OPERATOR_ADMIN` (`managed`).

## Subtask T023 : `getUser`

- Même requête que la liste pour une personne : hors descendance et inconnue : `404` identique (corps, code, temps ;
  NFR-001). `recent_audit` : les 10 dernières lignes d'audit concernant la personne (`action`, date, auteur affiché),
  **sans** `before` ni `after`, sans secret. Lecture de `audit_log` sous la RLS du prestataire.

## Subtask T024 : `createUser`, `createStaffAccount`

- `@RequireRecentAuth()` sur les deux routes. `createUser` : **aucun rôle** (E2). `createStaffAccount` : ne crée plus
  de compte pour un caissier (un `CASHIER` n'a pas de mot de passe, il a un code puis un PIN) ; inchangé pour les
  administrateurs (mot de passe provisoire, `transient`).
- Qui crée quoi : §2 « Création ». `OPERATOR_ADMIN` ne crée ni commerçant, ni vendeur, ni caissier, ni superviseur,
  ni `MERCHANT_ADMIN`.

## Subtask T025 : `createMerchant`

- `MERCHANT_WRITERS` devient `['ORGANIZER_ADMIN']` ; `parties.service.ts` écrit `party.parent_id` = l'organisateur de
  l'`ORGANIZER_ADMIN` (la base refuse un commerçant sans parent, WP02) ; `@RequireRecentAuth()`.
- `ORGANIZER_ADMIN` de plusieurs organisateurs : l'organisateur vient du corps ou du chemin selon le contrat actuel ;
  s'il est ambigu, `422` plutôt qu'un choix silencieux. Adapter `tenant.spec.ts` pour le droit retiré à
  `OPERATOR_ADMIN` (à nommer dans la note).

## Points de sécurité du lot

- Écarts acceptés : ADR-358 / OP-N331 (portée `EVENT` par l'API). Test : `grantRole` portée `ORGANIZER` pour
  `SUPERVISOR`/`CASHIER` → `422` ; `role-rules-bounds.spec.ts` figé. **Aucun autre écart** ; tout droit plus large que
  §2 est arrêté et signalé (règle 1).
- Renforcement (à consigner, pas à soumettre) : l'`OPERATOR_ADMIN` perd `SUPERVISOR`, `CASHIER`, `MERCHANT_ADMIN`,
  la création de commerçants et de vendeurs (WP14 écrit ADR-363).
- Oracle : test d'écart de temps (médiane < 20 ms sur 50 essais) entre « inconnue » et « hors descendance » sur
  `getUser`,
  `grantRole`, `revokeRole`.
- Aucun secret dans `recent_audit`.

## Tests ciblés à lancer

Depuis `apps/api` de la lane, avec la base du lot (fiche commune, étape « Jest » : toutes les URL sur `cashless_ewp04`)
:

```
SKIP_LATENCY=1 npx jest test/unit/identity/role-rules test/integration/identity/users \
  test/integration/organization/tenant test/unit/architecture.spec.ts --runInBand --forceExit
```

Écrire `users-scope.spec.ts` : matrice administrateur × rôle visé (au moins les 5 lignes de §2), `404`/`403` sans
oracle, personne hors descendance absente de la liste, liste de 2 000 personnes sous 1 s, `managed`/`can_disable`.

## Ce que le relecteur doit tenter de casser

Un `OPERATOR_ADMIN` qui attribue `CASHIER`, `SUPERVISOR` ou `MERCHANT_ADMIN` ou crée un commerçant ; une portée
`ORGANIZER` acceptée ; une personne qui s'attribue un rôle ; un `403`/`404` qui diffère selon l'existence ; une personne
hors descendance dans la liste ou la fiche ; `recent_audit` qui porte un `before`/`after` ; `can_disable` calculé
autrement
que par `canDisable` ; un `createUser` qui accepte un rôle ; un caissier qui reçoit un compte à mot de passe.

## Definition of Done

- Tests ciblés verts ; mutations notées (retirer `user_scope_check`, retirer `422` portée, retirer `RequireRecentAuth`).
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu).
- Commit, `mark-status T020 … T025`, `align-lane`, `move-task --to for_review` (fiche commune, « Fin d'implémentation
  »).
  **À faire relire par une personne** : `role-rules.ts` (droits).

## Reviewer Guidance

- Une seule copie de la règle (E5) ? `canDisable` et `canManage` partagés par la liste, la fiche et les routes ?
- Le premier accès à la base d'une écriture est-il `user_scope_check` ? Les erreurs `CL086`, `CL089`, `CL092`
  sortent-elles
  en `409` sans détail interne ?
