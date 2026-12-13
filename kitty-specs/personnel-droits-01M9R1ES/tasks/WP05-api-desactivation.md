---
work_package_id: WP05
title: 'API : désactiver, réactiver, compte du back-office, rapprochement des miroirs'
dependencies: [WP03, WP04, WP06]
requirement_refs:
- FR-001
- FR-007
- FR-017
- NFR-001
- NFR-003
- NFR-005
- C-003
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T026, T027, T028, T029, T030]
phase: Phase 2 - Qui gère qui (API)
agent: claude
history:
- timestamp: '2026-12-13T00:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/users/user-lifecycle.service.ts
create_intent: [apps/api/src/identity/users/user-lifecycle.service.ts, apps/api/src/identity/users/user-lifecycle.controller.ts, apps/api/src/identity/staff-mirror/staff-mirror-reconcile.worker.ts, apps/api/test/integration/identity/user-lifecycle.spec.ts, apps/api/test/integration/identity/staff-mirror-reconcile.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/identity/users/user-lifecycle.service.ts, apps/api/src/identity/users/user-lifecycle.controller.ts, apps/api/src/identity/users/users.module.ts, apps/api/src/identity/staff-accounts/identity-accounts.ts, apps/api/src/identity/staff-mirror/staff-mirror-reconcile.worker.ts, apps/api/test/unit/identity/staff-accounts.spec.ts, apps/api/test/integration/identity/staff-accounts.spec.ts, apps/api/test/integration/identity/user-lifecycle.spec.ts, apps/api/test/integration/identity/staff-mirror-reconcile.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP05 : API : désactiver, réactiver, compte du back-office, rapprochement des miroirs

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis la fiche commune `docs/passation-E/fiche-implementation.md` (commandes, base `cashless_ewp05`, règles, fin
de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E6, E8), §1.1 (`enableUser`), §1.2 (ligne `disableUser`), §2 (« Désactiver, réactiver »), §3
  (`user_reactivate`, `staff_session_revoke_user`, `staff_mirror_upsert`, `staff_mirror_reconcile`), §5 (liste fermée) ;
- `<M>/research.md` R-07, R-08, R-14, R-15, R-21, R-22 ; `<M>/spec.md` FR-007 et le récit 4 ;
- `apps/api/src/identity/users/users.service.ts` (`disable`, ~l.217, `lockUser`) et `users.controller.ts` (route
  `disable`, ~l.113) ; `apps/api/src/identity/staff-accounts/identity-accounts.ts` (classes `KeycloakIdentityAccounts`,
  `FakeIdentityAccounts`) ; `apps/api/test/integration/identity/staff-accounts.spec.ts` (liste fermée existante) ;
- de WP04 : `canDisable` et `canManage` dans `role-rules.ts` ; de WP06 : l'interface `TerminalIdentity` (chemin posé par
  WP06, `interfaces.md` §5 : `setEnabled`, `clearPin`) et le faux ; de WP03 : fonctions de §3 dans
  `0129_staff_login.sql` ;
- modèle de travailleur : `apps/api/src/notifications/closing-reminders.worker.ts` (enregistré dans
  `apps/api/src/processes/maintenance.module.ts`).

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E12** : `canDisable` (fonction pure de `role-rules.ts`, WP04) ; `TerminalIdentity` vient de
  `staff-accounts/terminal-identity.module.ts` (WP06). `staff_session_revoke_user` couvre aussi les superviseurs (E9).

## Objective

Désactiver et réactiver un compte selon « qui gère tous les rôles, ou `OPERATOR_ADMIN` du prestataire », fermer l'accès
dans **les deux royaumes** Keycloak, révoquer les sessions de terminal, et rattraper Keycloak si l'appel échoue (la base
fait foi, jamais l'inverse). Le compte de service du royaume `cashless` est élargi à deux actions, sous liste fermée.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP03, WP04, WP06 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission personnel-droits-01M9R1ES`.

## Fichiers communs et retouches hors carte (à nommer dans la note)

- La route `disableUser` **quitte** `users.controller.ts` (propriété de WP04) pour `user-lifecycle.controller.ts` :
  retouche hors carte d'une seule ligne déclarée (supprimer le bloc `disable`, ~l.113-125) ; ne touche à rien d'autre.
  Idem dans `users.service.ts` : retirer `disable()` seulement si plus rien ne l'appelle ; sinon la laisser et
  la marquer obsolète. Préfère appeler ton propre service.
- `apps/api/src/processes/maintenance.module.ts` : une ligne d'import du module du travailleur (retouche hors carte).
- `apps/api/src/config/config.ts` : WP06. Les réglages du compte de service existent déjà (`IDENTITY_ADMIN_*`) ;
  n'ajoute aucune variable.
- Registres communs : WP01 (audit `USER_ENABLED`, message `USER_HAS_OTHER_MANAGERS`, `CL086`).

## Subtask T026 : règle de désactivation

- Dans `user-lifecycle.service.ts` : appeler d'abord `user_scope_check` (WP02) : hors périmètre = `403` identique, sans
  oracle. Puis, avec `canDisable` (WP04) : `OPERATOR_ADMIN` de son prestataire sur toute personne (hors soi, hors
  `PLATFORM_ADMIN`) ; `PLATFORM_ADMIN` sur toute personne dont **tous** les rôles sont `OPERATOR_ADMIN` ; les autres si
  l'appelant gère **chaque** rôle actif. Sinon `403 USER_HAS_OTHER_MANAGERS`, **sans lister** les autres rôles ni les
  autres gestionnaires.
- `409 CONFLICT_STATE` : dernier `OPERATOR_ADMIN` actif (`CL086`) ou dernier `PLATFORM_ADMIN` (`CL001`, déjà là), déjà
  désactivée. Jamais soi-même. `@RequireRecentAuth()` sur les deux routes (FR-017).

## Subtask T027 : `disableUser` élargi

- Dans la transaction idempotente : `UPDATE` d'état (garde de la base), audit `USER_DISABLED`,
  `staff_session_revoke_user(
  user, 'USER_DISABLED')`. **Après** la validation de la transaction (jamais avant) : `setEnabled(false)` sur le royaume
  `cashless` (`IdentityAccounts`, si le compte existe) et sur `cashless-terminal` (`TerminalIdentity`, si miroir).
- Échec Keycloak : la réponse reste `200` (la base fait foi : le principal est relu à chaque requête), la ligne
  `staff_mirror_account` garde `synced_at` vide, un journal d'alerte sans secret est écrit ; le travailleur de T030
  rattrape. **Jamais** l'inverse (Keycloak d'abord).
- NFR-003 : test « 0 requête acceptée après la réponse » : jeton de la personne désactivée → `401` à la requête
  suivante.

## Subtask T028 : `enableUser`

- Route `POST /operators/{operator_id}/users/{user_id}/enable`, `@Idempotent({ scope: 'bo:' })`, mêmes droits que
  `disableUser`. Appelle `user_reactivate(user, actor)` (WP02) ; `409 CONFLICT_STATE` si déjà active ; audit
  `USER_ENABLED`. La réactivation rend les rôles dont `revoked_at` est NULL et dont la portée est valide (événement non
  `CLOSED`) ; **aucun rôle retiré ne revient** : test.
- Après validation : `setEnabled(true)` dans les deux royaumes, au mieux, comme T027. Réponse `StaffUser` avec
  `managed`,
  `can_disable` (même fonction que `listUsers`, WP04).

## Subtask T029 : compte de service `cashless-staff-admin`

- `identity-accounts.ts` : ajouter `setEnabled(subject, enabled)` et `resetPassword(subject, password)` à l'interface
  `IdentityAccounts`, au `KeycloakIdentityAccounts` (`PUT users/<sub>` `enabled`, `PUT users/<sub>/reset-password`) et
  au
  `FakeIdentityAccounts`. Toute cible `PLATFORM_ADMIN` est refusée par le client (liste fermée côté code, ADR-359).
- Liste fermée : `create`, `removeCreated`, `setEnabled`, `resetPassword`, rien d'autre. Test `staff-accounts.spec.ts` :
  toute autre méthode ou chemin échoue ; refus de toute cible `PLATFORM_ADMIN`. Les permissions fines du groupe `staff`
  (Keycloak) sont dans le royaume (WP06) : ne les redéfinis pas ici.

## Subtask T030 : rapprochement des comptes miroirs

- `staff-mirror-reconcile.worker.ts` (à créer), modèle `closing-reminders.worker.ts` : un tour appelle
  `staff_mirror_reconcile()` (rôle `cashless_maint`, EXECUTE par `post-roles.sql`, WP03), puis pour chaque ligne
  `TerminalIdentity.setEnabled` et `clearPin` selon `desired_enabled`/`pin_set`, puis `staff_mirror_upsert` (marque
  `synced_at`). Idempotent, sans secret ni PIN dans les journaux. Enregistré dans le registre de `maintenance`.
- Test : miroir désactivé en base, Keycloak en échec → le tour suivant rattrape ; deux tours ne font rien de plus.

## Points de sécurité du lot

- Écarts acceptés : ADR-359 / OP-N332 (compte de service élargi, borné). Test qui échoue si la liste s'élargit :
  `staff-accounts.spec.ts` (méthodes, chemins, cible `PLATFORM_ADMIN`). **Aucun autre écart.**
- Le faux (`FakeIdentityAccounts`, `FakeTerminalIdentity`) refuse de démarrer en production : tests de WP06 ; vérifie
  que
  tu n'ajoutes aucun nouveau chemin d'instanciation sans cette garde.
- Un refus ne liste jamais les autres rôles ni les autres gestionnaires ; un `403` inconnu et un `403` hors périmètre
  sont identiques (corps, code, temps).

## Tests ciblés à lancer

```
SKIP_LATENCY=1 npx jest test/integration/identity/user-lifecycle test/integration/identity/staff-accounts \
  test/integration/identity/staff-mirror-reconcile test/unit/identity/staff-accounts test/integration/identity/users \
  test/unit/architecture.spec.ts --runInBand --forceExit
```

Récit 4 de la spec en entier : gestionnaire partiel refusé (`USER_HAS_OTHER_MANAGERS`), `OPERATOR_ADMIN` accepté, `401`
à la
requête suivante, réactivation qui rend les rôles encore valides, dernier `OPERATOR_ADMIN` protégé, jamais soi-même.

## Ce que le relecteur doit tenter de casser

Un gestionnaire partiel qui désactive ; un refus qui liste les autres rôles ; un compte désactivé ou un rôle retiré
encore
accepté à la requête suivante ; le dernier `OPERATOR_ADMIN` ou `PLATFORM_ADMIN` désactivé ; une réactivation qui fait
revenir un rôle retiré ou un rôle d'événement `CLOSED` ; Keycloak appelé avant la validation de la base ; une
désactivation
dont l'échec Keycloak annule la base ; un compte de service qui touche un `PLATFORM_ADMIN` ou une action hors liste ;
une
`staff_session` encore valide après désactivation ; un `403` qui diffère selon que la personne existe.

## Definition of Done

- Tests ciblés verts ; mutations notées (retirer le contrôle `canDisable`, appeler Keycloak avant la validation, retirer
  `staff_session_revoke_user`, élargir la liste de `identity-accounts`).
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu).
- Commit, `mark-status T026 … T030`, `align-lane`, `move-task --to for_review`. **À faire relire par une personne** :
  `identity-accounts.ts` (compte de service), `user-lifecycle.service.ts` (droits).

## Reviewer Guidance

- La base fait-elle foi dans tous les cas d'échec Keycloak ? Une seule fonction `canDisable` pour la route et la liste ?
- Le travailleur de rapprochement est-il sans secret et idempotent ? Les retouches hors carte tiennent-elles en une
  ligne
  chacune ?
