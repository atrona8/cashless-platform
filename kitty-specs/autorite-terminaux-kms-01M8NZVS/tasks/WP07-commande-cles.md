---
work_package_id: WP07
title: "Commande `device-keys` : création des clés KMS, certificat de l'autorité et JWKS"
dependencies: [WP03]
requirement_refs:
- FR-013
- C-002
- SC-004
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: 4eba3db9d4f7cf72707e67ba479d94ad8f38678a
created_at: '2026-11-30T15:32:28.541509+00:00'
subtasks: [T029, T030, T031]
phase: Phase 3 - Production et outillage
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/cli/
create_intent:
- apps/api/src/cli/device-keys.ts
- apps/api/test/unit/cli/device-keys.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/cli/device-keys.ts
- apps/api/package.json
- apps/api/test/unit/cli/device-keys.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP07 — Commande de création des clés (`device-keys`)

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`). Lance d'abord `merge-deps.sh` (WP03, donc WP01 et WP02) :

- `<M>/interfaces.md` §3, §4, §5, §9 (fait foi) ; `<M>/quickstart.md` §1 et §5 ; `<M>/contracts/configuration.md`
  (dernière ligne : `DEVICE_CA_VALIDITY_DAYS`) ; `<M>/research.md` R-03 ; `<M>/plan.md` IC-06 ;
- `src/kms/kms.ports.ts` l. 39-45 (`KeyAdminPort` : `createKey`, `disableKey`, `publicKey`) ; `src/kms/kms.module.ts`
  (`createKms`, `createDeviceSigningKms`) ; `src/kms/fake-kms.ts` ;
- `src/processes/key-admin.module.ts` (aucune capacité `sign` : **ne pas la modifier**, fichier hors carte) ;
  `src/media/keys/key-admin.worker.ts` l. 60-90 (création de clé existante, pour le style des erreurs) ;
- `src/cli/reissue-claim-codes.ts` en entier (forme d'une commande hors Nest : `parseArgs`, codes de sortie, fichier
  écrit avant l'effet, jamais de valeur dans un message) ;
- le code fusionné de WP02/WP03 : `src/device-keys/{device-signing-keys,public-keys}.ts`, `src/device-ca/` (émission par
  signataire abstrait, construction d'un certificat racine s'il existe), `src/external-services/trial/aws-trial.ts` l. 25-110
  (création d'une clé de test `ECC_NIST_P256` et sa désactivation) ;
- `apps/api/package.json` : script `essai` (modèle du script `device-keys`).

## Objective

Donner à l'exploitant la commande de `quickstart.md` §1 : créer par `KeyAdminPort.createKey('ECC_NIST_P256')` la clé de
l'autorité ou celle des jetons, produire le certificat auto-signé ou l'entrée du JWKS, afficher ce qu'il faut pour les
réglages. **Aucune clé privée n'est écrite, nulle part** (C-002, FR-013). Les clés ne quittent pas KMS.

Dépendances : WP03. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP07 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; WP07 dépend d'une autre lane : `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>` d'abord.

## Subtasks

### T029 — `create-ca` : clé KMS et certificat auto-signé (FR-013)

`npm run device-keys -w @cashless/api -- create-ca --out <pem> [--validity-days N]` (`interfaces.md` §9).
1. **Création** : `createKms(config, ['keyAdmin'])` donne `KeyAdminPort`, **jamais une capacité `sign` globale**
   (`CAPABILITIES['key-admin']` ne contient pas `sign` : règle du 30/10/2026, testée par `architecture.spec.ts`).
   `createKey('ECC_NIST_P256')` rend la référence ; `publicKey(ref)` rend la SPKI (lecture seule).
2. **Signature de l'auto-signature par un signataire lié à cette seule clé** : construis, par `device-keys/` (WP02), un
   `DeviceSigningKeys` dont la référence d'autorité est **celle qui vient d'être créée** et aucune autre (C-006 s'applique
   au processus public, mais le même principe vaut ici : le signataire n'a pas de méthode qui prenne une référence).
   Passe-lui une configuration copiée avec `deviceCaKeyRef = <la ref créée>`. **Lis le code réel de WP02 avant** :
   s'il exige un certificat actif déjà présent (vérification de démarrage `key-check`) ou le processus public, ne
   contourne pas son contrôle ; signale le blocage dans la note de lane et à l'orchestrateur (« Points ouverts »).
   N'invente aucune signature.
3. **Certificat** : auto-signé, P-256, `basicConstraints cA=true`, `keyUsage keyCertSign` (mêmes exigences que
   `readAuthorityBundle` de WP01 : le fichier produit **doit être relu sans erreur par `readAuthorityBundle`**, c'est
   le test d'acceptation). Sujet et validité : `--validity-days` (défaut `1825`, entier 1 à 3650) ; la validité doit
   **dépasser `DEVICE_CERT_VALIDITY_DAYS`** de la configuration (730 jours au plus), sinon refus avant tout appel à KMS.
   Utilise l'export de WP03 pour construire un certificat racine s'il existe ; sinon construis-le avec
   `@peculiar/asn1-x509` (aucune dépendance nouvelle) et signale le doublon (voir WP06).
4. **Sortie** : écris le PEM du certificat dans `--out` (mode `0600`, `wx` : **jamais écrasé**, comme
   `reissue-claim-codes`), **avant** d'afficher quoi que ce soit ; affiche sur la sortie standard : ARN (ou référence)
   de la clé, empreinte SHA-256 du certificat, et la ligne `DEVICE_CA_ACTIVE_CERT_SHA256=<empreinte>` à reporter.
   Si l'écriture échoue après la création de la clé : désactive la clé (`disableKey`) et dis-le, ne la laisse pas
   orpheline. **`--out` ne contient jamais autre chose que le certificat** (pas de PEM `PRIVATE KEY`).
5. Le fichier produit est **un** certificat : l'ajout au faisceau (rotation) est un geste de l'exploitant
   (`quickstart.md` §5 : concaténer les PEM). Ne fusionne pas dans un faisceau existant.

### T030 — `create-token-key` : clé KMS et ajout au JWKS (FR-013)

`npm run device-keys -w @cashless/api -- create-token-key --jwks <fichier>` (`interfaces.md` §9).
1. `createKey('ECC_NIST_P256')`, `publicKey(ref)`, conversion SPKI vers JWK (`kty EC`, `crv P-256`, `x`, `y`,
   `alg ES256`, `use sig`), `kid` = **empreinte RFC 7638** (`jose.calculateJwkThumbprint`) : exactement ce que
   `readTokenJwks` exige. Aucun champ `d`.
2. **Ajout à l'existant** : si `--jwks` existe, lis-le, vérifie qu'il est valide (`readTokenJwks`-compatible : une
   clé active n'est pas exigée ici, car le choix de l'active est l'affaire de `DEVICE_TOKEN_ACTIVE_KID`), refuse un
   `kid` déjà présent ou un JWKS qui compte déjà 4 clés, **puis écris atomiquement** (fichier temporaire du même
   dossier, `fsync`, renommage) ; s'il n'existe pas, crée-le (`0600`). Jamais d'écrasement partiel.
3. **Sortie** : ARN, `kid`, rappel `DEVICE_TOKEN_ACTIVE_KID=<kid>` et `DEVICE_TOKEN_KEY_REF=<ARN>`. Aucun autre
   contenu du JWKS.
4. Même nettoyage : fichier non écrit, donc clé désactivée et dite.

### T031 — Script, refus en production, tests sans clé privée écrite (C-002, NFR-005)

1. `apps/api/package.json` : ajoute **seulement** `"device-keys": "tsx src/cli/device-keys.ts"` dans `scripts`, sur la
   ligne de `essai` (même forme). Aucune autre modification du fichier (pas de dépendance : `package-lock.json` ne doit
   pas bouger, vérifie `git diff --stat`).
2. **Refus en production**, avant toute lecture de réglage ou appel KMS, comme `trial/main.ts` : `NODE_ENV=production`
   ou `config.production` : message sans valeur, code de sortie dédié. Teste les deux voies.
3. **Arguments** : `parseArgs` strict (commande, `--out` / `--jwks` obligatoires, `--validity-days` facultatif, rien
   d'autre ; valeur manquante, répétée ou inconnue refusée), messages qui nomment l'argument, **jamais sa valeur**.
   `loadConfig(process.env)` : le mode `DEVICE_KEYS=fake` (défaut hors production) utilise `FakeKms` et ne touche pas
   AWS ; `real` utilise `AwsKms` via `createKms`, avec les réglages AWS existants.
4. **Point d'entrée testable** : `main(argv, env, io, deps)` comme `trial/main.ts` ; le garde `require.main === module`.
5. **Journal et erreurs** : jamais de clé, de PEM de clé ni de référence KMS dans un message d'erreur ; seule la sortie
   standard de succès porte l'ARN, volontairement.

## Tests (`test/unit/cli/device-keys.spec.ts`, `FakeKms`, aucun réseau, aucune base)

- `create-ca` : le certificat est auto-signé, P-256, `cA=true`, `keyCertSign` ; `readAuthorityBundle(out, sha)` l'accepte ;
  sa clé publique égale `publicKey(ref)` de la clé créée ; la signature se vérifie avec cette clé seule.
- **Signataire lié** : la signature du certificat n'a été demandée qu'à la clé créée (compte des appels par ref du
  `FakeKms` : une seule ref signe) ; aucune autre référence n'est signable.
- `create-token-key` : JWK accepté par `readTokenJwks` ; `kid` = empreinte RFC 7638 ; ajout à un JWKS existant (deux
  clés), refus d'un doublon et d'un cinquième.
- **Aucune clé privée écrite** : tous les fichiers produits (certificat, JWKS) et la sortie standard et d'erreur ne
  contiennent ni `PRIVATE KEY`, ni `"d"` dans un JWK, ni `BEGIN EC PRIVATE`. Le `FakeKms` expose une clé privée en
  mémoire : cherche ses octets (PKCS#8 et JWK `d`) dans les fichiers et les sorties.
- Refus en production (deux voies) ; fichier existant non écrasé ; validité inférieure à `DEVICE_CERT_VALIDITY_DAYS`
  refusée avant tout appel KMS (compteur d'appels = 0) ; échec d'écriture : clé désactivée.

**Mutations à jouer et noter** : écrire le JWK privé dans le JWKS → le test « aucune clé privée » échoue ; retirer le
refus en production → le test échoue ; laisser le signataire accepter une autre référence → le test du signataire lié
échoue ; retirer la désactivation sur échec d'écriture → le test échoue.

## Definition of Done

- Les trois sous-tâches faites ; fichiers limités aux `owned_files` (+ retouches de compilation nommées) ;
- `npx jest test/unit/cli/device-keys.spec.ts` vert (sans base) ; `architecture.spec.ts` reste vert **sans modification**
  (la commande n'est pas dans le graphe d'un processus ; sinon, c'est un blocage à signaler) ;
- `git diff --stat` : `package.json` d'`apps/api` seul pour le script, `package-lock.json` intact ;
- chaque contrôle ajouté a sa mutation notée ; aucun appel réseau externe ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ;
- note de lane : retouches hors carte, écarts (aucun qui affaiblisse attendu), blocages de WP02/WP03, **fichier à faire
  relire par une personne** : `src/cli/device-keys.ts` (création de clés, signature d'un certificat d'autorité).

## Risks

- Écrire par mégarde une clé privée (le `FakeKms` en détient une en mémoire) : le test fouille les octets.
- Une clé créée puis orpheline si l'écriture échoue : désactivation et message.
- Un signataire plus large que « la seule clé créée » : l'auto-signature ne doit pas ouvrir de droit de `sign` au
  processus `key-admin`.
- Divergence entre la commande et `readAuthorityBundle` / `readTokenJwks` : le test d'acceptation les relit.

## Reviewer Guidance

À casser : `--out` qui écrase un fichier ; un PEM de clé privée ou un `d` dans un fichier ou une sortie ; la commande
qui s'exécute avec `NODE_ENV=production` ; un `kid` qui n'est pas l'empreinte RFC 7638 ; un JWKS qui perd une clé en
cas d'échec ; une clé laissée active sans fichier ; une capacité `sign` ajoutée à `key-admin` ; une dépendance nouvelle.
Relancer : `architecture.spec.ts`, `device-ca.spec.ts`, `config-device-authorities.spec.ts`.

## Retouches hors carte permises

Seulement les retouches de compilation imposées par un changement de signature d'un lot antérieur (`interfaces.md`
§1), nommées dans la note de lane. Tout autre besoin : signale-le, ne le code pas.

## Points ouverts pour l'orchestrateur

1. **`quickstart.md` §1 écrit `create-token-key --out jwks.json`**, `interfaces.md` §9 écrit `--jwks <fichier>`. Le prompt suit
   `interfaces.md`. À corriger dans `quickstart.md` (WP08 le cite).
2. **`contracts/configuration.md` cite `DEVICE_CA_VALIDITY_DAYS`** (commande `device-keys`, défaut 1825), absent de
   `interfaces.md` §2 et de la carte de WP01. Le prompt n'ajoute aucun réglage : l'option `--validity-days` porte le défaut 1825.
3. **Signataire lié à la clé créée** : si la fabrique de WP02 ne permet pas de lier une référence qui n'est pas encore
   dans un faisceau configuré, WP07 est bloqué ; WP02 devra l'exposer (aucune méthode qui prend une référence).
4. **Certificat racine** : même besoin que WP06 (essai `device-ca`) ; à partager depuis `src/device-ca/` (WP03).

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- Options : `create-ca --out <pem> [--validity-days N]`, avec 1825 par défaut et un refus si N ≤ `DEVICE_CERT_VALIDITY_DAYS` ; `create-token-key --jwks <fichier>`, créé s'il n'existe pas, sinon complété (`interfaces.md` §10). `DEVICE_CA_VALIDITY_DAYS` n'existe pas.
- L'auto-signature passe par `createSelfSignedAuthority` (WP03), avec un signataire lié à la seule clé créée.
