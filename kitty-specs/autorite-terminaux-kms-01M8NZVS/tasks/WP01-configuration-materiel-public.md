---
work_package_id: WP01
title: "Configuration et matériel public : réglages, faisceau d'autorités, JWKS des jetons"
dependencies: []
requirement_refs:
- FR-005
- FR-006
- FR-007
- FR-008
- C-002
- SC-004
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: 9b0b191cb2a189064bdc3047bdf4b0a5b9d16489
created_at: '2026-11-30T11:38:08.214359+00:00'
subtasks: [T001, T002, T003, T004, T005]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/config/
create_intent:
- apps/api/src/device-keys/public-keys.ts
- apps/api/test/unit/device-keys/public-keys.spec.ts
- apps/api/test/support/device-keys-fixtures.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/config/config.ts
- apps/api/test/unit/config.spec.ts
- apps/api/test/unit/config-device-authorities.spec.ts
- apps/api/src/device-keys/public-keys.ts
- apps/api/test/unit/device-keys/public-keys.spec.ts
- apps/api/src/external-services/services.ts
- apps/api/test/support/device-keys-fixtures.ts
- apps/api/test/support/tls.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Configuration et matériel public

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation, relecture : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`) :

- `<M>/interfaces.md` §2 et §3 (font foi) ; `<M>/contracts/configuration.md` ; `<M>/data-model.md` (entités
  `DeviceAuthority`, `DeviceTokenKey`) ; `<M>/research.md` R-04 ;
- `apps/api/src/config/config.ts` : l. 80-100 (`deviceCaCertFile`, `deviceCaFakeKeyFile`), l. 175-200
  (`externalModes`, `ExternalModes`), l. 455-490 (`filePath`, `boundedInt`), l. 521-548 (`tlsSettings`), l. 877-1000
  (`deviceSettings`), l. 1043-1051 (`externalMode`), l. 1089-1138 (`externalServiceSettings`), l. 1140 (`loadConfig`) ;
- `apps/api/src/external-services/services.ts` ;
- tests existants : `test/unit/config.spec.ts` (l. 940-1000, bloc des quatre modes), `test/unit/config-device-authorities.spec.ts`,
  `test/support/tls.ts` l. 140-180 (`DEVICE_PRODUCTION`, utilisé par neuf fichiers de test).

## Objective

Poser le socle sans aucun appel à KMS : lire et contrôler les réglages `DEVICE_KEYS`, le faisceau PEM des autorités
des terminaux et le JWKS des clés de jetons, refuser tout matériel secret ou ambigu, déclarer les deux services. Rien
dans ce lot ne signe ni ne parle à AWS ; WP02, WP03 et WP04 consomment ses sorties.

Dépendances : aucune. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; si ta lane dépend d'autres lanes, `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>`
d'abord (aucune ici).

## Subtasks

### T001 — Réglages dans `config.ts`

**But** : ajouter les clés de `interfaces.md` §2 à `AppConfig` et les lire dans `loadConfig`, sans changer un
comportement existant.

1. **`externalModes.deviceKeys`** par `externalMode(env, 'DEVICE_KEYS', production)` (l. 1043) dans
   `externalServiceSettings` (l. 1094-1099) : le défaut, le refus de `fake` en production et le message sont déjà les
   bons. **Déclare le champ optionnel** dans `ExternalModes` (`deviceKeys?: ExternalMode`, commentaire : « toujours posé
   par `loadConfig` ; absent dans les configurations construites à la main, donc traité comme le chemin actuel »).
   Raison : huit fichiers hors carte construisent un littéral `ExternalModes` (`trial/runner.ts` l. 56,
   `production-guard.spec.ts` l. 67, `kms-module.spec.ts` l. 166, `psp-providers.spec.ts` l. 179,
   `psp-production.spec.ts` l. 73, `device-latency.spec.ts` l. 331, `process-guard.spec.ts` l. 78,
   `enrollment.spec.ts` l. 859) et un champ obligatoire casserait leur compilation. Signale-le dans la note de lane.
2. **Nouvelles clés** : `deviceCaActiveCertSha256`, `deviceCaKeyRef`, `deviceTokenPublicKeysFile`,
   `deviceTokenActiveKid`, `deviceTokenKeyRef` (toutes `string | null`, `null` par défaut) et `deviceKeysKmsTimeoutMs`
   (`optionalInt`, 500 à 30 000, défaut 5000 ; hors du `boundedInt`, qui exige la valeur en production).
3. **Exigences en `real`** : `DEVICE_CA_ACTIVE_CERT_SHA256` (64 hex minuscules ou majuscules, normalisé en minuscules),
   `DEVICE_TOKEN_PUBLIC_KEYS_FILE`, `DEVICE_TOKEN_ACTIVE_KID`, et `DEVICE_CA_CERT_FILE` (déjà exigé en production par
   `filePath`, l. 532) manquants → refus nommant le réglage. En `real`, `DEVICE_CA_FAKE_KEY_FILE` posé → refus (il l'est
   déjà en production, l. 543) ; hors production en `real` aussi.
4. **Les références `…_KEY_REF` ne sont PAS exigées ici.** `interfaces.md` §2 suppose que `loadConfig` connaît le nom du
   processus ; ce n'est pas le cas (`loadConfig(env)`, l. 1140, ne reçoit que l'environnement). La clause de repli de
   `interfaces.md` s'applique : l'exigence est faite par la fabrique de WP02, et la note de lane le dit. Ici, valide
   seulement la forme si elles sont posées (non vide, sans espace, 2 048 caractères au plus).
5. **`loadConfig` ne lit aucun fichier** (convention de `DEVICE_PRODUCTION` : « chemins jamais lus par `loadConfig` »).
   Le contenu est contrôlé par T003 et T004, appelés par les fabriques de WP02 à WP04.

**Arbitrage de compatibilité (point ouvert, voir la fin)** : `DEVICE_PRODUCTION` (`test/support/tls.ts`, hors carte)
sert à neuf fichiers de test. Avec `DEVICE_KEYS` absent = `real` en production, ils échouent faute des nouveaux
réglages. Retouche hors carte autorisée et à nommer dans la note : ajoute à `DEVICE_PRODUCTION` des valeurs fictives
(`DEVICE_CA_ACTIVE_CERT_SHA256: 'ab'.repeat(32)`, chemin de JWKS fictif, `kid` fictif, deux références fictives) sans
toucher à rien d'autre.

**Cas de test** (dans `config.spec.ts` et `config-device-authorities.spec.ts`, bloc `describe('DEVICE_KEYS')`) :
- production sans `DEVICE_KEYS` → `externalModes.deviceKeys === 'real'` ; `fake` posé en production → refus
  (mutation : retire le refus de `externalMode`, ce test échoue) ;
- hors production : défaut `fake`, `real` accepté ;
- `real` avec chacun des trois réglages manquants, un par un → message qui nomme le réglage (mutation : retire
  l'exigence d'un seul, le cas correspondant échoue) ;
- empreinte à 63 ou 65 caractères, non hexadécimale → refus ; `DEVICE_KEYS_KMS_TIMEOUT_MS` à 499, 30 001, `abc` → refus,
  500 et 30 000 acceptés, absent → 5000 ;
- `DEVICE_CA_FAKE_KEY_FILE` posé avec `DEVICE_KEYS=real` hors production → refus.

**Pièges** : ne change pas `tlsSettings` (l. 527) au-delà du strict nécessaire ; le message d'erreur ne reproduit
jamais la valeur lue d'un fichier ou d'une référence ; les messages existants testés par regex ne bougent pas.

### T002 — Services (`services.ts`)

Ajoute `'device-ca'` et `'device-token-signer'` à `EXTERNAL_SERVICES`. **Ne touche pas** à `PRODUCTION_ENABLED_SERVICES`
(fichier `production-enabled.ts`, hors lot, vide). Vérifie que `tsc` passe : `production-enabled.spec.ts` et le test
qui compare `EXTERNAL_SERVICES` à `docs/essais/` peuvent se plaindre ; si un test hors carte casse pour cette seule
raison, nomme-le dans la note (c'est WP06 qui ajoute les comptes rendus d'essai).
Test : un cas dans `config.spec.ts` ou, mieux, dans `public-keys.spec.ts`, qui vérifie que les deux noms sont dans la
liste et qu'aucun n'est dans `PRODUCTION_ENABLED_SERVICES` (mutation : ajoute-en un, le test échoue).

### T003 — `readAuthorityBundle` (`src/device-keys/public-keys.ts`, nouveau)

Signature exacte de `interfaces.md` §3 : `readAuthorityBundle(file, activeSha256): DeviceAuthority[]`, plus
`DeviceKeysConfigError` (exportée, message qui nomme le réglage, jamais une valeur secrète ni le contenu du fichier).

1. Lis le fichier, extrais les blocs `CERTIFICATE` avec `x509.PemConverter.decode` ; refuse tout texte `PRIVATE KEY`
   **avant** tout autre contrôle (test sur le fichier brut : `/PRIVATE KEY/` couvre `EC PRIVATE KEY`, `ENCRYPTED …`).
2. Refus : 0 ou plus de 4 entrées ; certificat illisible ; autorité non auto-signée (sujet ≠ émetteur **et** signature
   non vérifiée par sa propre clé : `cert.verify({ publicKey: cert.publicKey })`), pas P-256 (lis la courbe comme
   `assertP256` de `device-ca.port.ts` l. ~73-80), sans `BasicConstraints cA=true`, sans `KeyUsage keyCertSign`.
3. **Mode `real`** (`activeSha256` non nul) : `sha256` = SHA-256 du DER ; exactement une entrée dont l'empreinte égale
   `activeSha256` (minuscules) ; zéro ou plusieurs → refus ; une même autorité en double dans le faisceau → refus.
   **Mode `fake`** (`activeSha256 === null`) : un seul PEM accepté, actif d'office, mêmes contrôles de forme (le faux
   de `fake-device-ca.ts` l. 56-63 et `test/support/tls.ts` l. 67-70 posent `cA=true` et `keyCertSign`) ; **l'autorité
   de test de `tls.ts` doit rester acceptée** (lance ce cas dès T003).
4. Rends les entrées dans l'ordre du fichier ; `pem` = ré-encodage normalisé de l'entrée (jamais le texte brut du
   fichier, pour qu'un commentaire ou un bloc parasite ne ressorte pas).

**Cas de test** (`public-keys.spec.ts`, gabarits de T005) : faisceau de 1, 2, 4 autorités acceptés ; 0 et 5 refusés ;
clé privée collée dans le faisceau (chaque variante d'en-tête) ; autorité signée par une autre ; clé RSA ; `cA=false` ;
sans `keyCertSign` ; empreinte active absente ; deux autorités identiques ; empreinte active valable mais en
majuscules acceptée. Chaque refus a une mutation : supprime le contrôle correspondant, le cas échoue.
**Pièges (le relecteur casse)** : un faisceau dont la première entrée est valide et la dernière hors règle ; une
empreinte active qui désigne une entrée retirée par erreur ; un `cA=true` sans `KeyUsage` du tout ; un
certificat expiré (on ne le refuse pas ici : l'échéance est l'affaire de `certificateNotAfter`, WP03 ; consigne-le).

### T004 — `readTokenJwks`

`readTokenJwks(file, activeKid): DeviceTokenPublicKey[]` (même fichier, même erreur). Le fichier est du JSON
`{ keys: [...] }`.
- Refus : JSON invalide ou sans `keys` ; 0 ou plus de 4 clés ; `d` (ou `p`, `q`, `dp`, `dq`, `qi`, `k`) présent ;
  `kty ≠ EC` ; `crv ≠ P-256` ; `alg ≠ ES256` ; `use` présent et ≠ `sig` ; `kid` ≠ empreinte RFC 7638 de la clé
  (`calculateJwkThumbprint` de `jose`, sur `{kty, crv, x, y}`, comme `p256Thumbprint` de
  `device-token.service.ts` l. ~82) ; `kid` en double ; point hors courbe (`createPublicKey({key: jwk, format: 'jwk'})`
  lève → refus) ; zéro ou plusieurs entrées actives ; `activeKid` absent du fichier.
- Rends `{ kid, jwk, active }` avec un `jwk` **reconstruit** (`kty, crv, x, y, kid, alg: 'ES256', use: 'sig'`) :
  aucun champ inconnu du fichier ne ressort.

Cas de test : un par refus ci-dessus, avec mutation. **Pièges** : `kid` correct pour une autre clé ; `alg: 'none'` ;
`alg` absent (refus : le contrat exige `ES256` explicite) ; clé active déclarée sous un `kid` qui ne figure pas ; un
champ privé caché sous un nom inattendu (la liste des champs privés RFC 7518 est fermée, `d` et ses CRT).

### T005 — Gabarits de test (`test/support/device-keys-fixtures.ts`, nouveau) et tests des refus

Fournis, générés dans un dossier temporaire privé (modèle : `test/support/tls.ts`, `mkdtempSync`, nettoyage) :
- `makeAuthorityBundle(n)` : N autorités P-256 auto-signées (`cA=true`, `keyCertSign`), rend `{ file, authorities,
  activeSha256, signers }` ; **les clés privées restent en mémoire** (`CryptoKey` non exportables ou `FakeKms`), jamais
  écrites dans le faisceau ni sur disque ;
- `makeTokenJwks(n)` : N clés, rend `{ file, kids, activeKid, signers }` avec `kid` = empreinte RFC 7638 ;
- des variantes défectueuses nommées (`withPrivateKey`, `withWrongKid`…) pour les tests de refus de T003 et T004.
Ces gabarits sont **réutilisés par WP02, WP03, WP04 et WP06** : garde des noms stables, documente chaque export en une
ligne, et n'y mets aucun accès à KMS (les lots suivants lient ces clés à `FakeKms` eux-mêmes). Si WP02 a besoin
qu'une clé de gabarit soit créée dans `FakeKms`, expose une option `kms?: FakeKms` plutôt qu'un second gabarit.

## Definition of Done

- `config.spec.ts`, `config-device-authorities.spec.ts`, `public-keys.spec.ts` verts ; les neuf fichiers qui utilisent
  `DEVICE_PRODUCTION` toujours verts (lance-les un à un : `processes.spec.ts`, `production-guard.spec.ts`,
  `crypto-production.spec.ts`, `api-docs.spec.ts`, `edge-process-start.spec.ts`, `process-guard.spec.ts` ;
  `device-latency.spec.ts` avec `SKIP_LATENCY=1`) ;
- chaque refus de §3 de `interfaces.md` a un cas et une mutation consignée dans la note ;
- aucune clé privée écrite par un gabarit ; aucun message d'erreur qui contient une valeur lue ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ; lignes de 100 caractères.

## Risks

- **Casser les réglages de test actuels** (un PEM, `DEVICE_CA_FAKE_KEY_FILE`) : `fake` doit rester le comportement
  d'une configuration non production sans nouveau réglage.
- **Champ `deviceKeys` obligatoire** : voir T001 (optionnel, sinon huit fichiers hors carte à retoucher).
- **Faux sentiment de sécurité du « refus de clé privée »** : il ne couvre que les formes connues ; le vrai garde-fou est
  que `real` ne lit jamais de clé privée (WP02). Ne l'écris pas dans un commentaire comme une garantie.

## Reviewer Guidance

Tente de casser :
- un faisceau avec `PRIVATE KEY` mais derrière un bloc `CERTIFICATE` valide ; un JWK avec `d` sous un `kid` correct ;
- deux autorités actives, zéro active, active absente ; cinq autorités ; faisceau vide ;
- un `kid` calculé sur une autre représentation de la clé ; `alg` ou `crv` différents ;
- `DEVICE_KEYS=fake` en production, avec ou sans `NODE_ENV` en majuscules ; `DEVICE_CA_FAKE_KEY_FILE` en `real` ;
- une erreur qui répète un chemin ou un contenu ; un gabarit qui écrit une clé privée.
Relance : `config.spec.ts`, `config-device-authorities.spec.ts`, `production-guard.spec.ts`, `processes.spec.ts`.

## Points ouverts pour l'orchestrateur

1. **`loadConfig` ne reçoit pas le nom du processus** (contradiction avec `interfaces.md` §2, première phrase de la
   deuxième puce) : l'exigence des références de clés est donc reportée à la fabrique de WP02, comme le prévoit la
   clause de repli. À confirmer dans le prompt de WP02.
2. **`DEVICE_PRODUCTION` (`test/support/tls.ts`) n'appartient à aucun lot** et neuf fichiers de test en dépendent :
   retouche hors carte proposée en T001. Alternative : la confier à WP06.
3. **`ExternalModes.deviceKeys` optionnel** pour ne pas retoucher huit fichiers hors carte.

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- `test/support/tls.ts` est maintenant **dans ce lot** (`interfaces.md` §1). Pose-y des valeurs fictives pour que les neuf suites qui utilisent `DEVICE_PRODUCTION` restent vertes : `DEVICE_KEYS=fake` n'est pas permis en production, donc soit `DEVICE_KEYS=real` avec un faisceau, un JWKS et des références `fake-kms:…` des gabarits, soit l'équivalent minimal. Vérifie chaque suite touchée, une par une.
- `externalModes.deviceKeys` est optionnel dans le type. `loadConfig` le pose toujours : `real` si absent en production, `fake` ailleurs, et `fake` posé en production est refusé.
- `loadConfig` n'exige pas les `…_KEY_REF`, faute de connaître le processus. C'est la fabrique de WP02 qui les exige.
