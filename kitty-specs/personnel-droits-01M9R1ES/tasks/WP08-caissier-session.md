---
work_package_id: WP08
title: 'API : caissier, session liée au terminal, blocage et déblocage'
dependencies: [WP07, WP10]
requirement_refs:
- FR-013
- FR-014
- FR-017
- NFR-001
- NFR-002
- NFR-003
- NFR-005
- C-003
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T044, T045, T046, T047, T048]
phase: Phase 3 - Connexion du personnel
agent: claude
history:
- timestamp: '2026-12-13T00:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/staff-session/staff-session.service.ts
create_intent: [apps/api/src/identity/staff-session/staff-session.controller.ts, apps/api/src/identity/staff-session/staff-session.service.ts, apps/api/src/identity/staff-session/staff-session.module.ts, apps/api/src/identity/staff-session/cashier-unlock.controller.ts, apps/api/src/identity/staff-session/cashier-unlock.service.ts, apps/api/test/integration/identity/staff-session.spec.ts, apps/api/test/integration/identity/cashier-unlock.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/identity/staff-session/staff-session.controller.ts, apps/api/src/identity/staff-session/staff-session.service.ts, apps/api/src/identity/staff-session/staff-session.module.ts, apps/api/src/identity/staff-session/cashier-unlock.controller.ts, apps/api/src/identity/staff-session/cashier-unlock.service.ts, apps/api/src/identity/authentication.guard.ts, apps/api/src/identity/staff-token.decorator.ts, apps/api/src/devices/config/device-config.service.ts, apps/api/test/unit/identity/authentication-guard.spec.ts, apps/api/test/integration/identity/staff-session.spec.ts, apps/api/test/integration/identity/cashier-unlock.spec.ts, apps/api/test/integration/devices/config.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP08 : API : caissier, session liée au terminal, blocage et déblocage

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis la fiche commune `docs/passation-E/fiche-implementation.md` (commandes, base `cashless_ewp08`, règles,
secrets, fin de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E3, E6), §1.1 (`createStaffSession`, `unlockCashier`), §1.2 (`getDeviceConfig`), §3
  (`begin_staff_pin_check`,
  `staff_pin_check_ok`, `staff_unlock`, `staff_session_open`, `staff_session_check`, `staff_session_revoke_user`,
  `identify_staff_mirror`), §5 ;
- `<M>/research.md` R-01, R-02, R-03, R-11, R-13, R-15, R-25 ; `<M>/spec.md` FR-013, FR-014, récit 5 et 7 ;
- code existant : `apps/api/src/identity/authentication.guard.ts` (lecture de `X-Staff-Authorization`),
  `staff-token.decorator.ts`, `apps/api/src/vendors/vendor-sessions.controller.ts` et `pin-attempt-lock.ts` (modèle :
  verrou
  d'essai par terminal, `@RequestLock`, `nonFinal: ['RATE_LIMITED']`),
  `apps/api/src/devices/config/device-config.service.ts` ;
- les constructions `new AuthenticationGuard(…)` dans `apps/api/src/cash-sessions/terminal-or-person.guard.ts` (~l.79)
  et
  `apps/api/src/topups/psp/psp-topup-caller.guard.ts` (~l.95), et `apps/api/src/media/lifecycle/counter-access.ts` ;
- de WP10 : `verifyStaffSession` dans `oidc-verifier.ts` (nom à confirmer dans sa note) et
  `test/support/terminal-realm-tokens.ts` ;
  de WP06 : `TerminalIdentity.passwordGrant`, `clearBruteForce` ; de WP07 : `ensureMirror`, `assertStrongPin` ;
  de WP03 : les fonctions de §3.

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E9** : `DeviceConfig.cashiers` liste les `CASHIER` **et** les `SUPERVISOR` actifs de l'événement du terminal, avec
  `role` ; `createStaffSession` reste réservé au `CASHIER` (un superviseur → même `401 STAFF_PIN_INVALID`).
- **E10** : voir T045. **E12** : `TerminalIdentity` vient de `staff-accounts/terminal-identity.module.ts` (WP06).

## Objective

Le caissier ouvre une session de 12 h au plus au guichet avec son PIN (`createStaffSession`) : essais comptés en base
avant l'appel Keycloak, 5 PIN faux = blocage de 15 min sur tous les terminaux, session **liée au terminal en base**
(`staff_session`, ADR-361). Toute requête portant `X-Staff-Authorization` n'est acceptée que du terminal de la session.
`unlockCashier` lève le blocage sans toucher au PIN. `getDeviceConfig` rend la liste des caissiers et leur état.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP07 et WP10 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission personnel-droits-01M9R1ES`.

## Fichiers communs et retouches hors carte (à nommer dans la note)

- `oidc-verifier.ts` : WP10, **pas à toi**. Tu appelles `verifyStaffSession` ; si un besoin manque, signale-le, ne le
  code pas.
- `authentication.guard.ts` et `staff-token.decorator.ts` : à toi.
- Plusieurs gardes construisent `AuthenticationGuard` à la main (liste ci-dessus) : si tu changes son constructeur ou sa
  signature, les retouches de ces trois fichiers sont **hors carte déclarée**, une ligne chacune. Préfère un changement
  sans effet sur le constructeur (ex. la liaison au terminal lue sur `req` posé par `DeviceGuard`).
- `config.ts` : WP06. Registres communs : WP01 (`STAFF_PIN_INVALID`, `CL088`, audit `STAFF_SESSION_OPENED`,
  `STAFF_PIN_FAILED`, `STAFF_LOCKED`, `CASHIER_UNLOCKED`). `app.module.ts` : une ligne d'import hors carte.
- `staff-session/terminal-client.ts` (cité par `interfaces.md` §4.1) : n'en crée un que si `TerminalIdentity` de WP06 ne
  suffit pas ; sinon n'y touche pas et dis-le.

## Subtask T044 : `createStaffSession`

- Route `POST /staff-sessions`, `@DeviceAuth()` mode `TOPUP_DESK`, `@RequestLock(PIN_ATTEMPT_REQUEST_LOCK)` (un essai à
  la
  fois par terminal, `429 RATE_LIMITED` sinon), `@Idempotent({ scope: deviceScope, transient: true, keyUuid: true,
  pinFields: ['pin'], nonFinal: ['RATE_LIMITED'] })`, corps `{ cashier_id, pin }`, `201 { access_token, token_type:
  "Bearer", expires_at }`, réponse **transitoire**.
- Ordre (§1.1) : terminal valide, mode, événement du terminal ; forme du PIN ; `begin_staff_pin_check(user, device)`
  (compte
  l'essai **avant** Keycloak ; `REFUSED` ou `CL088`) ; `TerminalIdentity.passwordGrant('session', miroir, pin)` ;
  `verifyStaffSession` (signature, émetteur, `sub` = miroir du caissier) ; `staff_pin_check_ok` ;
  `staff_session_open(jti, caissier, terminal, expiration ≤ 12 h)` ; audit `STAFF_SESSION_OPENED` (jamais jeton ni PIN).
- Refus : `401 STAFF_PIN_INVALID`, **même corps, même temps** pour PIN faux, inconnu, verrouillé, désactivé, sans rôle
  `CASHIER` sur l'événement du terminal, à activer. Verrouillage au 5e PIN faux : audit `STAFF_LOCKED`.
- Les clients Keycloak sont comptés en seconde couche seulement (seuil plus haut, WP06) : le blocage de 15 min vient de
  la base.

## Subtask T045 : liaison au terminal

- Toute requête portant `X-Staff-Authorization` (route `@StaffToken()`) : après la vérification du jeton, appeler
  `staff_session_check(jti, terminal appelant)` ; absente, révoquée, expirée ou d'un autre terminal : `401` (même corps
  que
  jeton invalide). Le principal reste relu en base à chaque requête (la liaison n'est jamais le seul garde).
- Le terminal appelant est connu **après** `DeviceGuard`, alors que la garde globale passe avant : choisis la place la
  plus
  étroite (garde globale qui pose `jti` sur la requête et contrôle à la fin de `DeviceGuard`, ou garde de liaison
  ajoutée
  aux routes de guichet) et nomme-la dans la note ; ne duplique pas la requête SQL.
- **Tranché (E10)** : après E, `X-Staff-Authorization` n'accepte **que** un jeton du royaume `cashless-terminal`
  (`verifyStaffSession`) lié au terminal appelant par `staff_session_check` ; plus aucun jeton du royaume `cashless`
  dans cet en-tête, sans période de double acceptation. Les tests existants qui en forgeaient changent exprès :
  nomme-les dans la note. Test de borne : un jeton `cashless` valide dans cet en-tête → `401`.

## Subtask T046 : `unlockCashier`

- Route `POST /cashiers/{cashier_id}/unlock`, `@Idempotent({ scope: 'bo:' })`, `200`. Deux voies : (a) personne
  (`ORGANIZER_ADMIN` de l'organisateur de l'événement du caissier, `SUPERVISOR` de cet événement),
  `@RequireRecentAuth()`,
  hors périmètre : `404` identique ; (b) terminal (`DEVICE`) avec `X-Approval-Token` obligatoire (`403
  APPROVAL_REQUIRED` si
  absent, `403 APPROVAL_INVALID` si invalide), opération `unlockCashier`, décorée par le mécanisme de WP10.
- `staff_unlock(user, actor)` (remet à zéro, `p_actor` ≠ la personne) puis `TerminalIdentity.clearBruteForce` (au mieux,
  rattrapable). **Le PIN reste** (test : le même PIN rouvre une session). Jamais la personne bloquée elle-même. Audit
  `CASHIER_UNLOCKED` (auteur ou valideur). Réponse : état du caissier, sans secret.

## Subtask T047 : `DeviceConfig.cashiers`

- `device-config.service.ts` : pour un terminal de guichet seulement, ajouter `cashiers: [{ cashier_id, display_name,
  state, locked_until? }]` (caissiers `CASHIER` de l'événement du terminal ; `ACTIVE`, `TO_ACTIVATE` (miroir sans PIN),
  `LOCKED`). Jamais d'empreinte ni de PIN ; un terminal d'un autre mode : champ absent. `config.spec.ts` adapté.

## Subtask T048 : tests

`staff-session.spec.ts` (SC-003 hors back-office) : PIN juste → session ; 5 faux → `STAFF_LOCKED` ; 15 min (horloge
injectée, ni plus ni moins) ; **20 essais parallèles : 0 dépassement** ; jeton présenté par un autre terminal → `401` ;
retrait de rôle, désactivation, `resendCashierAccess` : `401` à la requête suivante (NFR-003) ; PIN et jeton absents des
journaux, de l'audit et de `api_idempotency` ; même corps et écart médian < 20 ms (50 essais) entre PIN faux et caissier
inconnu. `cashier-unlock.spec.ts` : deux voies, personne bloquée refusée, PIN conservé.

## Points de sécurité du lot

- Écarts acceptés : ADR-361 / OP-N334 (jeton non lié au certificat, liaison en base), ADR-360 / OP-N333. Test de borne :
  jeton d'un autre terminal → `401`. **Aucun autre écart** (E10 applique le plan, ce n'en est pas un).
- Aucun faux en production : `FakeTerminalIdentity` (WP06) ; aucun nouveau chemin d'instanciation sans cette garde.

## Tests ciblés à lancer

```
SKIP_LATENCY=1 npx jest test/integration/identity/staff-session test/integration/identity/cashier-unlock \
  test/unit/identity/authentication-guard test/integration/devices/config test/integration/cash-sessions \
  test/unit/architecture.spec.ts --runInBand --forceExit
```

## Ce que le relecteur doit tenter de casser

Un essai de PIN compté après l'appel Keycloak, ou dépassé sous 20 essais parallèles ; un caissier bloqué plus ou moins
de
15 min ; un jeton de session accepté depuis un autre terminal ; une session valide après retrait du rôle, désactivation
ou
renvoi de l'accès ; un déblocage par la personne bloquée, ou qui change le PIN ; un `401` dont le corps ou le temps
diffère
selon la cause ; `unlockCashier` par terminal sans jeton d'approbation ; un PIN ou jeton dans un journal, l'audit ou une
réponse rejouée ; `cashiers` rendu à un terminal qui n'est pas de guichet.

## Definition of Done

- Tests ciblés verts ; mutations notées (retirer `staff_session_check`, compter l'essai après Keycloak, retirer le
  verrou de
  terminal, retirer l'exigence du jeton d'approbation).
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu).
- Commit, `mark-status T044 … T048`, `align-lane`, `move-task --to for_review`. **À faire relire par une personne** :
  `staff-session.service.ts`, `authentication.guard.ts`.

## Reviewer Guidance

- Où la liaison au terminal est-elle vérifiée, et existe-t-il une route de guichet qui y échappe ? Le compteur est-il la
  seule source du blocage de 15 min ? Les retouches hors carte sont-elles nommées ?
