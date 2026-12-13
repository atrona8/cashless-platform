---
work_package_id: WP09
title: 'Vendeurs : PIN tiré ou choisi, activation, changement, déblocage'
dependencies: [WP04, WP07, WP10]
requirement_refs:
- FR-003
- FR-011
- FR-012
- FR-014
- FR-017
- NFR-002
- NFR-005
- C-004
planning_base_branch: feat/personnel-droits
merge_target_branch: feat/personnel-droits
branch_strategy: Planning artifacts for this mission were generated on feat/personnel-droits. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/personnel-droits unless the human explicitly redirects the landing branch.
subtasks: [T049, T050, T051, T052, T053]
phase: Phase 3 - Connexion du personnel
agent: claude
history:
- timestamp: '2026-12-13T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/vendors/
create_intent: [apps/api/src/vendors/vendor-activation.controller.ts, apps/api/src/vendors/vendor-activation.service.ts, apps/api/src/vendors/vendor-codes.ts, apps/api/src/vendor-pin/vendor-pin-change.service.ts, apps/api/test/integration/vendors/vendor-activation.spec.ts, apps/api/test/integration/vendors/vendor-unlock.spec.ts, apps/api/test/integration/vendors/vendor-pin-change.spec.ts, apps/api/test/integration/vendors/vendor-pin-mode.spec.ts]
execution_mode: code_change
model: sonnet
owned_files: [apps/api/src/vendors/vendors.controller.ts, apps/api/src/vendors/vendors.service.ts, apps/api/src/vendors/vendors.dto.ts, apps/api/src/vendors/vendors.module.ts, apps/api/src/vendors/vendor-sessions.service.ts, apps/api/src/vendors/vendor-pin.client.ts, apps/api/src/vendors/vendor-activation.controller.ts, apps/api/src/vendors/vendor-activation.service.ts, apps/api/src/vendors/vendor-codes.ts, apps/api/src/vendor-pin/vendor-pin-internal.controller.ts, apps/api/src/vendor-pin/vendor-pin-server.module.ts, apps/api/src/vendor-pin/vendor-pin-change.service.ts, apps/api/test/integration/vendors/vendors.spec.ts, apps/api/test/integration/vendors/vendor-fixtures.ts, apps/api/test/integration/vendors/vendor-activation.spec.ts, apps/api/test/integration/vendors/vendor-unlock.spec.ts, apps/api/test/integration/vendors/vendor-pin-change.spec.ts, apps/api/test/integration/vendors/vendor-pin-mode.spec.ts, apps/api/test/integration/vendor-pin/vendor-pin-process.spec.ts, apps/api/test/unit/vendors/vendors.dto.spec.ts]
role: implementer
tags: []
tracker_refs: []
---
# Work Package Prompt: WP09 : Vendeurs : PIN tiré ou choisi, activation, changement, déblocage

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-E/fiche-implementation.md` (ne la relis pas ici), ce prompt, puis
seulement :

- `<M>/interfaces.md` §0 (E3, E4, E6, E8), §1.1 (`activateVendor`, `changeVendorPin`, `unlockVendor`), §1.2 (lignes
  `createVendor`, `setVendorPin`, `setVendorStatus`, `listTerminalVendors`), §2 (colonne Vendeur), §3 (fonctions
  `vendor_*`), §4.3 ;
- `<M>/research.md` R-19, R-27, R-28 ; `<M>/spec.md` Récits 6 et 7, FR-011, FR-012, FR-014 ;
- migration de WP03 (`0129_staff_login.sql`, fusionnée par `merge-deps.sh`) : tables `vendor_activation_code`,
  fonctions `vendor_code_*`, `vendor_activate`, `vendor_change_pin`, `vendor_unlock` ;
- le code existant : `apps/api/src/vendors/vendors.controller.ts` (création, `setPin`, `setStatus`),
  `vendor-sessions.controller.ts` et `vendor-sessions.service.ts` (`listForTerminal`), `vendor-pin.client.ts`
  (`hash`, `open`), `apps/api/src/vendor-pin/vendor-pin-internal.controller.ts` (`/open`, `/hash`),
  `pin-attempt-lock.ts` ; côté approbation : `apps/api/src/approval/onsite/onsite-approval.ts` (décorateur et
  `consumeOnsiteApproval`), `apps/api/src/media/lifecycle/release.controller.ts` (modèle d'usage) ;
- livrés des lots amont (lire, ne pas modifier) : `apps/api/src/common/pin-rules.ts` (WP07 : `assertStrongPin`,
  `drawPin`), `apps/api/src/identity/cashier-access/cashier-code.ts` (empreinte et comparaison), `role-rules.ts` (WP04 :
  `canManage`).

## Objective

Le PIN d'un vendeur n'est plus jamais tapé par un administrateur (ADR-307). Selon `vendor_pin_mode`, le serveur tire le
PIN (`GENERATED`, rendu une fois) ou émet un code d'activation (`SELF_CHOSEN`) avec lequel le vendeur choisit son PIN
sur le terminal. Le vendeur change ensuite son PIN ; un administrateur ou un superviseur le débloque sans toucher au PIN.

## Branch Strategy

- Planification et fusion : `feat/personnel-droits`. Dépend de WP04, WP07, WP10 : `merge-deps.sh <lettre>` d'abord.
- `LC_ALL=C LANG=C spec-kitty agent action implement WP09 --agent claude --mission personnel-droits-01M9R1ES`.

## Sous-tâches

### T049 — `createVendor` et `setVendorPin` (`vendors.controller.ts`, `.service.ts`, `.dto.ts`)

- `parseVendorCreate` n'accepte plus `pin` (champ inconnu : `422`). `x-roles` `[ORGANIZER_ADMIN, MERCHANT_ADMIN]` ; la
  portée vient de `canManage` (WP04) : `OPERATOR_ADMIN` refusé, `ORGANIZER_ADMIN` seulement pour un commerçant interne.
- Lire `vendor_pin_mode` par le résolveur de configuration existant (WP01 en a posé la clé au catalogue). `GENERATED` :
  `drawPin()` côté API, hachage par `vendor-pin` (`/hash`), `create_vendor(p_pin_hash)`, réponse `201` `VendorCreated` =
  `Vendor` + `pin`. `SELF_CHOSEN` : `create_vendor` avec `p_pin_hash` NULL, `vendor_code_issue` (empreinte du code, 72 h),
  réponse `Vendor` + `activation_code` et `activation_expires_at`.
- `setVendorPin` : **réinitialisation sans PIN dans le corps** (R-28) ; même logique selon le mode ; lève le blocage,
  ferme les sessions. Réponses **transitoires** (`@Idempotent({ scope: 'bo:', transient: true })`, E3) ; `@RequireRecentAuth`
  (FR-017) avant l'idempotence. Retirer `pinFields` devenus sans objet.
- `setVendorStatus` : seuls `x-roles` et la règle de portée changent ; réactiver ne débloque pas.

### T050 — `activateVendor` (`vendor-activation.controller.ts`, `.service.ts`, `vendor-codes.ts`)

- `POST /vendors/{vendor_id}/activate`, `@DeviceAuth()`, terminal de caisse ou TPE, `@Idempotent` transitoire. Ordre de
  §1.1 : forme du corps ; `assertStrongPin` (`PIN_TOO_WEAK` **avant** de compter) ; `vendor_code_attempt` (compte
  l'essai, `CL090` au 6e) ; empreinte recalculée avec `VENDOR_CODE_HMAC_KEY` et `timingSafeEqual` ; hachage par
  `vendor-pin` ; `vendor_activate`. Seul un vendeur `TO_ACTIVATE` du point de vente du terminal est activable.
- Refus `401 ACTIVATION_CODE_INVALID`, **même corps et même chemin de code** pour code faux, expiré, annulé, épuisé,
  inconnu, vendeur d'un autre point de vente, déjà activé (empreinte factice calculée). Audit `VENDOR_ACTIVATED`.
- `vendor-codes.ts` : empreinte (`HMAC-SHA-256` du code, clé `VENDOR_CODE_HMAC_KEY`) et tirage du code à 8 chiffres ;
  réutilise ce que `cashier-code.ts` exporte ; s'il faut le généraliser, ne le modifie pas (fichier d'un autre lot) :
  duplique le minimum et signale-le dans la note.

### T051 — `changeVendorPin` (`vendor-pin-change.service.ts`, `vendor-pin-internal.controller.ts`)

- Route interne `POST /internal/vendor-pin/change` du processus `vendor-pin` (signée comme `/open`, corps strict
  `vendorId`, `deviceId`, `operatorId`, `oldPin`, `newPin`). Le processus appelle `begin_vendor_pin_check` (**essai
  compté avant** la vérification d'argon2 : un ancien PIN faux compte comme un essai faux, 5 = blocage), vérifie
  `old_pin`, refuse `new_pin` égal à l'ancien, hache, appelle `vendor_change_pin` (ferme les autres sessions,
  `PIN_CHANGED`). `cashless_pin` seul exécute `vendor_change_pin` (droits de WP03).
- Côté API : `POST /vendors/{vendor_id}/pin-change` (`VendorPinSelfChange`), session de vendeur ouverte **sur ce terminal
  pour ce vendeur** (`VendorSessionGuard`), `assertStrongPin(new_pin)`, `@RequestLock(PIN_ATTEMPT_REQUEST_LOCK)` comme
  `open`, transitoire. Client : ajouter `change()` à `vendor-pin.client.ts` (même règles : délai 2 s, aucune relance,
  aucun repli local, jamais de PIN dans une erreur). Refus `401 VENDOR_PIN_INVALID`, même corps que `openVendorSession`.
  Audit `VENDOR_PIN_CHANGED`.

### T052 — `unlockVendor` (`vendor-activation.controller.ts`, `.service.ts`)

- `POST /vendors/{vendor_id}/unlock`, deux voies. **Personne** (`ORGANIZER_ADMIN` d'un commerçant interne,
  `MERCHANT_ADMIN` du commerçant, `SUPERVISOR` de l'événement du vendeur) : `@RequireRecentAuth`, jamais la personne du
  vendeur lui-même, `404` hors périmètre (même corps qu'un inconnu). **Terminal** (`DEVICE`) : `X-Approval-Token`
  obligatoire (`APPROVAL_REQUIRED` s'il manque), `act` = `unlockVendor`, valideur = `SUPERVISOR` seul (OP-N336),
  consommation dans la transaction métier (`consumeOnsiteApproval`).
- Effet : `vendor_unlock(p_vendor, p_actor)` (auteur = la personne ou le valideur) : `locked_at` et `failed_attempts` à 0,
  `pin_hash` **intact**. Audit `VENDOR_UNLOCKED` (jamais de PIN). Réponse `200` `Vendor`.

### T053 — `listTerminalVendors` et tests (`vendor-sessions.service.ts`, tests)

- Chaque vendeur du terminal gagne `state` : `ACTIVE`, `TO_ACTIVATE` (`pin_hash` NULL, via `vendor_public.pin_set`) ou
  `LOCKED`. Ne rend jamais d'empreinte.
- Tests Jest neufs, un fichier par sujet (`vendor-pin-mode`, `vendor-activation`, `vendor-pin-change`,
  `vendor-unlock`) ; adapter `vendors.spec.ts`, `vendor-fixtures.ts`, `vendors.dto.spec.ts` et
  `vendor-pin-process.spec.ts` aux changements voulus (plus de `pin` à la création) et **nomme-les dans la note**.
  Un test ailleurs qui poste un `pin` à `createVendor` (grep `createVendor`) est une retouche hors carte à déclarer.

## Points de sécurité du lot

- Aucun écart nouveau. Concernés : OP-N335/ADR-362 (jeton lié en base, valideur `SUPERVISOR` seul, OP-N336) et E3
  (réponses transitoires). Un administrateur qui fournit un PIN (champ présent) doit échouer : test qui échoue si le
  champ revient dans `VendorCreate` ou `VendorPinChange`.
- Borne à écrire : `unlockVendor` ne change jamais `pin_hash` (comparer l'empreinte avant et après) ; un vendeur ne se
  débloque pas lui-même ; `APPROVAL_OPERATIONS` n'est pas élargi par ce lot.
- Secrets : ni PIN, ni code, ni empreinte dans une réponse rejouée, un journal, un audit, un message d'erreur. Test :
  rejeu de la même `Idempotency-Key` d'une création en `GENERATED` rend `409 CONFLICT_STATE`, jamais le PIN.
- Fichiers à faire relire par une personne : `vendor-codes.ts`, `vendor-activation.service.ts`,
  `vendor-pin-change.service.ts` (empreintes, comparaison à temps constant, ordre des essais).

## Tests ciblés à lancer

```
cd apps/api   # dans la lane, avec PGDATABASE=cashless_ewp09 et tools/dev-db/env.sh (fiche commune)
SKIP_LATENCY=1 npx jest test/integration/vendors test/integration/vendor-pin test/unit/vendors --runInBand --forceExit
SKIP_LATENCY=1 npx jest test/unit/architecture.spec.ts test/unit/errors --runInBand --forceExit
```

pgTAP de rappel (WP03, ne pas modifier) : `tests_vendors.sql`, `tests_execute_grants.sql`.

## Ce que le relecteur doit tenter de casser

PIN envoyé par l'administrateur et accepté ; `123456` accepté à l'activation ou au changement ; code cherché par
empreinte seule ou comparé avec `===` ; 6e essai de code accepté ; 20 activations parallèles qui dépassent 5 essais ;
ancien PIN faux non compté à `changeVendorPin` ; `unlockVendor` par la personne bloquée, par un `ORGANIZER_ADMIN` sur
terminal, avec un jeton rejoué ou d'une autre opération ; `pin_hash` modifié par le déblocage ; PIN ou code dans un
journal, l'audit ou une réponse rejouée ; `403` différent selon que le vendeur existe ; `OPERATOR_ADMIN` qui crée un
vendeur.

## Definition of Done

- T049 à T053 faits ; tests ciblés verts ; `npx eslint`, `npx prettier --check`, `npx tsc --noEmit -p
  apps/api/tsconfig.json` (code de sortie lu) propres sur les fichiers du lot.
- Mutation vérifiée pour : refus du champ `pin`, comptage de l'essai avant comparaison, `pin_hash` intact au déblocage,
  jeton obligatoire sur la voie terminal.
- Commit `feat(WP09): …` avec la ligne `Co-Authored-By`, `mark-status`, `align-lane.sh`, `move-task … --to for_review`.
