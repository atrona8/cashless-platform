---
work_package_id: WP03
title: 'Autorité réelle des terminaux : émission par signataire abstrait et adaptateur KMS'
dependencies:
- WP02
requirement_refs:
- FR-001
- FR-002
- FR-006
- FR-009
- FR-011
- FR-012
- NFR-003
- SC-002
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: cf578e63a5b37e107af240ce47b04a6fdd3a3e55
created_at: '2026-11-30T13:17:03.716603+00:00'
subtasks: [T011, T012, T013, T014, T015]
phase: Phase 2 - Adaptateurs
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/device-ca/
create_intent:
- apps/api/src/device-ca/kms-device-ca.ts
- apps/api/test/unit/device-ca/kms-device-ca.spec.ts
- apps/api/test/unit/device-ca/issue-equivalence.spec.ts
- apps/api/test/integration/devices/enrollment-kms.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/device-ca/**
- apps/api/src/devices/enrollment/enrollment.service.ts
- apps/api/src/processes/bootstrap.ts
- apps/api/test/unit/device-ca.spec.ts
- apps/api/test/unit/enrollment-not-after.spec.ts
- apps/api/test/unit/device-ca/**
- apps/api/test/integration/devices/enrollment-kms.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Autorité réelle des terminaux

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation, relecture : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`) :

- `<M>/interfaces.md` §3, §4, §5 (font foi) ; `<M>/contracts/ports.md` §`DeviceCaPort` ; `<M>/research.md` R-03, R-04,
  R-06 ; `<M>/spec.md` FR-002 et FR-012 ;
- `apps/api/src/device-ca/device-ca.port.ts` (en entier, 126 lignes : `issueDeviceCertificate` l. 80-126, `randomSerial`
  l. 60-65, `assertP256` l. 68-77), `fake-device-ca.ts` (en entier), `device-ca.module.ts` (en entier) ;
- `apps/api/src/devices/enrollment/enrollment.service.ts` : l. 108-138 (constructeur, `enroll`), l. 140-185 (`steps`,
  appel de `ca.issue` l. ~173-183), l. 205-217 (`tokens.issue` dans la transaction), l. 336-372 (`recordRefusal`,
  `certificateNotAfter`) ;
- `apps/api/src/processes/bootstrap.ts` l. 52-74 (`assertProcessIsSafe`) et l. 115-140 (`tlsServerOptions`) ;
- tests existants à garder verts **sans changer leurs attentes** : `test/unit/device-ca.spec.ts` (278 l.),
  `test/unit/enrollment-not-after.spec.ts`, `test/unit/production-guard.spec.ts` l. 360-390 (`tlsServerOptions`) ;
- de WP02 : `src/device-keys/{device-signing-keys,ecdsa-der}.ts` ; de WP01 : `public-keys.ts` et
  `test/support/device-keys-fixtures.ts`.

## Objective

Remplacer, derrière `DeviceCaPort`, le faux de l'autorité par un adaptateur qui signe les certificats clients des
terminaux avec la clé P-256 active de KMS, **sans changer une seule règle d'émission** (FR-002). L'enrôlement répond
`503` quand les clés sont indisponibles, sans consommer le code. En production, le réel reste refusé tant que
`device-ca` n'est pas levé (FR-011).

Dépendances : WP02. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; si ta lane dépend d'autres lanes, `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>`
d'abord (WP02 doit être dans ta lane avant de commencer).

## Subtasks

### T011 — Émission par signataire abstrait (`device-ca.port.ts`)

**But** : `issueDeviceCertificate(authority: { cert; sign(tbs) → DER }, csr, subject, notAfter, now?, random?)`
(`contracts/ports.md`). Le fournisseur `webcrypto` global (`x509.cryptoProvider.set`, l. 11) **reste tel quel** : tu ne le
remplaces pas (R-03, il est partagé par l'attestation Android).

1. **Garde tout ce qui précède la signature, à l'identique** : contrôle des identifiants de sujet, `assertP256`,
   `csr.verify()` (avant tout appel à KMS : FR-002), `notBefore = now − 5 min`, refus d'une échéance passée,
   `randomSerial` (17 octets, préfixe `01`).
2. **Construction du `TBSCertificate` par `@peculiar/asn1-x509`** (déjà en dépendance, `AsnConvert.serialize`) :
   version v3, série (même règle que `@peculiar/x509` : hexadécimal, zéros de tête retirés, `0x00` devant un octet
   ≥ 0x80 ; avec le préfixe `01` la série fait toujours 17 octets), `signature` = ecdsa-with-SHA256 `1.2.840.10045.4.3.2`
   **sans paramètres** (pas de `NULL`), émetteur = `authority.cert.subjectName` tel quel (octets identiques), validité
   (même choix `UTCTime`/`GeneralizedTime` que la voie actuelle : le test d'équivalence le tranche), sujet
   `CN=<deviceId>, O=<operatorId>` (deux RDN, dans cet ordre), clé publique = `csr.publicKey.rawData`.
3. **Extensions : exactement celles d'aujourd'hui, dans le même ordre** (l. 112-118) : `BasicConstraints(false, critique)`,
   `KeyUsage digitalSignature (critique)`, `ExtendedKeyUsage clientAuth (non critique)`, `AuthorityKeyIdentifier.create(
   authority.cert, false)`, `SubjectKeyIdentifier.create(csr.publicKey, false)`. **Réutilise les objets
   `x509.*Extension` actuels** et ne recopie que leur `type`, `critical` et `value` dans des `Extension` d'`asn1-x509` :
   aucune extension réécrite à la main, donc aucune dérive d'octets. Les extensions demandées par le CSR restent
   ignorées.
4. Signe `tbs` par `authority.sign(tbs)` (DER, X9.62), assemble `Certificate { tbsCertificate, signatureAlgorithm,
   signatureValue }` (BIT STRING), puis **relis** par `new x509.X509Certificate(der)` et vérifie la signature contre
   `authority.cert` (`verify({ publicKey: authority.cert, signatureOnly: true })`) **avant de rendre**. Échec : erreur
   interne (`Error`, pas `DeviceCsrError`), message sans la signature.
5. **Rendu** inchangé : `{ pem, sha256 (SHA-256 du DER), notAfter }` ; `notAfter` relu du certificat.
6. **Faux** (`fake-device-ca.ts`) : il passe par la **même** fonction, avec `sign = async (tbs) => joseToDer(
   Buffer.from(await subtle.sign(ECDSA_SHA256, signingKey, tbs)))` (WebCrypto rend du `r||s` ; `joseToDer` vient de
   WP02). `FakeDeviceCa.caCertificatesPem()` inchangé ; ajoute `activeCaCertificatePem()` (= son seul certificat).

**Test d'équivalence** (`test/unit/device-ca/issue-equivalence.spec.ts`) : l'ancienne voie n'existe plus dans `src/`, donc
**copie dans le test** l'ancien corps (`X509CertificateGenerator.create` avec `signingKey`, extensions d'origine) comme
référence figée, avec la même série, le même `now` et le même CSR. Compare **champ par champ** (hors signature) :
version, série, algorithme de signature (OID et paramètres), émetteur, sujet (octets), validité (octets), clé publique,
liste des extensions (OID, `critical`, `value` en octets, **ordre**). Mutations à consigner : retire une extension, change
son ordre, passe `BasicConstraints` en non critique, remplace `notBefore` par `now`, laisse passer un `NULL` dans
l'algorithme, ou recopie une extension du CSR → chaque cas fait échouer le test d'équivalence.
**Garde** : `device-ca.spec.ts` (278 lignes) doit rester vert **sans que tu modifies une attente** ; si un cas casse,
c'est que tu as changé une règle : corrige le code, pas le test. Seules les retouches de compilation (signature
d'`issueDeviceCertificate`, appelants) sont permises dans ce fichier.
**Pièges** : série à 17 octets (tirage 1 sur 256 d'un premier octet nul ou ≥ 0x80) ; `Name` reconstruit dans un autre
ordre ; un certificat dont la signature DER est valide mais non vérifiée ; sujet pris du CSR ; `now` déplacé entre la
validité et la série.

### T012 — `KmsDeviceCa` et la fabrique (`kms-device-ca.ts`, `device-ca.module.ts`)

- `KmsDeviceCa implements DeviceCaPort` : `isFake = false`, `service = 'device-ca' as const` (marques lues par
  `assertNoFakeInProduction`). Constructeur : `DeviceSigningKeys` (WP02) et `DeviceAuthority[]` (WP01, bundle rendu par
  `readAuthorityBundle`). `issue()` appelle `issueDeviceCertificate({ cert: active.cert, sign: (tbs) =>
  keys.sign('ca', tbs) }, …)`. `caCertificatesPem()` = tous les `pem` du faisceau ; `activeCaCertificatePem()` = celui
  de l'entrée active. **Aucune référence de clé n'apparaît ici** : tout passe par `keys.sign('ca', …)` (C-006).
- `port` : ajoute `readonly service?: 'device-ca'` et `activeCaCertificatePem(): string` à `DeviceCaPort`.
- `createDeviceCa(config, keys?, enabled = PRODUCTION_ENABLED_SERVICES)` :
  - **réel** seulement si `config.externalModes?.deviceKeys === 'real'` explicite (absent = chemin actuel : le test
    `device-ca.spec.ts` l. 249-262 appelle la fabrique avec `production: true` sans `externalModes` et exige
    `FakeInProductionError` ; il ne doit pas changer) ;
  - **production + réel + `'device-ca'` absent de `enabled` → `UntriedInProductionError('device-ca')`**, levée **avant** toute
    lecture de fichier et tout appel à KMS ;
  - production + faux → `FakeInProductionError` (inchangé) ;
  - hors production : `real` → `KmsDeviceCa` (la liste n'est consultée qu'en production) ; sinon le faux actuel.
  - Le troisième paramètre (liste `enabled`) ne sert qu'aux tests, comme `createKms` (`kms.module.ts` l. 36-40).
- `DeviceCaModule` : importe `DeviceKeysModule` (WP02) ; la fabrique injecte `DEVICE_SIGNING_KEYS` en
  `{ token, optional: true }` pour garder `Test.createTestingModule({ imports: [ProductionConfig, DeviceCaModule] })`
  du test `device-ca.spec.ts` l. 261-277 vert : il fournit une configuration de production sans `externalModes`, donc
  le faux, donc `FakeInProductionError`. Vérifie-le.
- **Ordre des gardes** : la garde `UntriedInProductionError` doit se déclencher à la construction du module, **avant**
  que `DeviceKeysModule` appelle KMS. Cela exige que le contrôle de démarrage de WP02 tourne dans `onModuleInit` (pas dans
  la fabrique). Si WP02 l'a mis dans la fabrique, signale-le dans la note de lane et ne contourne pas.

**Cas de test** (`kms-device-ca.spec.ts`, `FakeKms` lié par la fabrique de WP02, fixtures de WP01) : certificat émis par
`KmsDeviceCa` se vérifie contre l'autorité active seule (`verify` de `@peculiar/x509`) ; production + réel non levé
→ `UntriedInProductionError('device-ca')` ; production + réel levé (`enabled = ['device-ca']`) accepté ; production +
faux → `FakeInProductionError` ; **`FakeKms.calls.sign === 0` quand le CSR est refusé** (CSR falsifié, non P-256, sujet
invalide) ; certificat signé par une clé qui n'est pas la clé de l'autorité active (KMS réglé sur une autre clé) → refus à
la vérification locale, rien de remis. Mutations : retire la vérification locale, appelle `sign` avant `csr.verify()`,
oublie la garde `device-ca` : chacune fait échouer un cas.

### T013 — Faisceau en TLS, autorité active pour l'échéance (FR-006, FR-012)

1. **`certificateNotAfter`** (`enrollment.service.ts` l. ~362-372) garde sa signature (le test
   `enrollment-not-after.spec.ts` passe un tableau) ; **l'appelant** (l. ~178) passe désormais
   `[this.ca.activeCaCertificatePem()]` au lieu de `caCertificatesPem()`. Un faisceau qui contient une autorité retirée
   plus proche de son terme ne doit **pas** raccourcir l'échéance, et une retirée plus lointaine ne doit pas la prolonger.
2. **`tlsServerOptions`** (`bootstrap.ts` l. 126-140) lit déjà tout le fichier (`ca: readFileSync(...)`), donc un faisceau
   de plusieurs PEM est déjà transmis. Ce qui change : en `real` (`externalModes?.deviceKeys === 'real'`), valide et
   normalise par `readAuthorityBundle(file, deviceCaActiveCertSha256)` et passe `ca` = les `pem` de **toutes** les
   entrées (active et retirées) ; hors `real`, comportement actuel à l'octet près. Le `Pick` du paramètre gagne
   `externalModes` et `deviceCaActiveCertSha256` **en optionnels** : `production-guard.spec.ts` l. 370-390,
   `edge-mtls-guard.spec.ts` l. 203 et `test/support/app.ts` l. 296 l'appellent avec trois champs seulement.
3. **Cas de test** : `enrollment-not-after.spec.ts` reçoit un cas « faisceau » (active lointaine + retirée proche :
   échéance = `DEVICE_CERT_VALIDITY_DAYS` ; active proche + retirée lointaine : échéance = fin de l'active) en
   appelant le service par un faux `DeviceCaPort` ; `bootstrap` : un cas sur `tlsServerOptions` en `real` (le `ca`
   contient les deux autorités, mutation : ne passe que l'active, le test échoue) et un cas `fake` inchangé.
**Pièges** : un `caCertificatesPem()` utilisé par erreur pour l'échéance ; un faisceau `real` non validé qui passe au
TLS ; une autorité retirée **absente** du `ca` (les terminaux déjà enrôlés seraient coupés : SC-003).

### T014 — Enrôlement : `503` sur indisponibilité, code non consommé (FR-009)

Dans `enroll()` (l. 121-138), **avant** `recordRefusal` : `if (error instanceof DeviceKeysUnavailableError) error = new
ProblemException('SERVICE_UNAVAILABLE', { headers: { 'Retry-After': '5' } })` (même forme que `offline-batches.service.ts`
l. 147). Une seule traduction couvre les **deux** appels qui signent pendant l'enrôlement : `ca.issue` (avant la
transaction) **et** `tokens.issue` (dans la transaction, l. ~209, WP04 le rend capable de lever la même erreur).
`recordRefusal` ignore déjà les statuts ≥ 500 (l. 351) : un 503 n'est donc **pas** un essai compté contre le code ni
l'adresse ; ne le change pas. Une `KmsKeyError` traduite par WP02 en erreur interne reste un 500.
**Cas de test** (intégration, T015) : indisponibilité à `ca.issue` puis, séparément, au `tokens.issue` → 503 avec
`Retry-After: 5`, **le même code** réussit ensuite (aucune ligne consommée, aucun appareil créé, compteur d'essais
inchangé) ; mutation : retire la traduction, la réponse devient 500 et le test échoue.

### T015 — Intégration de l'enrôlement en mode réel (`enrollment-kms.spec.ts`)

Modèle : `enrollment.spec.ts` (surtout l. 845-880 : `Test.createTestingModule({ imports: [PublicProcessModule] })` avec
`overrideProvider(...)`) et `startHttpsApp` de `test/support/app.ts`. Monte l'autorité **réelle** (`KmsDeviceCa` sur
`FakeKms` ou sur le faux serveur local `test/support/fake-servers/kms.ts`, qui signe pour de bon) avec un faisceau de deux
autorités (fixtures WP01) ; le signataire de jetons reste le faux (WP04 est parallèle : ne dépends pas de lui). Cas :
1. enrôlement complet : le certificat délivré se vérifie contre l'autorité **active** et le serveur HTTPS de test
   l'accepte en mTLS ; l'autorité retirée reste dans `ca` (un certificat émis sous elle est accepté par le serveur) ;
2. échéance bornée par l'active ; sujet, extensions et série conformes (mêmes assertions que `enrollment.spec.ts`) ;
3. KMS indisponible (`failNext('sign')`) → 503, code réutilisable (T014) ; délai dépassé (KMS lent, `timeoutMs` réduit
   dans la configuration de test) → 503 ;
4. **NFR-003** : avec un KMS qui répond en 50 ms (enveloppe `SignPort` qui attend 50 ms), p95 < 1 s sur 100 enrôlements ;
   si les 100 enrôlements HTTP sont trop lents sur le poste, mesure `ca.issue` sur 100 appels **et** 20 enrôlements
   complets, et dis-le dans la note (pas de test marqué `skip`).
Base de données : `cashless_wp03`, une seule fois, comme la fiche l'exige.

## Definition of Done

- `device-ca.spec.ts`, `enrollment-not-after.spec.ts`, `production-guard.spec.ts` verts **sans modification d'attente** ;
  `kms-device-ca.spec.ts`, `issue-equivalence.spec.ts`, `enrollment-kms.spec.ts` verts ; `enrollment.spec.ts` relancé
  seul ;
- chaque règle de FR-002 a une assertion d'équivalence et une mutation consignée ;
- aucun appel à KMS avant `csr.verify()`, prouvé par `calls.sign` ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ; lignes de 100 caractères.

## Risks

- **Changer une règle d'émission sans le voir** : extension oubliée, ordre, criticité, `notBefore`, série. Le test
  d'équivalence contre l'ancienne voie figée et les tests existants sont les deux filets.
- **Certificat mal signé mais accepté** : sans la vérification locale avant remise, un DER malformé ne se verrait qu'au
  premier mTLS d'un terminal.
- **Échéance d'un terminal au-delà de l'autorité active** (FR-012) ou raccourcie par une autorité retirée.
- **Garde de production trop tardive** : `UntriedInProductionError` doit tomber avant tout appel à KMS.

## Reviewer Guidance

Tente de casser :
- une règle d'émission changée : sujet copié du CSR, extension du CSR recopiée, `notBefore`, série sur 16 octets, `cA`,
  ordre des extensions ;
- un certificat remis sans vérification locale (change l'algorithme de KMS dans un test) ;
- une échéance dépassant l'autorité active, ou raccourcie par une retirée ;
- une autorité retirée absente du `ca` TLS ; une `DEVICE_CA_FAKE_KEY_FILE` honorée en `real` ;
- un code d'enrôlement consommé (ou un essai compté) sur un 503, y compris quand l'échec vient de la signature du jeton ;
- un réel qui démarre en production hors liste ; un faux qui démarre en production ;
- une référence de clé dans `kms-device-ca.ts` ou dans un message.
Relance : `architecture.spec.ts`, `production-guard.spec.ts`, `device-ca.spec.ts`, `device-token.spec.ts`,
`test/integration/devices/`. **À faire relire par une personne** : `device-ca.port.ts` (construction du certificat et
signature) et `kms-device-ca.ts`.

## Points ouverts pour l'orchestrateur

1. **`interfaces.md` §5 liste `createDeviceCa(config, keys?)`** : j'ajoute un troisième paramètre `enabled` (test seul),
   sur le modèle de `createKms`. À confirmer.
2. **Test d'équivalence** : l'ancienne voie disparaît de `src/` ; sa copie vit dans le test (référence figée). À confirmer.
3. **Ordre des gardes** : exige que le contrôle de démarrage de WP02 tourne en `onModuleInit` ; voir T012.
4. **`architecture.spec.ts` (b) devient rouge** dès que `DeviceCaModule` importe `DeviceKeysModule` (donc `kms/kms.module.ts`,
   atteint depuis `main.ts`) : le test est réécrit par WP06 seulement. Voir le point 1 de WP04 ; je ne touche pas ce fichier.
5. **`tokens.issue` dans l'enrôlement** : le 503 du jeton est traduit ici (`enrollment.service.ts` est à WP03) mais
   l'erreur vient de WP04 ; l'intégration complète des deux se prouve en WP06.

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- Ajoute `createSelfSignedAuthority(sign, publicKeySpki, commonName, notAfter)` dans `device-ca.port.ts` (`interfaces.md` §5). Elle est utilisée par WP07 et testée ici : `cA`, `pathLen=0`, `keyCertSign|cRLSign`, SKI, et vérification par sa propre clé.
- Mode : utilise `config.externalModes.deviceKeys ?? (config.production ? 'real' : 'fake')`.
- Le test d'architecture appartient à WP02 et reste vert après ta fusion. Ne le modifie pas ; un rouge est un défaut de ton lot.
