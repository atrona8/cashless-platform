---
work_package_id: WP07
title: 'API : caissier, activation et renvoi de l’accès, règles du PIN'
dependencies: [WP01, WP03, WP06]
requirement_refs:
- FR-009
- FR-010
- FR-012
- FR-017
- NFR-001
- NFR-002
- NFR-005
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-personnel-droits-01M9R1ES
base_commit: 94eb9f5d53548e18edce143ec529136b7e3a9c19
created_at: '2026-12-14T10:16:31.258174+00:00'
subtasks: [T035, T036, T037, T038, T039]
phase: Phase 3 - Connexion du personnel
agent: claude
history:
- timestamp: '2026-12-13T00:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/identity/cashier-access/activate.service.ts
create_intent: [apps/api/src/common/pin-rules.ts, apps/api/src/identity/cashier-access/activate.service.ts, apps/api/src/identity/cashier-access/cashier-activation.controller.ts, apps/api/test/unit/common/pin-rules.spec.ts, apps/api/test/integration/identity/cashier-activation.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/common/pin-rules.ts, apps/api/src/identity/cashier-access/activate.service.ts, apps/api/src/identity/cashier-access/cashier-activation.controller.ts, apps/api/src/identity/cashier-access/cashier-access.service.ts, apps/api/src/identity/cashier-access/cashier-access.controller.ts, apps/api/src/identity/cashier-access/cashier-access.module.ts, apps/api/src/identity/cashier-access/cashier-code.ts, apps/api/test/unit/common/pin-rules.spec.ts, apps/api/test/integration/identity/cashier-activation.spec.ts, apps/api/test/integration/identity/cashier-access.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP07 : API : caissier, activation et renvoi de l’accès, règles du PIN

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis la fiche commune `docs/passation-E/fiche-implementation.md` (commandes, base `cashless_ewp07`, règles,
secrets, fin de lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §0 (E2, E3), §1.1 (`activateCashier`), §1.2 (`resendCashierAccess`, `getDeviceConfig` pour
  l'état),
  §3 (`cashier_code_attempt`, `cashier_code_consume`, `staff_mirror_upsert`), §4.2, §5 (liste fermée,
  `TerminalIdentity`) ;
- `<M>/research.md` R-10, R-15, R-19, R-20, R-25, R-26 ; `<M>/spec.md` FR-009, FR-010, FR-012, récit 5 ;
- code existant : `apps/api/src/identity/cashier-access/cashier-access.{service,controller,module}.ts`,
  `cashier-code.ts`
  (déjà prêt : `cashierCodeHash`, `generateCashierCode`, clé `CASHIER_CODE_KEY`), `apps/api/src/common/pin-pattern.ts`
  (`PIN_PATTERN`, à réutiliser), `apps/api/src/vendors/vendor-sessions.controller.ts` (modèle d'une route de terminal
  `@DeviceAuth()` + `assertDeviceMode` + `@Idempotent({ transient })`), `apps/api/src/operator-settings/{sms,mail}/`
  (ports `SMS_SENDER`, `MailSender`, faux refusés en production) ;
- de WP03 (`0129`) : `cashier_code_attempt`, `cashier_code_consume`, `staff_mirror_upsert` ; de WP06 :
  `TerminalIdentity`
  (`createMirror`, `setPin`, `clearPin`) ; de WP01 : `ProblemCode` et réglage `cashier_access_method`.

## Arbitrages de l'orchestrateur (13/12/2026, `interfaces.md` E9 à E14)

- **E9 (décision du porteur)** : `resendCashierAccess` et `activateCashier` valent pour une personne qui a un rôle
  `CASHIER` **ou** `SUPERVISOR` actif sur un événement de l'organisateur (requête de `cashier-access.service.ts` l. 36
  élargie) ; le miroir est créé au premier code dans les deux cas. Partout ci-dessous, « caissier » couvre les deux,
  sauf la session (WP08, `CASHIER` seul). Test : un superviseur activé obtient un jeton d'approbation (faux du WP06).
- **E12** : `TerminalIdentity` vient de `apps/api/src/identity/staff-accounts/terminal-identity.module.ts` (WP06).

## Objective

Le caissier utilise son code d'activation une fois, en ligne, et choisit son PIN **en un appel** (`activateCashier`,
R-26). `resendCashierAccess` retire le PIN, annule le code ouvert, émet un nouveau code selon `cashier_access_method`.
Le
module `pin-rules.ts` est la seule source des règles du PIN (caissier, superviseur, vendeur : WP09 le réutilise).

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP01, WP03, WP06 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission personnel-droits-01M9R1ES`.

## Fichiers communs et retouches hors carte

- `pin-rules.ts` : à ce lot seul ; WP09 l'importe (`assertStrongPin`, `drawPin`) : n'en change plus les noms ni les
  signatures après le commit, **fige-les tôt**.
- `cashier-access.module.ts` : à ce lot ; l'enregistrement du module dans `app.module.ts` est une retouche hors carte
  d'une ligne si le module est nouveau (sinon rien).
- Registres communs : WP01 (`ACTIVATION_CODE_INVALID`, `PIN_TOO_WEAK` existant, audit `CASHIER_ACTIVATED`,
  `CASHIER_CODE_FAILED`, `CL087`, réglage du catalogue). N'y touche pas.
- `config.ts` : WP06. `CASHIER_CODE_HMAC_KEY` existe déjà.

## Subtask T035 : `pin-rules.ts`

- `assertStrongPin(pin)` : lève `ProblemException('PIN_TOO_WEAK', { status: 422 })` pour six chiffres identiques, suite
  croissante ou décroissante, et pour la liste fermée d'au moins 20 codes de R-19 (`123456`, `000000`, `111111`…, liste
  exacte figée par un test). Le message ne reprend pas le PIN. Pas d'import d'argon2 (module neutre, comme
  `pin-pattern.ts`).
- `drawPin()` : `randomInt`, nouveau tirage tant que le PIN est faible ; jamais `Math.random`.
- Test unitaire : liste figée (instantané), suites, répétitions, `123456` refusé, 10 000 tirages tous valides.

## Subtask T036 : `activateCashier`

- Route `POST /cashiers/{cashier_id}/activate`, terminal du guichet (`@DeviceAuth()`, mode `TOPUP_DESK`),
  `@Idempotent({ scope: deviceScope, transient: true, keyUuid: true })`, corps `{ code, pin }`, réponse `204`.
- Ordre **exact** (§1.1) : terminal valide et mode ; forme (`8 chiffres`, `PIN_PATTERN`) ; `assertStrongPin` **avant**
  de
  compter l'essai ; `cashier_code_attempt(user)` (compte avant la comparaison, verrou de ligne, `CL087` au 6e) ;
  empreinte
  recalculée `cashierCodeHash` et `timingSafeEqual` ; pose du PIN `TerminalIdentity.setPin` (non temporaire) ;
  `cashier_code_consume` ; `staff_mirror_upsert(pin_set = true)` ; audit `CASHIER_ACTIVATED` (sans code ni PIN).
- Recherche du code **par personne** (jamais par empreinte seule). Code absent : calculer une empreinte factice, même
  durée, même corps `401 ACTIVATION_CODE_INVALID` pour code faux, expiré, annulé, épuisé, inconnu, caissier d'un autre
  événement, désactivé ou déjà activé. Échec de la pose du PIN : le code reste ouvert, l'essai reste compté (R-26).
- Le caissier doit avoir le rôle `CASHIER` sur l'événement du terminal ; sinon la même `401`.

## Subtask T037 : `resendCashierAccess`

- `cashier-access.service.ts` : en plus de l'émission existante : `TerminalIdentity.clearPin` (`deleteCredential`),
  `staff_mirror_upsert(pin_set = false)`, annulation du code ouvert (déjà faite par `cashier_activation_code_issue`),
  `staff_session_revoke_user(user, 'ACCESS_RESENT')` (WP03, fermeture immédiate des sessions).
- Envoi selon `cashier_access_method` : `IN_PERSON` (défaut) : code rendu une fois dans la réponse `transient` ; `SMS`
  ou
  `EMAIL` : envoyé par les canaux existants, **non rendu** dans la réponse. Échec d'envoi : le code n'est pas affiché et
  « renvoyer l'accès » reste possible (R-10). Faux SMS ou e-mail : jamais en production (déjà gardé, un test par canal).
- `@RequireRecentAuth()` y est déjà ; vérifie qu'il précède l'idempotence. La portée reste `ORGANIZER_ADMIN` (au
  back-office
  seulement ; la décision de l'enchaînement `createUser`, `grantRole`, `resendCashierAccess` est E2).

## Subtask T038 : compte miroir

- À l'émission du **premier** code d'une personne (`CASHIER`), `ensureMirror` : `TerminalIdentity.createMirror(user)`
  puis
  `staff_mirror_upsert` (identifiant du miroir = `app_user.id`, sans e-mail ; R-15). Idempotent : un second appel ne
  crée
  rien. Si Keycloak échoue : le miroir reste en attente (`synced_at` vide), le rapprochement de WP05 rattrape, le code
  reste émis.

## Subtask T039 : tests

`cashier-activation.spec.ts` (récit 5) : code bon → PIN posé, code consommé ; 5 faux → `CL087` au 6e (`401`) ; 72 h
écoulées → même `401` ; `123456` refusé en `422` **sans** consommer d'essai ; 20 essais parallèles : 0 dépassement ;
même corps et écart de temps médian < 20 ms (50 essais) entre code faux et caissier inconnu ; code absent de tous les
journaux, de l'audit et de `api_idempotency` ; rejeu de la même clé : `409`.

## Points de sécurité du lot

- Écarts acceptés : ADR-360 / OP-N333 (PIN dans le royaume `cashless-terminal`). Test de borne :
  `terminal-realm.spec.ts`
  est à WP06 ; ici, la pose du PIN passe seulement par `TerminalIdentity.setPin`.
- Renforcement : l'activation en un appel n'a pas d'état « code vérifié » intermédiaire.
- Aucun secret (code, empreinte, PIN) dans journal, audit, URL, message d'erreur, réponse rejouée.

## Tests ciblés à lancer

```
SKIP_LATENCY=1 npx jest test/unit/common/pin-rules test/integration/identity/cashier \
  test/unit/production-guard.spec.ts test/unit/architecture.spec.ts --runInBand --forceExit
```

## Ce que le relecteur doit tenter de casser

Un code cherché par empreinte seule ou comparé avec `===` ; un 6e essai accepté ; un essai compté après la comparaison ;
20 essais parallèles qui dépassent 5 ; un code réutilisable ou valable après `resendCashierAccess` ; un corps ou un
temps
de `401` qui diffère selon la cause ; `123456` accepté ; un PIN qui consomme un essai de code quand il est trop simple ;
un code ou PIN dans un journal, l'audit ou une réponse rejouée ; un faux SMS ou e-mail démarré en production ; une
session
encore valide après le renvoi de l'accès.

## Definition of Done

- Tests ciblés verts ; mutations notées (retirer `timingSafeEqual`, compter l'essai après la comparaison, retirer
  l'ordre `assertStrongPin` avant l'essai, retirer la révocation des sessions).
- `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p apps/api/tsconfig.json` (code de sortie lu).
- Commit, `mark-status T035 … T039`, `align-lane`, `move-task --to for_review`. **À faire relire par une personne** :
  `activate.service.ts`, `cashier-code.ts` (cryptographie, clés).

## Reviewer Guidance

- L'essai est-il compté en base avant toute comparaison ? Le chemin du code absent fait-il le même travail que le chemin
  du code faux ? `pin-rules.ts` est-il importable sans argon2 ?
