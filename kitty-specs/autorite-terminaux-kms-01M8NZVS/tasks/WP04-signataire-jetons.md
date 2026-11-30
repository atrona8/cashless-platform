---
work_package_id: WP04
title: Signataire réel des jetons d'appareil et recouvrement des clés
dependencies:
- WP02
requirement_refs:
- FR-003
- FR-004
- FR-007
- FR-009
- FR-011
- NFR-002
- SC-002
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: cd35e4cfd5346e2eaf9b121d7ab7efbfeab9e62c
created_at: '2026-11-30T13:17:48.277309+00:00'
subtasks: [T016, T017, T018, T019, T020]
phase: Phase 2 - Adaptateurs
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/device-tokens/
create_intent:
- apps/api/src/device-tokens/kms-token-signer.ts
- apps/api/src/device-tokens/device-token-signing.module.ts
- apps/api/test/unit/device-tokens/kms-token-signer.spec.ts
- apps/api/test/unit/device-tokens/verification-keys.spec.ts
- apps/api/test/integration/devices/token-refresh-kms.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/device-tokens/**
- apps/api/src/devices/tokens/**
- apps/api/src/processes/public.module.ts
- apps/api/test/unit/device-token.spec.ts
- apps/api/test/unit/device-tokens/**
- apps/api/test/integration/devices/token-refresh-kms.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Signataire réel des jetons et recouvrement

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation, relecture : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`) :

- `<M>/interfaces.md` §3, §4, §6 (font foi) ; `<M>/contracts/ports.md` §`TokenSignerPort` ; `<M>/research.md` R-02, R-04 ;
  `<M>/data-model.md` invariants 3 à 5 ; `<M>/spec.md` FR-003, FR-004, FR-007, NFR-002 ;
- `apps/api/src/device-tokens/` en entier (5 fichiers, 290 lignes) : `device-token.service.ts` (constructeur l. 79-90,
  `issue` l. 92-118, `verify` l. 121-167, contrôle du `kid` l. ~124), `device-tokens.module.ts`,
  `fake-token-signer.ts`, `token-signer.port.ts` ;
- `apps/api/src/devices/tokens/refresh.service.ts` : l. 1-30 (étapes 1 à 6), l. 143-160 (nonce, étape 5), l. 186-250
  (`rotate` : transaction, `tokens.issue` l. ~211) ;
- `apps/api/src/processes/public.module.ts` (9 lignes), `tag-keys.module.ts` (31 lignes, ne pas modifier),
  `device-identity/device-identity.module.ts` l. 195-211 (les deux modules qui importent `DeviceTokensModule`) ;
- `test/unit/device-token.spec.ts` l. 40-75 et l. 225-251 (`new DeviceTokenService(signer, CONFIG)`, fabrique du
  signataire, refus en production) ; `test/integration/devices/refresh.spec.ts` (modèle d'intégration) ;
- de WP01 : `public-keys.ts` (`readTokenJwks`), `test/support/device-keys-fixtures.ts` ; de WP02 : `device-signing-keys.ts`
  (fabrique testable), `ecdsa-der.ts` (`derToJose`).

## Objective

Signer les jetons d'appareil en ES256 par la clé KMS active, et accepter les jetons de **toutes** les clés déclarées
(active et retirées) par une vérification **locale** : aucun appel à KMS par requête (FR-004). Séparer strictement la
vérification (partout, `tag-keys` compris, sans droit KMS) de la signature (processus public seul). Le renouvellement
répond `503` sans consommer le jeton de renouvellement.

Dépendances : WP02. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; si ta lane dépend d'autres lanes, `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>`
d'abord (WP02 doit être dans ta lane).

## Subtasks

### T016 — Port des jetons : clés acceptées par `kid` ; faux adapté

**But** : `contracts/ports.md` §`TokenSignerPort`, sans casser le faux.

1. `token-signer.port.ts` : ajoute `TokenVerificationKeys { publicJwks(): ReadonlyMap<string, JWK> }` et
   `TOKEN_VERIFICATION_KEYS = Symbol('TOKEN_VERIFICATION_KEYS')` (défini **ici**, pas dans `security/port-tokens.ts`, qui
   n'est à aucun lot) ; `TokenSignerPort extends TokenVerificationKeys` avec `service?: 'device-token-signer'`.
   `publicJwk()` reste (clé active, compatibilité).
2. `fake-token-signer.ts` : `publicJwks()` rend une `Map` d'**un seul** `kid` (comportement actuel).
3. `DeviceTokenService` (l. 79-90) : le constructeur devient `(@Optional() @Inject(TOKEN_SIGNER) signer:
   TokenSignerPort | null, @Inject(APP_CONFIG) config, @Inject(TOKEN_VERIFICATION_KEYS) keys: TokenVerificationKeys =
   signer!)`. **Garde l'ordre des deux premiers paramètres** : `device-token.spec.ts` appelle `new DeviceTokenService(
   signer, CONFIG)` (et `new DeviceTokenService(other, CONFIG)`) ; avec le troisième paramètre par défaut, ces appels et
   toutes leurs attentes restent valables. `issue()` sans signataire lève une `Error` interne explicite (« aucun
   signataire dans ce processus »), jamais un 503 : c'est un défaut de câblage.
   Cas de test : `issue()` sans signataire → erreur ; `verify()` sans signataire, avec clés → fonctionne.
**Pièges** : `@Optional()` sur un jeton qui n'existe pas dans `tag-keys` doit donner `null`, pas `undefined` ni un échec
de démarrage ; un `signer` null et un `keys` absent à la fois (refuse à la construction).

### T017 — `KmsTokenSigner` (`kms-token-signer.ts`)

**But** : adaptateur réel, JWS compact assemblé à la main (R-02), vérifié avant remise.

- `class KmsTokenSigner implements TokenSignerPort` : `isFake = false`, `service = 'device-token-signer' as const`,
  constructeur `(keys: DeviceSigningKeys, publicKeys: DeviceTokenPublicKey[])` (WP01/WP02). `kid` = `kid` de l'entrée active.
  **Aucune référence de clé ici** : seulement `keys.sign('token', …)` (C-006).
- `sign(claims)` :
  1. en-tête **dans cet ordre** `{ alg: 'ES256', kid, typ: 'device+jwt' }` (constantes de `token-signer.port.ts`),
     `base64url(JSON(en-tête)) + '.' + base64url(JSON(claims))` ; les claims sont l'objet d'`issue()` tel quel ;
  2. message = octets ASCII de cette chaîne ; au-delà de 4 096 octets, refus **avant** l'appel (erreur interne) ;
  3. `derToJose(await keys.sign('token', message))` (64 octets) → `base64url` ;
  4. **vérifie avec `jose`** (`compactVerify(token, await importJWK(activeJwk, 'ES256'), { algorithms: ['ES256'] })`)
     **avant de rendre** : échec → `Error` interne, rien n'est remis, le message ne contient ni jeton ni signature ;
  5. `DeviceKeysUnavailableError` (WP02) traverse sans être transformé.
- `publicJwks()` : `Map` de tous les `kid` du JWKS (WP01) ; `publicJwk()` : copie de la clé active (`kty, crv, x, y, kid,
  alg`, jamais de champ privé).
- Le contenu des claims n'est jamais journalisé.

**Cas de test** (`kms-token-signer.spec.ts`, `FakeKms` lié par la fabrique de WP02, JWKS des fixtures) :
- le jeton est un JWS compact à trois segments, en-tête exact, `jwtVerify` de `jose` réussit avec **le seul JWKS** ;
- les claims émis par `DeviceTokenService.issue` avec le réel égalent ceux du faux pour la même entrée (hors `jti`,
  `iat`, `exp`, `cnf` identique) : même contrat ;
- `r` ou `s` de 31 octets (tire des signatures jusqu'à en obtenir, ou force par `joseToDer`) : jeton valide quand même ;
- **vérification avant remise** : KMS lié à une autre clé que celle du JWKS, puis signature corrompue d'un octet, puis
  DER non canonique → `sign` lève et ne rend aucun jeton ; mutation : retire l'étape 4, ces trois cas échouent ;
- message de plus de 4 096 octets refusé sans appel (`calls.sign === 0`) ;
- `failNext('sign')` → `DeviceKeysUnavailableError` ; clé désactivée → erreur interne (pas 503) ;
- aucune clé privée ni jeton complet dans les messages d'erreur (`JSON.stringify` des erreurs inspecté) ;
- **clé retirée qui signe** : JWKS à deux clés, la retirée liée à KMS comme active par erreur de configuration →
  WP01 refuse (deux actives ou active ≠ `activeKid`) ; ajoute le cas côté signataire : le `kid` de l'en-tête est
  toujours celui de l'entrée active.
**Pièges** : en-tête `typ` perdu (le service le vérifie) ; `base64url` avec bourrage `=` ; `JSON.stringify` d'un claim
`undefined` (supprimé en silence) ; signer `header.payload` en UTF-8 d'un autre objet que celui vérifié.

### T018 — Vérification multi-`kid`, modules de vérification et de signature

1. **`verify`** (`device-token.service.ts` l. ~124) : remplace `decodeProtectedHeader(token).kid !== this.signer.kid` par :
   `kid` doit être une **chaîne non vide** **et** présent dans `keys.publicJwks()` (une `Map`, jamais un objet : un `kid`
   `__proto__` ou `constructor` ne doit rien trouver). **Ce refus a lieu avant toute cryptographie** (`importJWK`,
   `jwtVerify`), sur l'ensemble des `kid`. Puis vérifie avec la clé de **ce** `kid` ; tout le reste (`alg` ES256 seul,
   `typ`, `iss`, `aud`, `exp`, claims requis) est inchangé. **Cache** les clés importées par `kid` (`Map<string,
   CryptoKey>` remplie à la demande) : NFR-002 (moins de 1 ms de plus en médiane, 1 000 vérifications).
2. **`DeviceTokensModule`** (importé partout, `tag-keys` compris, via `DeviceIdentityModule`/`PublicDeviceIdentityModule`
   l. 198 et 207) : fournit `TOKEN_VERIFICATION_KEYS` et `DeviceTokenService`, exporte les deux, et **n'exporte plus
   `TOKEN_SIGNER`**. `TOKEN_VERIFICATION_KEYS` :
   - **réel seulement si `config.externalModes?.deviceKeys === 'real'` explicite** : `readTokenJwks(deviceTokenPublicKeysFile,
     deviceTokenActiveKid)` (WP01) ; aucun signataire construit, aucun droit KMS, **aucune garde `device-token-signer`**
     (ce n'est pas un faux : `interfaces.md` §6) ;
   - sinon (faux ou configuration à la main) : `createTokenSigner(config)` actuel — **production → `FakeInProductionError`,
     inchangé**, faux partagé du processus (`sharedFake`, l. 14-20) — et ses clés publiques.
   `createTokenSigner({ production: true })` reste synchrone et lève (test l. 235) ; `createTokenSigner({ production:
   false })` rend toujours **le même faux** (test l. 228-233).
3. **`DeviceTokenSigningModule`** (`device-token-signing.module.ts`, **global**, importe `DeviceKeysModule` de WP02) : fournit et
   exporte `TOKEN_SIGNER`. Fabrique `inject: [APP_CONFIG, { token: DEVICE_SIGNING_KEYS, optional: true }]` :
   - réel explicite : production et `'device-token-signer'` absent de `PRODUCTION_ENABLED_SERVICES` →
     `UntriedInProductionError('device-token-signer')` **avant tout appel à KMS** (le contrôle de démarrage de WP02 tourne
     en `onModuleInit`) ; sinon `new KmsTokenSigner(keys, readTokenJwks(...))` ;
   - sinon : le faux partagé via `createTokenSigner` (production → `FakeInProductionError`).
   Troisième paramètre `enabled` pour les tests, comme `createKms`.
4. **`public.module.ts`** : `imports: [AppModule, DeviceTokenSigningModule]`, et **nulle part ailleurs** (ni `tag-keys.module.ts`,
   ni un autre `*.module.ts`) ; mets à jour l'en-tête (le public n'a toujours aucun port de clés des bracelets, mais signe
   les jetons par `device-keys/`, C-006).
5. **Compatibilité des tests existants** : `enrollment.spec.ts` et `refresh.spec.ts` lisent `TOKEN_SIGNER` dans l'application
   publique et le surchargent (`overrideProvider(TOKEN_SIGNER)`, `enrollment.spec.ts` l. 861-868) : il doit rester résoluble
   dans `PublicProcessModule` en `fake`. Relance-les seuls, un à un.

**Cas de test** (`verification-keys.spec.ts`) :
- **refus avant crypto** : `kid` inconnu, absent, non-chaîne, `__proto__` → `DeviceTokenError` **sans qu'aucune clé ne soit
  importée** (espionne `importJWK` ou compte les `get` de la `Map` ; mutation : remplace le contrôle par un `jwtVerify`
  seul, le test d'appel échoue) ;
- recouvrement : JWKS A (retirée) + B (active) ; un jeton signé par A **est accepté**, un jeton de B aussi ; A sortie du fichier
  (rotation terminée) → refusé ; un jeton signé par B mais portant le `kid` de A → refusé ;
- `alg: none`, HS256 avec la clé publique comme secret, autre `typ`, autre `iss`/`aud` : refus inchangés sur les deux modes ;
- **`tag-keys`** : module de test qui n'importe que `DeviceTokensModule` avec une configuration `real` (JWKS des fixtures) →
  `moduleRef.get(TOKEN_SIGNER, { strict: false })` n'est pas résoluble, `verify` fonctionne, `issue` lève ; mutation :
  exporte `TOKEN_SIGNER` depuis `DeviceTokensModule`, le test échoue ;
- production + `real` hors liste : `DeviceTokenSigningModule` → `UntriedInProductionError('device-token-signer')` ; production +
  faux : `FakeInProductionError` ; production + `real` + liste : démarre ;
- un test de **portée d'import** : parcours des fichiers `src/**/*.ts` (modèle : `architecture.spec.ts`, ne le modifie pas) :
  `device-token-signing.module` n'est importé que par `processes/public.module.ts`. Mutation : importe-le dans
  `tag-keys.module.ts`, le test échoue.
- **NFR-002** : 1 000 `verify` avec le signataire réel puis avec le faux ; médiane du réel − médiane du faux < 1 ms
  (garde-fou large pour éviter l'instabilité ; consigne les deux médianes dans la note).
**Pièges (le relecteur casse)** : un `kid` inconnu qui arrive jusqu'à `jwtVerify` ; une clé retirée qui signe ; deux clés
actives acceptées ; `tag-keys` qui reçoit un `KmsTokenSigner` ; `DeviceTokenService.issue` appelé sans signataire et qui
renvoie un jeton vide ; un cache de clés importées jamais invalidé quand le JWKS change (le JWKS est lu au démarrage :
documente-le, une rotation exige un redémarrage, R-04).

### T019 — Renouvellement : `503`, jeton de renouvellement non consommé (FR-009)

Dans `refresh.service.ts`, autour de `this.tx.run` de `rotate` (l. ~186-250) : une `DeviceKeysUnavailableError` levée par
`tokens.issue` (l. ~211) **annule la transaction** (rotation, `exposeWhileEdge` compris : vérifie que `TenantTx.run`
annule sur exception) ; elle est traduite **hors** de la transaction en `ProblemException('SERVICE_UNAVAILABLE',
{ headers: { 'Retry-After': '5' } })`. **Ne traduis pas** une `Error` interne (clé KMS inconnue) en 503. Le nonce, consommé à
l'étape 5 dans sa propre transaction, **reste consommé** (comportement voulu, `interfaces.md` §6) : le client réessaie avec un
nouveau nonce et le **même** jeton de renouvellement. Aucune ligne `refuse(...)` ni audit `DEVICE_TOKEN_REUSE`
n'est écrit pour ce 503. Mets à jour l'en-tête du fichier (l. 18-21) d'une phrase.
**Cas de test** (intégration, T020) : voir ci-dessous. Mutation : retire la traduction, la réponse est 500 ; avale l'erreur,
le jeton de renouvellement serait consommé et le deuxième essai échouerait.

### T020 — Tests unitaires et d'intégration

- **Unitaires** : `kms-token-signer.spec.ts` et `verification-keys.spec.ts` (T017, T018) ; ajoute à `device-token.spec.ts`
  seulement des cas **nouveaux** (contrôle de `kid` multiple, signataire absent) : aucune attente existante ne change.
- **Intégration** (`token-refresh-kms.spec.ts`, modèle `refresh.spec.ts`, base `cashless_wp04`) : monte le **signataire réel**
  (`KmsTokenSigner` sur `FakeKms`, JWKS à deux clés), l'autorité reste le faux. Cas :
  1. enrôlement puis renouvellement : le jeton se vérifie avec le seul JWKS, `kid` = clé active ; la garde des terminaux
     l'accepte sur une route protégée ;
  2. KMS indisponible (`failNext('sign')`) pendant le renouvellement → 503 `Retry-After: 5` ; **la ligne du jeton de
     renouvellement n'est pas consommée** (lecture directe de `device_refresh_token`, `consumed_at` nul, aucune famille
     révoquée) ; l'essai suivant, avec **un nouveau nonce** et le même jeton de renouvellement, réussit ; rejouer l'ancien nonce
     est refusé (REPLAY : le nonce reste consommé) ;
  3. délai dépassé (KMS lent, `deviceKeysKmsTimeoutMs` réduit) → même 503 ;
  4. rotation : un jeton émis avec la clé A reste accepté après que B est devenue active (SC-003), refusé quand A sort du JWKS
     (relance du module de vérification avec le JWKS réduit) ;
  5. un 503 de signature n'écrit ni refus audité ni compteur d'essai.
**Mutations à consigner** : celles de T017 à T019 (vérification avant remise, refus du `kid`, traduction 503, annulation de la
transaction).

## Definition of Done

- `device-token.spec.ts` vert **sans modification d'attente** (y compris les trois cas de `fabrique du signataire`) ;
  `enrollment.spec.ts`, `refresh.spec.ts` et `production-guard.spec.ts` relancés seuls et verts ; les nouveaux fichiers verts ;
- `TOKEN_SIGNER` absent de `tag-keys` en `real`, prouvé par un test ; `device-token-signing.module` importé par
  `public.module.ts` seul, prouvé par un test ;
- chaque contrôle a sa mutation, consignée dans la note de lane ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ; lignes de 100 caractères.

## Risks

- **Jeton invalide remis au terminal** : sans la vérification locale avant remise, une signature mal convertie ne se verrait
  qu'au premier appel du terminal.
- **`tag-keys` qui gagne un droit KMS** par un import transitif : c'est l'écart le plus grave du lot.
- **Régression du faux** : le contrat des tests existants (kid unique, clé publique sans partie privée, faux partagé) doit rester.
- **Performance** : un `importJWK` par requête gonfle la vérification (NFR-002).
- **503 mal placé** : traduit dans la transaction, il masquerait l'annulation ; traduit trop largement, il masquerait un défaut.

## Reviewer Guidance

Tente de casser :
- un `kid` inconnu vérifié cryptographiquement au lieu d'être refusé avant ; un `kid` hérité de `Object.prototype` ;
- une clé retirée qui signe ; deux clés actives acceptées ; une clé retirée encore acceptée après sa sortie du JWKS ;
- un jeton remis sans vérification (signature KMS corrompue d'un octet, DER non canonique, mauvaise clé) ;
- un `TOKEN_SIGNER` résoluble dans `tag-keys` ou dans un autre processus que le public ; un import de
  `device-token-signing.module` hors `public.module.ts` ;
- un jeton de renouvellement consommé sur un 503, ou un 503 qui compte comme essai ; une `KmsKeyError` rendue en 503 ;
- un faux qui démarre en production ; un réel hors liste qui démarre en production ;
- une clé privée, un jeton complet ou une référence de clé dans un journal ou une erreur.
Relance : `architecture.spec.ts`, `production-guard.spec.ts`, `device-token.spec.ts`, `test/integration/devices/`.
**À faire relire par une personne** : `kms-token-signer.ts` (assemblage du JWS, conversion de signature) et le contrôle du `kid`.

## Points ouverts pour l'orchestrateur

1. **`architecture.spec.ts` (b) deviendra rouge** dès que `public.module.ts` importe `DeviceTokenSigningModule` (donc
   `DeviceKeysModule`, donc `kms/kms.module.ts`) : le test actuel exige que le public n'atteigne pas `kms/kms.module.ts`
   (l. 345, 508-524), et il est réécrit par WP06 seulement. Même effet côté WP03 (`DeviceCaModule`). À arbitrer : rendre
   WP06 (T026) antérieur à ces fusions, ou accepter un rouge nommé jusqu'à WP06. Je ne touche pas ce fichier.
2. **`DeviceTokenService`** : j'ajoute un troisième paramètre par défaut pour garder les appels du test existant. À confirmer.
3. **`TOKEN_VERIFICATION_KEYS` défini dans `token-signer.port.ts`** (et non dans `security/port-tokens.ts`, hors carte).
4. **Nom du module de signature** : `device-token-signing.module.ts` (non fixé par `interfaces.md`, qui ne donne que le nom de classe).

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- Mode : utilise `config.externalModes.deviceKeys ?? (config.production ? 'real' : 'fake')`. Le module de signature s'appelle `device-token-signing.module.ts`.
- Le test d'architecture appartient à WP02 et reste vert après ta fusion. Ne le modifie pas.
- `tag-keys` démarre en production avec le seul JWKS : signale-le dans la note de lane, WP08 le consigne.
