---
work_package_id: WP10
title: 'API : jeton d’approbation lié à l’action en base'
dependencies: [WP01, WP03, WP06]
requirement_refs:
- FR-014
- FR-015
- NFR-002
- NFR-003
- NFR-005
- C-003
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 94eb9f5d53548e18edce143ec529136b7e3a9c19
created_at: '2026-12-14T10:16:31.256431+00:00'
subtasks: [T040, T041, T042, T043]
phase: Phase 3 - Connexion du personnel
agent: claude
history:
- timestamp: '2026-12-13T00:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/approval/issue/approval-token.service.ts
create_intent: [apps/api/src/approval/issue/approval-token.controller.ts, apps/api/src/approval/issue/approval-token.service.ts, apps/api/src/approval/issue/approval-binding.ts, apps/api/src/approval/issue/approval-issue.module.ts, apps/api/test/support/terminal-realm-tokens.ts, apps/api/test/unit/approval/approval-grant-bounds.spec.ts, apps/api/test/integration/approval/approval-token.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/identity/oidc-verifier.ts, apps/api/src/approval/issue/approval-token.controller.ts, apps/api/src/approval/issue/approval-token.service.ts, apps/api/src/approval/issue/approval-binding.ts, apps/api/src/approval/issue/approval-issue.module.ts, apps/api/src/approval/onsite/onsite-approval.ts, apps/api/src/approval/onsite/device-onsite-approval.ts, apps/api/src/approval/onsite/act-hash.ts, apps/api/src/approval/onsite/onsite-approval.module.ts, apps/api/test/support/terminal-realm-tokens.ts, apps/api/test/unit/identity/oidc-verifier.spec.ts, apps/api/test/unit/approval/approval-grant-bounds.spec.ts, apps/api/test/integration/approval/approval-token.spec.ts, apps/api/test/integration/approval/onsite.spec.ts, apps/api/test/integration/reversals/reversal-supervisor.spec.ts, apps/api/test/integration/reversals/reversal-fixtures.ts, apps/api/test/integration/media/release-chaining.spec.ts, apps/api/test/integration/end-to-end/identity-journey.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP10 : API : jeton d’approbation lié à l’action en base

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis la fiche commune `docs/passation-E/fiche-implementation.md` (commandes, base `cashless_ewp10`, règles,
secrets, fin de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E3, E4, E6, E8), §1.1 (`createApprovalToken`, `unlockVendor`, `unlockCashier` : voie
  terminal),
  §3 (`approval_token_grant_create`, `approval_token_grant_check`, `begin_staff_pin_check`, `staff_pin_check_ok`), §4.3,
  §5 ;
- `<M>/research.md` R-01, R-02, R-04, R-13, R-16, R-29 ; `<M>/spec.md` FR-015, récit 7 ;
- code existant : `apps/api/src/identity/oidc-verifier.ts` (`verifyApproval` lit aujourd'hui `act` et `act_hash` dans le
  jeton), `apps/api/src/approval/onsite/{onsite-approval,device-onsite-approval,act-hash}.ts`,
  `apps/api/src/reversals/reversals.controller.ts` et `apps/api/src/media/lifecycle/release.controller.ts` (utilisateurs
  actuels du jeton : ne les modifie pas, ils restent propriété d'autrui ; leurs tests sont dans ta carte) ;
- tests qui forgent des jetons à claims `act` : `test/support/fake-idp.ts` (`approvalToken`, ~l.106),
  `test/integration/approval/onsite.spec.ts`, `reversals/reversal-supervisor.spec.ts`, `reversal-fixtures.ts`,
  `media/release-chaining.spec.ts`, `end-to-end/identity-journey.spec.ts` ;
- de WP03 : fonctions de §3 de la migration `0129` ; de WP06 : `TerminalIdentity.passwordGrant`, les variables
  `OIDC_TERMINAL_*` et la forme de la configuration du second émetteur dans `config.ts` (WP06 la pose : lis-la avant de
  coder `oidc-verifier.ts`).

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E10** : `verifyStaffSession` est le nom retenu ; il refuse tout jeton qui n'est pas du royaume `cashless-terminal`.
- **E12** : `TerminalIdentity` vient de `staff-accounts/terminal-identity.module.ts` (WP06).

## Objective

`createApprovalToken` : le SUPERVISOR saisit son PIN sur le terminal d'un autre ; l'API compte l'essai en base, obtient
un
jeton Keycloak d'approbation (5 min), et **enregistre la liaison à l'action en base** (`approval_token_grant`). À
l'usage,
`verifyApproval` ne lit plus `act` ni `act_hash` dans le jeton : il les lit dans la ligne et les compare à la requête
reçue. `oidc-verifier.ts` accepte le second émetteur (royaume `cashless-terminal`) pour la session et l'approbation.
Aucune
période où l'ancien mode (claims `act`) et le nouveau sont tous deux acceptés (ADR-362, OP-N335).

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP01, WP03, WP06 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP10 --agent claude --mission personnel-droits-01M9R1ES`.

## Fichiers communs et retouches hors carte

- `oidc-verifier.ts` : **à ce lot**. WP08 y a besoin d'une vérification du jeton de **session** du royaume terminal : tu
  la
  fournis ici (`verifyStaffSession(token)` : signature, émetteur terminal, audience de session, `exp` ≤ 12 h, rend
  `VerifiedToken` avec `tokenId` = `jti`). WP08 ne touche pas à ce fichier. Nom non fixé par `interfaces.md` :
  signale-le
  dans ta note pour que WP08 le lise.
- `config.ts` : WP06 (variables `OIDC_TERMINAL_*`, `TERMINAL_APPROVAL_*`, `APPROVAL_GRANT_RETENTION_HOURS`). N'en ajoute
  aucune ; s'il manque une valeur, signale-le.
- Registres communs : WP01 (audit `APPROVAL_TOKEN_ISSUED`, `CL091`, `APPROVAL_INVALID`/`APPROVAL_REQUIRED` existants).
- `app.module.ts` : enregistrement de `ApprovalIssueModule`, retouche hors carte d'une ligne.
- Routes `unlockVendor` et `unlockCashier` (voie terminal) : WP08 et WP09 les décorent avec
  `RequiresDeviceOnsiteApproval` ;
  tu leur fournis le mécanisme et `APPROVAL_OPERATIONS`.
- **PIN du superviseur (E9, décision du porteur)** : posé par WP07 (`activateCashier` élargi au `SUPERVISOR`). Tes
  tests, qui ne dépendent pas de WP07, posent le PIN du valideur par `FakeTerminalIdentity`.

## Subtask T040 : émetteur du royaume des terminaux

- `oidc-verifier.ts` : `JoseIdentityVerifier` accepte un second jeu (émetteur, JWKS) pour le royaume
  `cashless-terminal`.
  `verifyApproval` : émetteur terminal, audience `OIDC_APPROVAL_AUDIENCE`, exige `jti` et `exp - iat` ≤ 300 s, et
  **plus**
  `act`/`act_hash` dans le jeton. `verifyStaffSession` comme ci-dessus. Un jeton du royaume `cashless` n'est jamais
  accepté
  comme jeton d'approbation, et inversement (test).
- Algorithmes asymétriques seulement (comme aujourd'hui). `IDENTITY_VERIFIER` garde son interface ; adapter
  `oidc-verifier.spec.ts`, `fake-idp.ts` n'est pas dans ta carte : crée `test/support/terminal-realm-tokens.ts` (à
  créer)
  qui forge des jetons du royaume terminal (modèle `fake-idp.ts`), que WP08 réutilise.

## Subtask T041 : `createApprovalToken`

- Route `POST /approval-tokens` (`@DeviceAuth()`, terminal ; session du caissier ou du vendeur si ouverte),
  `@Idempotent({ scope: deviceScope, transient: true, keyUuid: true })`, corps `{ approver_id, pin, operation_id,
  act_hash }`, `201 { approval_token, expires_at }`, **réponse transitoire**.
- Ordre : forme (`act_hash` 64 hexadécimaux, `pin` 6 chiffres) ; `operation_id` dans `APPROVAL_OPERATIONS` ;
  `begin_staff_pin_check(approver, device)` (compte l'essai **avant** l'appel Keycloak ; `REFUSED` ou `CL088` → même
  `403 APPROVAL_INVALID`) ; `TerminalIdentity.passwordGrant('approval', miroir, pin)` ; vérification de signature et de
  `sub` = miroir du valideur ; `staff_pin_check_ok` ; `approval_token_grant_create(jti, approver, device, caller, act,
  act_hash, expires)` (`CL091` si le valideur n'est pas `SUPERVISOR` de l'événement du terminal ou s'il est l'appelant)
  ;
  audit `APPROVAL_TOKEN_ISSUED` (valideur, opération, jti, `act_hash` réduit à 8 caractères ; jamais le jeton ni le
  PIN).
- Droit : le valideur est un `SUPERVISOR` actif de l'événement du terminal, **jamais un `ORGANIZER_ADMIN`** (OP-N336),
  et
  différent de la personne connectée (session du caissier ou du vendeur). Même `403 APPROVAL_INVALID` (code, corps,
  temps)
  pour PIN faux, verrouillé, valideur sans droit, valideur = appelant, opération hors liste, compte désactivé. `422`
  pour
  la seule forme.

## Subtask T042 : vérification par liaison en base

- `approval-binding.ts` : `APPROVAL_OPERATIONS = ['releaseMedia', 'reversePayment', 'unlockVendor', 'unlockCashier']`
  (liste
  fermée, exportée en `as const`) et la lecture de `approval_token_grant_check(jti, act, act_hash)`.
- `verifyOnsiteApproval` (`onsite-approval.ts`) et la garde du terminal (`device-onsite-approval.ts`) : après la
  signature,
  le rôle du valideur vient de la ligne (`approver_id`), `act` et `act_hash` sont **comparés à la requête reçue**
  (`requestActHash`, recalculé côté serveur : R-29) ; ligne absente, expirée, d'une autre action ou d'un autre corps :
  `403
  APPROVAL_INVALID` (`CL091`). L'usage unique reste l'`INSERT` de `approval_token_use` (inchangé) : jeton rejoué :
  `403`.
- Le valideur sur terminal est un `SUPERVISOR` seul (rôle exigé des routes `unlock*`). Pour `reversePayment` et
  `releaseMedia` appelés par une personne (`OnsiteApprovalGuard`), garde le rôle exigé actuel : ne l'élargis ni ne le
  réduis ; ne change aucune route.

## Subtask T043 : non-régression et bornes

- `onsite.spec.ts`, `reversal-supervisor.spec.ts`, `release-chaining.spec.ts`, `identity-journey.spec.ts` : ils forgent
  aujourd'hui des jetons à claims `act` ; **change-les exprès** pour créer la liaison (`approval_token_grant`) : liste
  des tests changés dans la note, sans changer leurs attentes métier. Aucun test n'accepte plus un jeton à claims seuls.
- `approval-grant-bounds.spec.ts` : (1) `APPROVAL_OPERATIONS` figée par instantané : en ajouter une sans ADR échoue ;
  (2) un jeton à claims `act` sans ligne de liaison est refusé ; (3) jeton rejoué, d'une autre action, d'un autre corps,
  du valideur = appelant, d'un `ORGANIZER_ADMIN` : `403 APPROVAL_INVALID` ; (4) jeton valide accepté **une fois**.

## Points de sécurité du lot

- Écarts acceptés : ADR-362 / OP-N335 (liaison en base, jeton sans claims), OP-N336 (valideur `SUPERVISOR` seul). Tests
  :
  `approval-grant-bounds.spec.ts`, `approval-token.spec.ts` (`ORGANIZER_ADMIN` → `403`). **Aucun autre écart.**
- Pas de période de double mode : un seul commit retire la lecture de `act` et ajoute la liaison.
- Le terminal ne détient jamais le PIN d'un tiers au-delà de la requête (E4) : le corps de `createApprovalToken` est
  masqué
  des journaux d'accès (test : le PIN semé n'apparaît nulle part).

## Tests ciblés à lancer

```
SKIP_LATENCY=1 npx jest test/unit/identity/oidc-verifier test/unit/approval test/integration/approval \
  test/integration/reversals test/integration/media/release-chaining test/integration/end-to-end/identity-journey \
  test/unit/production-guard.spec.ts --runInBand --forceExit
```

## Ce que le relecteur doit tenter de casser

Un jeton rejoué, d'une autre action, d'un autre corps, de la même personne que l'appelant, d'un `ORGANIZER_ADMIN` sur
terminal ; une opération ajoutée à `APPROVAL_OPERATIONS` sans ADR ; un jeton accepté sur la seule foi de ses claims ; un
essai
de PIN compté après l'appel Keycloak, ou dépassé sous 20 essais parallèles ; un `403` dont le corps ou le temps diffère
selon
la cause ; un jeton du royaume `cashless` accepté comme approbation ; un PIN ou un jeton dans un journal, l'audit ou une
réponse rejouée ; un jeton valide plus de 5 minutes ; un `act_hash` entier dans l'audit.

## Definition of Done

- Tests ciblés verts ; mutations notées (retirer la comparaison `act_hash`, retirer `CL091`, relire `act` dans le jeton,
  ajouter une opération à la liste).
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu).
- Commit, `mark-status T040 … T043`, `align-lane`, `move-task --to for_review`. **À faire relire par une personne** :
  `oidc-verifier.ts`, `onsite-approval.ts`, `approval-token.service.ts` (cryptographie, droits).

## Reviewer Guidance

- La liaison en base est-elle la seule source de `act` et `act_hash` ? Le rôle du valideur est-il relu en base à chaque
  usage ? Les tests changés par la mission sont-ils nommés ?
