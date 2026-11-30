---
work_package_id: WP02
title: Signataire lié aux clés des terminaux, conversion DER et vérification des clés
dependencies:
- WP01
requirement_refs:
- FR-005
- FR-008
- FR-009
- FR-014
- NFR-004
- NFR-005
- C-002
- C-003
- C-006
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: f8ebbbea03dff095f1c3dd4cf8b334b84a791a22
created_at: '2026-11-30T12:29:42.903783+00:00'
subtasks: [T006, T007, T008, T009, T010]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/device-keys/
create_intent:
- apps/api/src/device-keys/ecdsa-der.ts
- apps/api/src/device-keys/device-signing-keys.ts
- apps/api/src/device-keys/key-check.ts
- apps/api/src/device-keys/device-keys.module.ts
- apps/api/test/unit/device-keys/ecdsa-der.spec.ts
- apps/api/test/unit/device-keys/device-signing-keys.spec.ts
- apps/api/test/unit/device-keys/key-check.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/device-keys/ecdsa-der.ts
- apps/api/src/device-keys/device-signing-keys.ts
- apps/api/src/device-keys/key-check.ts
- apps/api/src/device-keys/device-keys.module.ts
- apps/api/src/kms/kms.module.ts
- apps/api/test/unit/device-keys/ecdsa-der.spec.ts
- apps/api/test/unit/device-keys/device-signing-keys.spec.ts
- apps/api/test/unit/device-keys/key-check.spec.ts
- apps/api/test/unit/architecture.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Signataire lié et vérification des clés

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation, relecture : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`) :

- `<M>/interfaces.md` §1, §4 (fait foi) ; `<M>/contracts/ports.md` §`DeviceSigningKeys` ; `<M>/data-model.md`
  (états `DeviceKeysStatus`, invariants 1 à 3) ; `<M>/research.md` R-01, R-02, R-05, R-07 (A1, A2, A6) ;
- `apps/api/src/kms/kms.module.ts` (l. 31-47 `createKms`, l. 49-72 `KmsModule`), `kms.ports.ts` (l. 31-40 `SignPort`,
  l. 62-77 les deux erreurs), `fake-kms.ts` (l. 58-110 : `calls`, `failNext`, `isDisabled`), `aws/aws-kms.ts` (l. 40-120
  `forCapabilities`, l. 150-185 `sign` et `publicKey`, l. 228-243 `isDerEcdsaSignature`), `aws/aws-kms-client.ts` ;
- `apps/api/src/processes/worker.ts` (interface `ProcessWorker`, `alarm?()`), `processes/bootstrap.ts` l. 76-103
  (`ALARM_LOG_REPEAT_MS`, `AlarmLog`) et l. 232-253 (boucle des travailleurs du processus public),
  `topups/poller/psp-topup-poller.worker.ts` l. 30-50 (modèle d'un travailleur avec `alarmCode`), `process-base.ts` l. 40-44 ;
- `test/support/fake-servers/kms.ts` (faux serveur local) ; `src/device-keys/public-keys.ts` et
  `test/support/device-keys-fixtures.ts` (WP01, déjà fusionnés dans ta lane par `merge-deps.sh`).

## Objective

Donner au processus public le droit de signer avec **les deux seules clés configurées** (écart C-006, D3), sans lui
ouvrir `SIGN_PORT`, avec un délai, une traduction propre des erreurs et la machine d'états de démarrage (D4). Ce lot est
la borne de sécurité de la mission : c'est lui que la relecture humaine lira en premier.

Dépendances : WP01. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; si ta lane dépend d'autres lanes, `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>`
d'abord.

## Subtasks

### T006 — `ecdsa-der.ts` : `derToJose` et `joseToDer`

**But** : convertir la signature DER de KMS en `r||s` de 64 octets (RFC 7518 §3.4), avec un refus strict (R-02).

- `derToJose(der)` : `SEQUENCE { INTEGER r, INTEGER s }`, **longueurs courtes seulement** (< 128 : un octet de longueur ;
  tout `0x81…` est refusé), `0x30` puis `0x02` puis `0x02` aux bonnes places, aucun octet restant, entiers **positifs**
  (premier bit à 0), **sans zéro de tête superflu** (un `0x00` n'est permis que devant un octet ≥ 0x80), composante
  non nulle, 1 à 33 octets, 32 octets utiles au plus ; chaque composante complétée à gauche à 32 octets.
  Toute autre forme lève une `Error` (message sans octets de la signature).
- `joseToDer(raw)` : 64 octets exactement, encodage canonique minimal (zéros de tête retirés, `0x00` de signe si besoin),
  refus de `r` ou `s` nul. Sert aux tests et au faux.
- **Cas de test** (`ecdsa-der.spec.ts`) : composantes de 31, 32 et 33 octets (avec `0x00` de signe) ; aller-retour
  `joseToDer` puis `derToJose` sur 1 000 signatures réelles (`node:crypto`, `dsaEncoding: 'der'`, comparées à
  `ieee-p1363`) ; refus un par un : entier négatif, zéro de tête superflu, composante nulle, 34 octets utiles,
  longueur `0x81`, octets en trop, séquence tronquée, mauvais tag (`0x03`), longueur de séquence incohérente, entrée
  vide. Mutation : retire chaque contrôle, le cas correspondant doit échouer (note les mutations).
- **Pièges** : `r` avec un premier octet `0x00` suivi d'un octet < 0x80 (non canonique, doit être refusé alors que
  `crypto` l'accepte parfois) ; confondre longueur de séquence et longueur totale ; `Buffer` partagé (copie avant de
  rendre).

### T007 — `createDeviceSigningKms` dans `kms.module.ts`

**But** : l'unique voie par laquelle `device-keys/` atteint KMS (`interfaces.md` §4).

`createDeviceSigningKms(config): Pick<SignPort, 'sign' | 'publicKey'>`, config `Pick<AppConfig, 'production' | 'aws'>`
plus `externalModes?.deviceKeys` :
- mode `real` : `new AwsKms(createAwsKmsClient({ aws })).forCapabilities(['sign'])` (l. 45-46 le montre). **Sans** la
  garde du service `kms` (`enabled.includes('kms')`, l. 43) : la garde de `device-ca` et de `device-token-signer` est
  faite par WP03 et WP04. N'exporte pas `KMS_PROVIDER`, ne déclare aucun module Nest, n'est pas `global`.
- mode `fake` (ou absent) : `new FakeKms()` ; en production, `FakeInProductionError` (comme `createKms`).
- Le résultat est un objet gelé qui n'a que `sign` et `publicKey` (pas de `createKey`, pas de `disableKey`) : test de
  forme (`Object.keys`) et test que `generateMac` n'existe pas.
Ne change rien à `createKms` ni à `KmsModule` (les tests de `kms-module.spec.ts` restent verts, relance-les).

**Piège** : `AwsKms.forCapabilities(['sign'])` expose aussi `publicKey` (l. 84-95) : c'est voulu. Ne passe **jamais**
`'keyAdmin'`.

### T008 — `DeviceSigningKeys` : références liées, délai, traduction des erreurs

**But** : `device-signing-keys.ts` selon `interfaces.md` §4 / `contracts/ports.md`.

1. Exporte les types et `DEVICE_SIGNING_KEYS`, `DeviceKeysUnavailableError`. **Aucune méthode ne prend une référence de
   clé** : `sign(usage, message)` résout la référence active de l'usage dans une table figée à la construction
   (`{ ca: deviceCaKeyRef, token: deviceTokenKeyRef }`). Un `usage` inconnu (cast forcé) est refusé avant tout appel.
2. **Fabrique testable** (non nommée par `interfaces.md` ; propose `createDeviceSigningKeys({ kms, refs, timeoutMs,
   status, onKeyError })`, et signale-le dans la note de lane) : WP03 et WP04 en ont besoin pour lier un `FakeKms` ou le
   faux serveur à des références, sans passer par Nest. `isFake` vaut `kms` instance de `FakeKms` (en `real` : faux).
3. **Délai** : chaque appel KMS (`sign`, `publicKey`) passe par `Promise.race` entre l'appel et un minuteur de
   `deviceKeysKmsTimeoutMs` (NFR-004). Au-delà : `DeviceKeysUnavailableError`. **Le minuteur est toujours annulé**
   (`finally`, `clearTimeout`), et la promesse perdante reçoit un `.catch(() => {})` pour qu'un rejet tardif de KMS ne
   devienne pas un rejet non géré ; elle ne rend jamais sa valeur après coup.
4. **Traduction** : `KmsUnavailableError` → `DeviceKeysUnavailableError` ; `KmsKeyError` → `Error` interne (HTTP 500,
   pas 503) **avec** appel du rappel d'alarme (T009) ; toute autre erreur → interne, sans message de KMS ni référence de
   clé (NFR-005 : ni la référence, ni la signature, ni le message dans l'erreur ou le journal).
5. **Garde d'état** : si `status() !== 'READY'`, `sign` lève `DeviceKeysUnavailableError` **sans appeler KMS** (le compteur
   `FakeKms.calls.sign` reste à 0). `activePublicKey` reste appelable (il sert à la vérification).
6. **Taille** : message de plus de 4 096 octets refusé avant l'appel (`KMS_MAX_MESSAGE_BYTES`, déjà dans `AwsKms`,
   mais refuse aussi avec le faux).

**Cas de test** (`device-signing-keys.spec.ts`, sur `FakeKms`) :
- signature de chaque usage vérifiable avec la clé publique de la référence **de cet usage** et pas avec l'autre ;
- **aucune référence arbitraire** : espionne `FakeKms.sign` (ou compte `calls`) et prouve que seules les deux références
  configurées sont passées ; aucun argument de `sign` ne peut changer la référence (le type l'interdit, un test
  `// @ts-expect-error` le montre) ; mutation : fais lire la référence dans l'argument, le test de borne échoue ;
- délai : KMS qui ne répond jamais + `jest.useFakeTimers()` → `DeviceKeysUnavailableError` à `timeoutMs`, minuteur
  annulé (`jest.getTimerCount() === 0`) ; mutation : retire `Promise.race`, le test échoue ;
- `failNext('sign')` (via `KmsUnavailableError`) → 503 ; clé désactivée (`KmsKeyError`) → erreur interne, **pas** 503,
  alarme levée ; message d'erreur sans la référence ;
- hors `READY` : `calls.sign === 0` ;
- usage inconnu, message trop long.
**Pièges (le relecteur casse)** : une référence passée par `config` mutable après construction (fige-la avec
`Object.freeze`) ; `isFake` mal posé en `real` (la garde de production le lit) ; un jeton `DEVICE_SIGNING_KEYS` dont la
valeur exposerait `kms` (fuite : le test de forme vérifie qu'il n'a que `sign`, `activePublicKey`, `status`, `isFake`).

### T009 — `key-check.ts` : vérification de démarrage et de fond, états, alarmes

**But** : la machine d'états de `data-model.md` (D4, R-05).

1. **Démarrage** (`startupCheck`) : compare `activePublicKey('ca')` à la SPKI du certificat actif (WP01
   `readAuthorityBundle`, entrée `active`, `cert.publicKey.rawData`) et `activePublicKey('token')` à la SPKI du JWK actif
   (`createPublicKey({ key: jwk, format: 'jwk' }).export({ type: 'spki', format: 'der' })`). Comparaison d'octets en
   temps constant sans importance (clés publiques), mais **compare des octets, pas des chaînes**.
   - concordance des deux → `READY` ;
   - `KmsKeyError` (clé inconnue, désactivée, autre type) **ou** discordance → **le démarrage échoue** (lève, message
     qui nomme le réglage `DEVICE_CA_KEY_REF` ou `DEVICE_TOKEN_KEY_REF`, sans la valeur) ;
   - `KmsUnavailableError` ou délai → `UNVERIFIED`, le démarrage continue.
2. **Fond** : toutes les 10 min ; après un échec ou en `UNVERIFIED`, nouvel essai 30 s plus tard puis à intervalles
   croissants (30 s, 60 s, 120 s, 240 s, plafond 300 s) ; retour à 10 min après un succès. Une discordance en fond
   → `MISMATCH` (et seulement elle) ; une concordance retrouvée → `READY`. Horloge **injectée** (`now()`), aucun
   `setInterval` propre au module : le travail est un `ProcessWorker` (voir 3).
3. **Alarme** : implémente `ProcessWorker` (`worker.ts`) : `name = 'device-keys-check'`, `runOnce()` rend 1 quand une
   vérification a eu lieu, 0 sinon (la boucle `drain` s'arrête sur 0), `alarm()` rend `12` en `UNVERIFIED`
   (`DEVICE_KEYS_UNVERIFIED`) et `13` en `MISMATCH` (`DEVICE_KEYS_MISMATCH`), 0 en `READY`. **Vérifie par
   `grep -rn "ALARM_" src` qu'aucun travailleur du processus public n'utilise 12 ou 13** (2 à 11 sont pris ailleurs)
   et exporte les deux constantes. Le nom textuel de l'alarme va au journal par une ligne JSON propre
   (`{ level: 'ALERT', event: 'DEVICE_KEYS_UNVERIFIED' }`), sans référence de clé ; la répétition est déjà bornée par
   `AlarmLog` (`ALARM_LOG_REPEAT_MS`, une ligne par minute) : n'en écris pas une seconde borne.
4. **Enregistrement du travailleur** : le processus public n'a **pas** de `WorkerRegistry` global
   (`ProcessBaseModule` n'y est pas importé ; celui d'`AppModule` n'est pas exporté). Enregistre le travailleur dans
   `onApplicationBootstrap` de `DeviceKeysModule` par `ModuleRef.get(WorkerRegistry, { strict: false })`, et ne fais
   rien s'il est absent (tests unitaires). Point ouvert (voir la fin).
5. Mode `fake` : aucun travailleur, état `READY` d'office, aucun appel réseau.

**Cas de test** (`key-check.spec.ts`, horloge injectée, `FakeKms`) :
- concordance → `READY` ; discordance au démarrage → échec de démarrage nommant le réglage ; clé désactivée → échec ;
- `failNext('publicKey')` au démarrage → `UNVERIFIED`, démarrage réussi, `sign` refusé sans appel (`calls.sign === 0`),
  alarme 12 ; réparation puis temps avancé de 30 s → `READY`, alarme 0 ;
- calendrier : 10 min après un succès ; 30, 60, 120, 240, 300, 300 s après des échecs ; retour à 10 min ;
- `READY` puis clé remplacée dans `FakeKms` (discordance en fond) → `MISMATCH`, alarme 13, `sign` refusé ;
  mutation : confonds `MISMATCH` et `UNVERIFIED`, le test d'alarme échoue ;
- une seule des deux clés discordante suffit (mutation : ne compare que la CA) ;
- aucune référence ni clé publique dans les lignes de journal.
**Pièges** : un `runOnce` qui renvoie toujours 1 (boucle infinie de `drain`) ; état qui repasse à `READY` quand une des
deux clés seulement est revenue ; vérification concurrente (deux `runOnce` en parallèle : un seul appel KMS).

### T010 — `DeviceKeysModule` et tests de liaison

`device-keys.module.ts` : module Nest **non global** qui fournit `DEVICE_SIGNING_KEYS`, construit par une fabrique
asynchrone (`APP_CONFIG` en entrée) :
1. mode `real` : exige `deviceCaKeyRef`, `deviceTokenKeyRef` (refus qui nomme le réglage : c'est ici que se fait
   l'exigence reportée par WP01), lit `readAuthorityBundle` et `readTokenJwks` (WP01), construit le signataire par
   `createDeviceSigningKms` + T008 ; **le contrôle de démarrage de T009 tourne dans `onModuleInit`, pas dans la
   fabrique** : ainsi les gardes `UntriedInProductionError` de WP03 et WP04 (levées par les fabriques) tombent avant tout
   appel à KMS ;
2. mode `fake` : un `FakeKms` lié à deux références `fake-kms:ecc:device-ca` et `fake-kms:ecc:device-token` (arbitrage
   de ma part : à confirmer dans la note de lane), `isFake: true`, `READY` ;
3. **n'exporte que `DEVICE_SIGNING_KEYS`** : ni `SIGN_PORT`, ni `KMS_PROVIDER`, ni `AwsKms`, ni le travailleur.
   Il n'importe **pas** `KmsModule`.
Les modules `DeviceCaModule` (WP03) et `DeviceTokenSigningModule` (WP04) l'importent : une seule instance de l'état.

**Cas de test** (dans `device-signing-keys.spec.ts`, ou `key-check.spec.ts` si plus lisible) : module de test qui
importe `DeviceKeysModule` seul → `moduleRef.get(SIGN_PORT, { strict: false })` et `KMS_PROVIDER` lèvent (non résolubles) ;
références manquantes en `real` → refus nommant le réglage ; `isFake` vrai en `fake`. Mutation : exporte `KMS_PROVIDER`
depuis le module, le test d'absence échoue. **Ne modifie pas** `architecture.spec.ts` (WP06).

## Definition of Done

- Les trois fichiers de test verts ; `kms-module.spec.ts` et `production-guard.spec.ts` toujours verts ;
- chaque contrôle ajouté a sa mutation, consignée dans la note de lane ;
- aucun appel réseau (`FakeKms` ; le faux serveur local seulement pour un test de l'adaptateur réel) ;
- aucune référence de clé ni octet de signature dans une erreur, un journal ou une alarme (test) ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ; lignes de 100 caractères.

## Risks

- **`KmsModule` global** : ne jamais l'enregistrer dans le public (R-01). Le droit de signer vit dans `device-keys/`
  seulement.
- **DER non canonique** : une signature que `crypto` accepte mais que `jose` refuserait, ou l'inverse.
- **État partagé** : l'autorité (WP03) et les jetons (WP04) lisent le même `status()` ; ne duplique pas la machine.
- **Appel à KMS avant la garde de production** : un contrôle de démarrage fait dans la fabrique interrogerait KMS
  avant que `device-ca` ou `device-token-signer` soit refusé (non levé). D'où `onModuleInit`.
- **Timeout** : un `Promise.race` sans annulation fuit des minuteurs et des rejets non gérés.

## Reviewer Guidance

Tente de casser :
- signer avec une référence non configurée, par un argument, un cast, ou une mutation de la configuration après coup ;
- atteindre `SIGN_PORT` ou `KMS_PROVIDER` depuis un module qui importe `DeviceKeysModule` ;
- un DER non canonique, trop long, négatif, ou avec des octets en trop accepté ;
- `sign` appelé en `UNVERIFIED` ou `MISMATCH` (compteur `FakeKms.calls`) ;
- un `KmsKeyError` rendu en 503 (il doit être 500) ou un délai qui laisse un minuteur ;
- la référence de clé dans un message d'erreur ou de journal ;
- un démarrage réussi avec une clé discordante, désactivée ou d'un autre type.
Relance : `kms-module.spec.ts`, `production-guard.spec.ts`, `architecture.spec.ts`, `config.spec.ts`.
**Fichiers à signaler pour relecture par une personne** : `device-signing-keys.ts`, `kms.module.ts`, `ecdsa-der.ts`,
`key-check.ts` (droits de signature et cryptographie : l'agent qui les écrit ne vaut pas relecture indépendante).

## Points ouverts pour l'orchestrateur

1. **Aucun `WorkerRegistry` accessible au module de clés dans le processus public** (non cité par `interfaces.md` §4,
   qui dit « par le mécanisme des travailleurs ») : proposition en T009.4, `ModuleRef.get(..., { strict: false })`.
   Alternative : que `bootstrap.ts` (WP03) lise `DEVICE_SIGNING_KEYS` et enregistre le travailleur. À trancher.
2. **Nom de la fabrique testable** `createDeviceSigningKeys(...)` absent de `interfaces.md` : WP03 et WP04 en dépendent
   pour leurs tests ; à ajouter à `interfaces.md` §4 avant qu'ils ne démarrent.
3. **Codes d'alarme 12 et 13** : choix de ma part, à vérifier contre les codes du processus public.
4. **`fake` avec références `fake-kms:ecc:device-*`** : arbitrage (T010.2), car `DEVICE_*_KEY_REF` est `null` en `fake`.

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- **Le test d'architecture est à toi** (`test/unit/architecture.spec.ts`, T010, `interfaces.md` §8) :
  - réécris le test (b) et l'assertion vers la l. ~172 en importeurs directs ;
  - l'ensemble des importeurs de `kms/kms.module.ts` atteints par le public est un sous-ensemble de `['device-keys/device-keys.module.ts']` : vide tant que WP03 et WP04 ne sont pas fusionnés ;
  - aucun processus autre que public et key-admin n'atteint `device-keys/` ;
  - ajoute les mutations en dur (importeur interdit depuis `device-ca/x.ts`, `device-tokens/x.ts`, `processes/tag-keys.module.ts`) ;
  - ne retire aucune autre assertion.
- Fabrique testable : `createDeviceSigningKeys(config, kms?)`. En mode `fake`, les références sont `fake-kms:ecc:device-ca` et `fake-kms:ecc:device-token`.
- Le registre d'alarmes s'obtient par `ModuleRef.get(…, { strict: false })` ; s'il est absent, l'alarme passe par le journal seul. Choisis des valeurs de codes sans collision avec celles du processus public, après vérification, et nomme-les dans la note de lane.
- Le contrôle de démarrage se fait dans `onModuleInit`, après la garde de production.
