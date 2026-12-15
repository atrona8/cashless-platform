---
work_package_id: WP03
title: Comptes Keycloak rattrapés et délai réseau garanti
dependencies: [WP02]
requirement_refs:
- FR-023
- FR-024
- NFR-006
- NFR-007
- C-004
planning_base_branch: feat/corrections-audit
merge_target_branch: feat/corrections-audit
branch_strategy: Planning artifacts for this mission were generated on feat/corrections-audit. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/corrections-audit unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-corrections-audit-01M9XGQ7
base_commit: 1953efb45ced9f245a8582716bc75c6fbbf9a09e
created_at: '2026-12-15T21:59:09.958697+00:00'
subtasks: [T009, T010, T011, T012, T013, T014]
phase: Phase 2 - Serveur
agent: claude
history:
- timestamp: '2026-12-15T21:08:06Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/
create_intent: []
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/identity/staff-accounts/terminal-identity.ts, apps/api/src/identity/staff-accounts/identity-accounts.ts, apps/api/src/identity/cashier-access/staff-mirror.ts, apps/api/src/identity/staff-mirror/staff-mirror-reconcile.worker.ts, apps/api/src/identity/users/user-lifecycle.service.ts, apps/api/src/audit/audit.service.ts, apps/back-office/src/generated/audit-codes.ts, tools/keycloak/realm-cashless-terminal.json, apps/api/test/unit/identity/terminal-admin-bounds.spec.ts, apps/api/test/unit/identity/terminal-realm.spec.ts, apps/api/test/integration/identity/staff-mirror-reconcile.spec.ts, apps/api/test/integration/identity/user-lifecycle.spec.ts, apps/api/test/integration/identity/cashier-activation.spec.ts]
role: implementer
tags: []
---
# Work Package Prompt: WP03 : Comptes Keycloak rattrapés et délai réseau garanti

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-AU/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement les fichiers listés ci-dessous. `<M>` = `kitty-specs/corrections-audit-01M9XGQ7`.
À lire :
- `<M>/interfaces.md` A7, A8, §2.1, §2.2 (fait foi) ; `<M>/research.md` R-03, R-04 ; `<M>/spec.md` FR-023, FR-024,
  NFR-006, NFR-007, récit 6.
- Rapport de revue de E (`kitty-specs/personnel-droits-01M9R1ES/mission-review-report.md`) : RISK-1, RISK-2, RISK-3 et
  le tableau des échecs silencieux (lignes 165 à 175).
- Code : `apps/api/src/identity/staff-accounts/terminal-identity.ts` (liste fermée, `FakeTerminalIdentity`, délai
  l. ~165), `identity-accounts.ts` (`setEnabled`, faux), `identity/cashier-access/staff-mirror.ts`,
  `identity/staff-mirror/staff-mirror-reconcile.worker.ts`, `identity/users/user-lifecycle.service.ts` (l. ~181-188),
  `audit/audit.service.ts` (registre des actions) ; `tools/keycloak/realm-cashless-terminal.json` (droits du compte
  `cashless-terminal-admin`) ; ADR-359 et ADR-378 dans `docs/DECISIONS_ADR.md`.
- Tests : `apps/api/test/unit/identity/terminal-admin-bounds.spec.ts`, `terminal-realm.spec.ts`,
  `apps/api/test/integration/identity/staff-mirror-reconcile.spec.ts`, `user-lifecycle.spec.ts`,
  `cashier-activation.spec.ts`.

## Objective

Aucun compte du personnel ne reste incohérent en silence après une panne de Keycloak : le compte miroir orphelin est
retrouvé (RISK-1), la réactivation non propagée au royaume `cashless` est rattrapée (RISK-2), chacun en deux passes au
plus du travailleur (NFR-006) ; le délai réseau du royaume des terminaux est garanti par un test (RISK-3, NFR-007).

## Branch Strategy

- Planification et fusion : `feat/corrections-audit` ; la lane et son worktree viennent de `lanes.json`.
- Dépendances : WP02. Lance d'abord `merge-deps.sh <lettre>`.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission corrections-audit-01M9XGQ7`.

## Sous-tâches

### T009 — Recherche par identifiant ; `bruteForceStatus` retiré (ADR-378, OP-N349)

- Test d'abord (`terminal-admin-bounds.spec.ts`) : la liste exacte des chemins appelés par le compte de service
  contient la recherche `GET …/users?username=<id>&exact=true&briefRepresentation=true` et **plus**
  `…/attack-detection/brute-force/users/…` ; le nombre d'actions est inchangé ; la recherche n'accepte qu'un UUID
  (`username` = `app_user.id`), refuse tout autre texte avant tout appel.
- `TerminalIdentity.findMirrorSubject(userId)` dans l'interface, l'implémentation Keycloak et `FakeTerminalIdentity`.
  Retire `bruteForceStatus` (aucun appelant : vérifie par `grep` dans `apps/` et `tools/`).
- `realm-cashless-terminal.json` : si la recherche demande un rôle de gestion (`view-users` ou `query-users`), donne le
  **plus étroit** qui suffit et retire celui de `bruteForceStatus` s'il n'a plus d'usage ; un droit **plus large**
  qu'avant se signale au porteur avant d'être codé (règle 1). `terminal-realm.spec.ts` suit.

### T010 — Délai réseau garanti (RISK-3, NFR-007)

- Test qui échoue si le client HTTP du royaume des terminaux n'a pas de `timeout`, ou un `timeout` > 15 s, ou < 1 s ;
  et si la configuration accepte une valeur hors 1..15 s. Mutation : retirer `timeout:` fait échouer le test.

### T011 — `staff-mirror.ts` : plus d'échec silencieux (RISK-1)

- Une erreur de `staff_mirror_upsert` n'est plus avalée : la transaction est abandonnée, l'erreur remonte (le caissier
  reçoit l'erreur prévue par le contrat, jamais un `null` silencieux).
- `createMirror` qui reçoit `409` de Keycloak : `findMirrorSubject(userId)` puis `staff_mirror_upsert` avec le sujet
  trouvé. Sujet introuvable après un `409` : erreur remontée, journalisée sans donnée personnelle.

### T012 — Travailleur de rapprochement (NFR-006)

- (a) `staff_mirror_missing(…)` (WP02) : personnes qui ont un rôle `CASHIER` ou `SUPERVISOR` actif et un code émis
  sans miroir : recherche, puis enregistrement (même chemin que T011).
- (b) `app_user_kc_sync_pending(…)` (WP02) : `setEnabled(true)` dans le royaume `cashless` par `identity-accounts.ts`,
  puis `app_user_clear_kc_sync(user)` et audit `USER_KC_SYNC_RECOVERED`. Relis `status` juste avant l'appel :
  une personne désactivée entre-temps n'est **jamais** réactivée dans Keycloak.
- Compteurs par type d'erreur (réseau, `4xx`, `5xx`, base) au lieu d'un compteur unique.

### T013 — Marque à l'échec ; code d'audit

- `user-lifecycle.service.ts` : à l'échec de l'appel Keycloak de réactivation, `app_user_mark_kc_sync_pending(user)` dans
  la transaction de la réactivation ; l'alerte existante reste ; la réponse reste un succès (A8).
- `USER_KC_SYNC_RECOVERED` au registre d'`audit.service.ts` ; régénère `apps/back-office/src/generated/audit-codes.ts`
  par son script (`scripts/gen-audit-codes.mjs`) ; jamais à la main. Les libellés du back-office sont pour WP15.
- **Question au porteur** (A8), dans la note : montrer la marque dans la fiche de la personne demande un champ de
  `StaffUser` (contrat) ; rien n'est codé.

### T014 — Tests d'intégration

- `staff-mirror-reconcile.spec.ts` : faux Keycloak qui crée le compte puis base qui échoue → la passe suivante retrouve
  et enregistre (≤ 2 passes) ; `409` à la création → recherche → miroir enregistré ; personne désactivée entre la
  marque et la passe → jamais réactivée.
- `user-lifecycle.spec.ts` : échec Keycloak à la réactivation → marque posée, succès rendu ; passe du travailleur →
  `setEnabled(true)`, marque effacée, audit écrit.
- Base de ton lot remise à zéro avec la migration `0134` de WP02 (`merge-deps.sh` d'abord).

## Points de sécurité du lot

- Écart déjà accepté : ADR-378, OP-N349 (recherche ajoutée, `bruteForceStatus` retiré, même taille). Le test de T009
  échoue si la liste s'élargit. Tout autre droit Keycloak : au porteur d'abord.
- Aucun faux nouveau ; `FakeTerminalIdentity` et le faux d'`identity-accounts.ts` restent refusés en production
  (`production-guard.spec.ts` inchangé et vert).
- Fichiers à faire relire par une personne : `terminal-identity.ts`, `realm-cashless-terminal.json`,
  `staff-mirror-reconcile.worker.ts`.

## Ce que le relecteur doit tenter de casser

Un appel Keycloak hors liste fermée ; une recherche par un texte libre ou partiel (`exact` absent) ; un compte réactivé
dans Keycloak alors qu'il est désactivé en base ; une erreur encore avalée (`catch` qui rend `null`) ; un rattrapage qui
demande plus de deux passes ; `timeout` retirable sans test rouge ; un journal qui contient un nom, un téléphone ou un
sujet Keycloak ; `audit-codes.ts` modifié à la main.

## Definition of Done

- T009 à T014 faits ; tests ciblés verts ; mutations vérifiées : liste fermée élargie, `timeout` retiré, `catch` qui
  avale, rattrapage d'une personne désactivée.
- Note du lot : texte à consigner pour WP15 (OP-N349 : test de borne ; RISK-1 à RISK-3 levés) ; question A8.
- Commit `feat(WP03): …`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
