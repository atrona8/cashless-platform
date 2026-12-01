# Interfaces communes — mission 12b-2 (autorité des terminaux et signataire des jetons sur AWS KMS)

Ce fichier fait foi sur tout prompt de lot, `research.md`, `data-model.md` et `contracts/` pour :
- les noms et les signatures ;
- les propriétaires des fichiers ;
- les réglages.

Un manque ou une contradiction se signale dans la note de lane, jamais tranché en silence. Décisions du porteur :
`plan.md` D1 à D5 (30/11/2026). Chemins relatifs à `apps/api/` sauf mention.

## 1. Carte des propriétaires (aucun fichier partagé entre lots)

| Fichier ou dossier | Lot |
|---|---|
| `src/config/config.ts`, `test/unit/config.spec.ts`, `test/unit/config-device-authorities.spec.ts`, `src/device-keys/public-keys.ts`, `test/unit/device-keys/public-keys.spec.ts`, `src/external-services/services.ts`, `test/support/device-keys-fixtures.ts`, `test/support/tls.ts` (réglages `DEVICE_PRODUCTION`) | WP01 |
| `src/device-keys/{ecdsa-der,device-signing-keys,key-check,device-keys.module}.ts`, `src/kms/kms.module.ts`, `test/unit/device-keys/{ecdsa-der,device-signing-keys,key-check}.spec.ts`, `test/unit/architecture.spec.ts` (bornes C-006, §8) | WP02 |
| `src/device-ca/**`, `src/devices/enrollment/enrollment.service.ts`, `src/processes/bootstrap.ts`, `test/unit/device-ca.spec.ts`, `test/unit/enrollment-not-after.spec.ts`, `test/unit/device-ca/**`, `test/integration/devices/enrollment-kms.spec.ts` | WP03 |
| `src/device-tokens/**`, `src/devices/tokens/**`, `src/processes/public.module.ts`, `test/unit/device-token.spec.ts`, `test/unit/device-tokens/**`, `test/integration/devices/token-refresh-kms.spec.ts` | WP04 |
| `<racine>/packages/contracts/openapi.yaml`, `<racine>/packages/contracts/generated/**`, `<racine>/packages/contracts/dart/lib/**`, `<racine>/tools/contract-stability/contract-baseline.json`, `test/unit/contracts/device-keys-503.spec.ts` | WP05 |
| `src/external-services/trial/**`, `<racine>/docs/essais/README.md`, `test/unit/external-services/trial/device-keys-trial.spec.ts`, `test/unit/external-services/trial/trial.spec.ts`, `test/unit/production-guard.spec.ts`, `test/unit/device-keys/public-process-ports.spec.ts`, `test/integration/devices/rotation.spec.ts`, `test/integration/end-to-end/device-latency.spec.ts` | WP06 |
| `src/cli/device-keys.ts`, `package.json` (de `apps/api` : script `device-keys`), `test/unit/cli/device-keys.spec.ts` | WP07 |
| `<racine>/docs/POINTS_OUVERTS.md`, `<racine>/docs/DECISIONS_ADR.md`, `<racine>/docs/SERVICES-EXTERNES.md`, `<racine>/PRD.md`, `<racine>/PROMPTS-A-ENVOYER.md`, `<racine>/docs/passation-12b-2/{preuves,note-equipes}.md`, `test/integration/invariants-cloture/consignation.spec.ts` | WP08 |

Retouche hors carte : elle n'est permise que si un changement de signature d'un lot antérieur casse la compilation d'un
fichier non listé. Elle se limite alors à la compilation, et la note de lane la nomme.

## 2. Configuration (WP01, `src/config/config.ts`)

Clés nouvelles de `AppConfig`, lues de l'environnement et validées au démarrage. Aucune clé privée.

| Clé `AppConfig` | Variable | Défaut | Règle |
|---|---|---|---|
| `externalModes.deviceKeys` | `DEVICE_KEYS` | `fake` hors production ; absent = `real` en production | `fake` posé en production → refus (même règle que `KMS_BACKEND`) |
| `deviceCaCertFile` (existant) | `DEVICE_CA_CERT_FILE` | — | devient un **faisceau** PEM de 1 à 4 certificats |
| `deviceCaActiveCertSha256` | `DEVICE_CA_ACTIVE_CERT_SHA256` | `null` | 64 hex ; exigé en `real` |
| `deviceCaKeyRef` | `DEVICE_CA_KEY_REF` | `null` | exigé en `real` (processus public) |
| `deviceTokenPublicKeysFile` | `DEVICE_TOKEN_PUBLIC_KEYS_FILE` | `null` | exigé en `real` |
| `deviceTokenActiveKid` | `DEVICE_TOKEN_ACTIVE_KID` | `null` | exigé en `real` |
| `deviceTokenKeyRef` | `DEVICE_TOKEN_KEY_REF` | `null` | exigé en `real` (processus public) |
| `deviceKeysKmsTimeoutMs` | `DEVICE_KEYS_KMS_TIMEOUT_MS` | `5000` | 500 à 30 000 |

- `DEVICE_CA_FAKE_KEY_FILE` est inchangé. Il est refusé en production, et maintenant aussi en `real`.
- Les références KMS (`…_KEY_REF`) ne sont exigées que par le processus public. Pour cela, `loadConfig` reçoit déjà le
  nom du processus ; sinon, l'exigence se fait dans la fabrique de WP02, et la note de lane le précise.
- **Services** (`src/external-services/services.ts`) : `EXTERNAL_SERVICES` reçoit `'device-ca'` et
  `'device-token-signer'`. `PRODUCTION_ENABLED_SERVICES` n'est pas touché et reste vide.

## 3. Matériel public (WP01, `src/device-keys/public-keys.ts`)

```ts
export interface DeviceAuthority { cert: x509.X509Certificate; pem: string; sha256: string; active: boolean }
export interface DeviceTokenPublicKey { kid: string; jwk: JWK; active: boolean }
export function readAuthorityBundle(file: string, activeSha256: string | null): DeviceAuthority[];
export function readTokenJwks(file: string, activeKid: string): DeviceTokenPublicKey[];
export class DeviceKeysConfigError extends Error {} // message qui nomme le réglage, jamais une valeur secrète
```

Refus (`DeviceKeysConfigError`) dans chacun de ces cas :
- 0 ou plus de 4 entrées ;
- `PRIVATE KEY` présent dans le faisceau, ou `d` présent dans un JWK ;
- une autorité non auto-signée, pas en P-256, sans `cA=true` ou sans `keyCertSign` ;
- un `kid` différent de l'empreinte RFC 7638 de sa clé ;
- `alg` différent de `ES256`, ou `crv` différent de `P-256` ;
- zéro ou plusieurs entrées actives ;
- l'entrée active absente.

Le mode `fake` garde la lecture actuelle : un seul PEM, actif d'office, et `activeSha256` vaut `null`.

**Gabarits de test** (`test/support/device-keys-fixtures.ts`) : ils génèrent dans un dossier temporaire un faisceau
(N autorités) et un JWKS (N clés). Les clés privées sont gardées en mémoire, ou créées dans `FakeKms`, et jamais
écrites dans le faisceau.

## 4. Signataire lié (WP02, `src/device-keys/`)

```ts
export type DeviceKeyUsage = 'ca' | 'token';
export type DeviceKeysStatus = 'READY' | 'UNVERIFIED' | 'MISMATCH';
export interface DeviceSigningKeys {
  readonly isFake: boolean;
  sign(usage: DeviceKeyUsage, message: Uint8Array): Promise<Buffer>;   // DER (X9.62), clé ACTIVE de l'usage
  activePublicKey(usage: DeviceKeyUsage): Promise<Buffer>;              // SPKI DER
  status(): DeviceKeysStatus;
}
export const DEVICE_SIGNING_KEYS = Symbol('DEVICE_SIGNING_KEYS');
export class DeviceKeysUnavailableError extends Error {}  // → ProblemException('SERVICE_UNAVAILABLE', Retry-After: 5)
export function derToJose(der: Uint8Array): Buffer;       // ecdsa-der.ts : 64 octets r||s, refus strict (research R-02)
export function joseToDer(raw: Uint8Array): Buffer;       // pour les tests et le faux
```

- **`kms.module.ts`** exporte une fabrique nouvelle, `createDeviceSigningKms(config): Pick<SignPort,'sign'|'publicKey'>`.
  - En mode `real`, c'est `AwsKms.forCapabilities(['sign'])`, sans la garde `kms` : la garde des services
    `device-ca` et `device-token-signer` est faite par WP03 et WP04.
  - En mode `fake`, c'est un `FakeKms`.
  - Elle n'enregistre aucun module Nest global. C'est la seule voie par laquelle `device-keys/` atteint KMS, et
    `kms/aws/` reste importé par `kms.module.ts` seul (test (a)).
- **Fabrique testable** : `createDeviceSigningKeys(config, kms?: Pick<SignPort,'sign'|'publicKey'>): DeviceSigningKeys`.
  Elle est utilisée par le module et par les tests de WP03, WP04 et WP06 (avec `FakeKms`). En mode `fake`, les
  références sont `fake-kms:ecc:device-ca` et `fake-kms:ecc:device-token`.
- **Mode** : `config.externalModes.deviceKeys` est **optionnel** dans le type, car des littéraux hors carte
  l'omettent. S'il est absent, le mode vaut `real` en production et `fake` ailleurs, comme `kmsMode`. `loadConfig`
  le pose toujours.
- **Références** : `loadConfig` ne connaît pas le processus. Les `…_KEY_REF` sont donc exigées par la fabrique, à la
  construction dans le processus public, et pas par `loadConfig`.
- **`DeviceKeysModule`** (non global) fournit `DEVICE_SIGNING_KEYS`. Il est importé par `DeviceCaModule` et par
  `DeviceTokenSigningModule` (WP04). Il n'exporte ni `SIGN_PORT` ni `KMS_PROVIDER`.
- **Délai** : chaque appel est borné par `deviceKeysKmsTimeoutMs`. Au-delà, ou sur `KmsUnavailableError`, l'appel
  lève `DeviceKeysUnavailableError`. `KmsKeyError` lève une erreur interne, avec une alarme.
- **`key-check.ts`** gère la machine d'états de `data-model.md` :
  - au démarrage, il compare `activePublicKey` à la SPKI du certificat actif et du JWK actif ;
  - en fond, il vérifie toutes les 10 min ; après un échec, il réessaie 30 s plus tard, puis à intervalles croissants
    jusqu'à 5 min ;
  - il émet un code d'alarme du processus (`DEVICE_KEYS_UNVERIFIED`, `DEVICE_KEYS_MISMATCH`) par le mécanisme des
    travailleurs (`processes/worker.ts`, `ALARM_LOG_REPEAT_MS`). Le registre est obtenu par
    `ModuleRef.get(…, { strict: false })` ; s'il est absent, l'alarme passe par le journal seul. Les valeurs
    numériques des codes sont choisies sans collision avec celles du processus public (à vérifier).
  - la vérification de démarrage se fait dans `onModuleInit`, **après** la garde de production de la fabrique : un
    réel non levé ou un faux refusé n'appelle jamais KMS.
  - Hors de `READY`, `sign` lève `DeviceKeysUnavailableError` sans appeler KMS.
  - En mode `fake`, l'état vaut `READY` d'office.

## 5. Autorité (WP03)

Contrat : `contracts/ports.md` §`DeviceCaPort`.
- `issueDeviceCertificate(authority: { cert; sign(tbs) → DER }, …)` : construction par `@peculiar/asn1-x509` (research
  R-03).
- `KmsDeviceCa implements DeviceCaPort` porte `service = 'device-ca'` et `isFake = false`.
- `createDeviceCa(config, keys?)`, en production :
  - le faux est refusé (inchangé) ;
  - le réel est refusé si `'device-ca'` est absent de `PRODUCTION_ENABLED_SERVICES` (`UntriedInProductionError('device-ca')`).
- **Auto-signature** (WP03, dans `device-ca.port.ts`) :
  `createSelfSignedAuthority(sign: (tbs) => Promise<DER>, publicKeySpki: Buffer, commonName: string, notAfter: Date)
  → Promise<x509.X509Certificate>`. Le certificat a `cA=true` et `pathLen=0` (critique), `keyCertSign | cRLSign`
  (critique) et un SKI. Il est relu et vérifié avec sa propre clé avant d'être rendu. Elle est utilisée par WP07, et
  par WP06 si besoin pour ses gabarits ; les gabarits de WP01 peuvent garder WebCrypto.
- `activeCaCertificatePem()` alimente `certificateNotAfter`, et `caCertificatesPem()` alimente `tlsServerOptions` (`ca`).
- `enrollment.service.ts` traduit `DeviceKeysUnavailableError` en `503 SERVICE_UNAVAILABLE`. Le code d'enrôlement n'est
  pas consommé, car le certificat est émis avant la transaction (déjà le cas).

## 6. Jetons (WP04)

Contrat : `contracts/ports.md` §`TokenSignerPort`.
- **`KmsTokenSigner`** porte `service = 'device-token-signer'`. Le JWS est assemblé à la main, puis vérifié par `jose`
  avant d'être rendu.
- **`DeviceTokensModule`** (importé partout, `tag-keys` compris) fournit `TOKEN_VERIFICATION_KEYS` et
  `DeviceTokenService`. `TOKEN_SIGNER` y est injecté en `@Optional()`, et `issue()` lève une erreur interne s'il est
  absent.
- **`DeviceTokenSigningModule`** est un module **global**, importé par `src/processes/public.module.ts` seul. Il fournit
  `TOKEN_SIGNER` (faux ou réel, garde `'device-token-signer'`) et importe `DeviceKeysModule`.
- **En mode `fake`**, `TOKEN_VERIFICATION_KEYS` = la clé publique du faux partagé du processus (comportement actuel).
- **En mode `real`**, `TOKEN_VERIFICATION_KEYS` = `readTokenJwks`. Le processus `tag-keys` ne construit alors aucun
  signataire et n'a aucun droit KMS. Il peut démarrer en production avec le seul JWKS : ce n'est pas un faux. La
  note de lane le signale et WP08 le consigne.
- **Renouvellement** : `DeviceKeysUnavailableError` donne `503`. La transaction de rotation est annulée, donc le jeton
  de renouvellement n'est pas consommé. Le nonce, consommé dans sa propre transaction (étape 5), reste consommé, comme
  pour tout autre échec postérieur.

## 7. Contrat (WP05)

Ajout rétrocompatible de `'503'` (`SERVICE_UNAVAILABLE`) à `enrollDevice` et `refreshDeviceToken`, sur la forme des
503 existants (par ex. l'import des bracelets, `openapi.yaml` l. ~11139). Le commit de WP05 qui touche `contract-baseline.json` porte
la ligne `Décision du porteur : 30/11/2026 ADR-241` : c'est elle que `check-baseline-decision.mjs` lit en premier.
WP08 écrit l'ADR-241 (D1 à D5).

**Limite** : le script accepte aussi n'importe quelle ligne de ce format présente dans `DECISIONS_ADR.md`. Cette
limite est antérieure à la mission ; WP08 la note dans la passation, sans la corriger. Rien d'autre ne change.

## 8. Essais et bornes (WP06 ; test d'architecture : WP02)

- Les services `device-ca` et `device-token-signer` s'ajoutent à `trial/main.ts` (forme de `aws-trial.ts`).
- Les tests de borne sont ceux de `contracts/production-guard.md`.
- **Test (b) d'architecture**, nouvelle forme, raisonnée en **importeurs directs** dans le graphe du public :
  - le seul fichier atteint par le public qui importe `kms/kms.module.ts` est `device-keys/device-keys.module.ts` ;
  - `kms/aws/` n'est importé que par `kms/kms.module.ts`. C'est le test (a), inchangé : l'atteignabilité transitive
    par `kms.module.ts` est donc permise ;
  - aucun processus autre que public et key-admin (WP07) n'atteint `device-keys/`.
  - Les autres assertions d'architecture qui supposent « le public n'atteint pas KMS » (par ex. celle vers la
    l. ~172) sont réécrites dans le même sens.
  - **Propriétaire : WP02**, pour que le test ne soit jamais rouge entre deux fusions. L'assertion porte sur
    l'ensemble des importeurs de `kms/kms.module.ts` atteints par le public : elle vaut `[]` tant que WP03 et WP04
    ne sont pas fusionnés, et `['device-keys/device-keys.module.ts']` ensuite. Elle s'écrit « sous-ensemble de cette
    liste », avec des mutations en dur. WP06 vérifie au niveau de l'injection (`public-process-ports.spec.ts`) que
    `SIGN_PORT` et `KMS_PROVIDER` ne se résolvent pas.

## 9. Numéros réservés (WP08)

- **OP-N213** : écart C-006. Proposition à confirmer par le porteur : il ne bloque pas la production (risque
  accepté, D3). Il serait réexaminé à l'audit de sécurité externe (SPEC §13.6, mission 13), avec un test de borne
  (WP06).
- **ADR-241** : décisions D1 à D5 de la mission.
- **§17** de `POINTS_OUVERTS.md` : consignation de la mission.

## 10. Commande d'administration (WP07)

`npm run device-keys -w @cashless/api -- create-ca --out <pem> [--validity-days N]` (défaut 1825 ; refus si
`N` ≤ `DEVICE_CERT_VALIDITY_DAYS`) et `-- create-token-key --jwks <fichier>` (créé s'il n'existe pas, sinon ajout).
- La commande crée la clé par `KeyAdminPort.createKey('ECC_NIST_P256')`.
- Pour `create-ca`, elle signe le certificat auto-signé par un signataire lié à **cette seule clé**.
- Elle écrit le certificat ou ajoute le JWK, puis affiche l'ARN, l'empreinte et le `kid`. Aucune clé privée.
- Elle est refusée si `NODE_ENV=production`, comme l'essai.
