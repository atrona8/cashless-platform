# Preuves de la mission 12b-2 (`autorite-terminaux-kms-01M8NZVS`)

Écrit par WP08 le 30/11/2026, **d'après les notes de lane de WP01 à WP07 (journal d'états de la
mission, `status.events.jsonl`, cité « note WPxx »), les comptes rendus de relecture
(`tasks/WPxx-*/review-cycle-N.md`, cité « relecture WPxx »), la fiche d'implémentation et les
décisions du porteur**. Seules les lignes de la section « Relancé par WP08 » l'ont été ; pour les
autres lignes, le résultat est celui que la note ou la relecture établit, et un chiffre qu'aucune
note n'établit est écrit « non établi ». La matrice d'acceptation (`acceptance-matrix.json`) est
tenue par l'orchestrateur. Chemins `apps/api/test/...` abrégés en `api/...`. Aucun appel réseau
externe dans aucun test (garde `test/support/no-external-network.ts` ; limite : OP-N207). **Rien n'a
été essayé contre AWS** : aucun essai réel de `device-ca` ni de `device-token-signer`, aucune clé
KMS réelle créée ; tout comportement propre au vrai KMS reste « non prouvé » (OP-N206, OP-N215, OP-N217).

Conventions. Jest : depuis `apps/api` de la lane, `export PGDATABASE=cashless_wpXX; source
../../tools/dev-db/env.sh` puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit` (toutes
les `DATABASE_URL_*` vers la base du lot). Contrat : `node tools/contract-stability/check.mjs`.

## Relancé par WP08 (lane h, base `cashless_wp08`, après `reset-db.sh`)

| Garde | Commande | Résultat |
|---|---|---|
| Unitaires de la mission et gardes transverses | `npx jest test/unit/architecture.spec.ts test/unit/production-guard.spec.ts test/unit/device-keys test/unit/device-tokens test/unit/device-ca test/unit/contracts/device-keys-503.spec.ts test/unit/cli/device-keys.spec.ts test/unit/external-services/trial` | 18 suites, 393 tests verts (cycle 1) ; cycle 2 : `architecture.spec.ts` et `test/unit/device-keys`, 6 suites, 186 tests verts |
| Intégration des terminaux, processus, réglages | `npx jest test/integration/devices/rotation.spec.ts test/integration/devices/enrollment-kms.spec.ts test/integration/devices/token-refresh-kms.spec.ts test/integration/devices/enrollment.spec.ts test/integration/end-to-end/device-latency.spec.ts test/unit/processes.spec.ts test/unit/config.spec.ts test/unit/enrollment-not-after.spec.ts` | 8 suites, 267 tests verts, 4 ignorés (`SKIP_LATENCY=1`, mesures de latence existantes) |
| Dossier des terminaux en entier | `npx jest test/integration/devices` | 10 suites, 117 tests verts, 3 ignorés (`SKIP_LATENCY=1`) |
| Garde de consignation | `npx jest test/integration/invariants-cloture/consignation.spec.ts` | 161 tests verts (blocs 9b, 11b, 12b-1 et 12b-2), voir « Mutations de la garde de consignation » |
| Contrat (C-001) | `node tools/contract-stability/check.mjs` ; `node --test tools/contract-stability/check.test.mjs tools/contract-stability/check-baseline-decision.test.mjs` | 317 différences, 317 admises, 0 refusée ; 42 tests verts, 0 en échec |
| Décision du porteur sur la référence | `node tools/contract-stability/check-baseline-decision.mjs --main-ref main` | code 0, « décision du porteur consignée : 30/11/2026 ADR-241 » |
| Ligne de décision de D5 | `grep -n "^Décision du porteur : 30/11/2026 ADR-241$" docs/DECISIONS_ADR.md` | `3779:Décision du porteur : 30/11/2026 ADR-241` |
| Fichiers générés et migrations intacts | `git diff --stat main -- packages/ledger-sql apps/gateway` ; `git diff --name-only main -- '*.sql'` | différence vide ; aucun `.sql` modifié |
| Contrat d'API | `git diff --stat main -- packages/contracts/openapi.yaml` | 1 fichier, 9 insertions, 0 suppression (deux `503` par `$ref`, deux phrases finales de description) |
| Liste de la garde | `grep -n "PRODUCTION_ENABLED_SERVICES:" apps/api/src/external-services/production-enabled.ts` | `= [];` (vide) ; aucun `docs/essais/<service>.json` ajouté (`git ls-files docs/essais` : `README.md` seul) |
| Aucune clé privée dans le code ni les documents | `grep -rln "BEGIN [A-Z ]*PRIVATE KEY" apps/api/src docs/essais docs/SERVICES-EXTERNES.md kitty-specs` | aucune sortie ; `PRIVATE KEY` n'apparaît que dans le refus de `device-keys/public-keys.ts` (champs `d`, `p`, `q`… listés comme refusés) |

**Mutations de la garde de consignation** (WP08, cycles 1 et 2, rejouées au premier plan, fichier sauvegardé puis
rétabli, `cmp` vide, `git status` propre ensuite ; bloc « mission 12b-2 », au moins un test rouge
chacune) : fiche et ligne d'OP-N213 retirées (3 rouges) ; ligne `Décision du porteur : 30/11/2026
ADR-241` retirée de `DECISIONS_ADR.md` (1 rouge) ; mention « levé côté code, en attente de l'essai
réel » retirée de la ligne d'OP-N73 (1 rouge) ; `external-services/trial/device-keys-trial.ts`
ajouté à `FACTORY_EXEMPT` d'`architecture.spec.ts` sans consignation (1 rouge) ; titre d'ADR-241
renommé (5 rouges) ; `OP-N213` retiré de `PRD.md` (1 rouge).
Cycle 2 (01/12/2026, mêmes précautions, 1 test rouge chacune sauf mention) : OP-N217 repassé à
`Non` dans le tableau (1) ; mission d'OP-N214 reclassée en 12b (1) ; OP-N215 reclassé `Oui` (1) ;
mission d'OP-N215 remise à « À décider par le porteur » (2) ; OP-N214 réécrit en « proposition, en
attente du porteur » (2, l'ancienne mutation M4 survivait) ; « bloque la production » retiré
d'OP-N217 dans `PRD.md` (1), dans `PROMPTS-A-ENVOYER.md` (1) ; ADR-242 qui dit qu'OP-N217 ne bloque
pas (1).

## Résultats par lot (repris des notes de lane et des relectures)

| Lot | Contenu | Mutations (note de lane, relecture) |
|---|---|---|
| WP01 | Réglages, faisceau, JWKS | note : 45 jouées, 43 tuées ; survivantes sans effet : plusieurs autorités actives (inatteignable, doublons refusés avant) et `B64URL_32` (redondante) ; « sujet = émetteur » survivait, test `renamed-self` ajouté puis tuée. Relecture : 24 rejouées, 23 tuées, 1 inapplicable ; mutation `B64URL_32` **non confirmée** par le relecteur (OP-N216) |
| WP02 | DER, signataire lié, vérification de démarrage et de fond, borne C-006 | relecture : 22 rejouées (références figées, usage inconnu refusé, `DEVICE_KEYS_RUNTIME` non exporté, assertion d'architecture perdue : aucune) ; fuzz de 12 000 signatures et 200 000 mutations sans forme non canonique ; cycle 2 : mutations A3, A4, M20, M21 tuées, ordre `n` de P-256 (constante exacte, `n-1` accepté, `n` refusé) par 4 mutations |
| WP03 | Autorité réelle, émission, faisceau en TLS, échéance, 503 | note : vérification locale, `csr.verify`, garde `device-ca`, autorité active expirée, `ca` du TLS, `BasicConstraints`, `notBefore`, traduction 503 ; cycle 2 : M17 (faisceau entier pour l'échéance) et variante « retirée seule » tuées par le service, mutation `ca = active` tuée par le TLS mutuel réel |
| WP04 | Signataire des jetons, multi-`kid`, `tag-keys` | note : vérification avant remise (2 rouges), `kid` inconnu (4), traduction 503 (3), cache des clés (1) ; relecture : 14 rejouées, toutes détectées sauf « liste des algorithmes élargie » (masquée par le type de clé, OP-N216) |
| WP05 | Contrat 503 | note : retrait du 503 du renouvellement, un caractère de la description d'enrôlement, 503 sur `getDeviceConfig` (rouge), entrée de base retirée (`check.mjs` sort 2) ; relecture : description altérée (2 rouges), entrée de base retirée (refus) |
| WP06 | Essais, garde, bornes, rotation | note : M1 à M9 ; relecture cycle 1 : 19 rejouées ; cycle 2 : liste fermée des importeurs de `device-token-signing.module`, contrôle `tag-keys` rouge, inatteignabilité par import `from`, refus de production à l'exécution |
| WP07 | Commande `device-keys` | note : `d` dans le JWKS, refus de production, signataire d'une autre référence, validité, désactivation, liste d'exemption, import depuis une racine, fabrique en plus : toutes rouges ; relecture : 12 mutations sur 14 tuées ; survivantes : import pour effet (A1) et `import()` dynamique (A7), limite antérieure de la borne (OP-N214) |
| WP08 | Consignation | 14 mutations de la garde (ci-dessus, cycles 1 et 2) |

## Par exigence

| Exigence | Lot | Test | Commande | Résultat |
|---|---|---|---|---|
| FR-001 (autorité réelle dans KMS) | WP03 | `api/unit/device-ca/kms-device-ca.spec.ts`, `api/integration/devices/enrollment-kms.spec.ts` | `npx jest test/unit/device-ca test/integration/devices/enrollment-kms.spec.ts` | verts (relancé) ; certificat vérifié contre l'autorité active seule ; **non prouvé contre un vrai KMS** |
| FR-002 (règles d'émission inchangées) | WP03 | `api/unit/device-ca/issue-equivalence.spec.ts`, `kms-device-ca.spec.ts` (« un CSR refusé n'appelle jamais KMS (FR-002) ») | `npx jest test/unit/device-ca` | verts (relancé) ; comparaison champ par champ de l'ancienne et de la nouvelle voie |
| FR-003 (signataire réel, DER vers `r\|\|s`) | WP02, WP04 | `api/unit/device-keys/ecdsa-der.spec.ts`, `api/unit/device-tokens/kms-token-signer.spec.ts` | `npx jest test/unit/device-keys test/unit/device-tokens` | verts (relancé) ; `r` ou `s` courts, DER non canonique et `r`, `s` ≥ n refusés ; vérifié par `jose` |
| FR-004 (vérification locale) | WP04 | `api/unit/device-tokens/verification-keys.spec.ts` | `npx jest test/unit/device-tokens` | verts (relancé) ; `kid` inconnu refusé avant la cryptographie, `tag-keys` sans signataire ni droit KMS |
| FR-005 (concordance au démarrage) | WP01, WP02 | `api/unit/device-keys/key-check.spec.ts`, `device-signing-keys.spec.ts` (mode `real`), `public-keys.spec.ts` | `npx jest test/unit/device-keys` | verts (relancé) ; clé absente, désactivée, discordante : démarrage refusé en nommant le réglage ; **non prouvé contre un vrai KMS** (OP-N206) |
| FR-006 (recouvrement des autorités) | WP01, WP03, WP06 | `api/unit/device-ca/mtls-bundle.spec.ts`, `api/integration/devices/rotation.spec.ts` (cas 1 et 4), `public-keys.spec.ts` | `npx jest test/unit/device-ca test/integration/devices/rotation.spec.ts` | verts (relancé) ; poignée de main TLS réelle : active et retirée acceptées, hors faisceau refusée |
| FR-007 (recouvrement des clés de jetons) | WP04, WP06 | `verification-keys.spec.ts` (« recouvrement de clés »), `rotation.spec.ts` (cas 2), `token-refresh-kms.spec.ts` (« rotation ») | `npx jest test/unit/device-tokens test/integration/devices` | verts (relancé) |
| FR-008 (une seule clé active) | WP01, WP03, WP06 | `public-keys.spec.ts`, `kms-device-ca.spec.ts` (« refuse un faisceau sans exactement une autorité active »), `rotation.spec.ts` (cas 3) | `npx jest test/unit/device-keys test/unit/device-ca test/integration/devices/rotation.spec.ts` | verts (relancé) ; une clé retirée posée en active est refusée au démarrage |
| FR-009 (échec propre) | WP02, WP03, WP04 | `api/integration/devices/enrollment-kms.spec.ts`, `token-refresh-kms.spec.ts`, `device-signing-keys.spec.ts` (délai) | `npx jest test/integration/devices test/unit/device-keys` | verts (relancé) ; 503 avec `Retry-After`, code d'enrôlement et jeton de renouvellement non consommés, nonce consommé, aucun refus audité ni révocation sur un 503 |
| FR-010 (commandes d'essai) | WP06 | `api/unit/external-services/trial/device-keys-trial.spec.ts`, `trial.spec.ts` | `npx jest test/unit/external-services/trial` | verts (relancé) ; compte rendu sans secret, repères tronqués à 16 caractères, clés de test désactivées, refus en production ; **aucun essai réel** |
| FR-011 (garde de production par service) | WP03, WP04, WP06 | `production-guard.spec.ts`, `device-latency.spec.ts`, `kms-device-ca.spec.ts` (« createDeviceCa : modes et garde »), `verification-keys.spec.ts` (garde du signataire), `processes.spec.ts` | `npx jest test/unit/production-guard.spec.ts test/unit/device-ca test/unit/device-tokens test/integration/end-to-end/device-latency.spec.ts` | verts (relancé) ; faux refusé (`FakeInProductionError`), réel non listé refusé (`UntriedInProductionError`), liste vide ; limites : OP-N214 (4), OP-N216 |
| FR-012 (échéance bornée par l'autorité) | WP03 | `kms-device-ca.spec.ts` (« autorité active expirée », « échéance au-delà de l'autorité active »), `enrollment-kms.spec.ts` (« FR-012 par le service »), `enrollment-not-after.spec.ts` | `npx jest test/unit/device-ca test/integration/devices/enrollment-kms.spec.ts test/unit/enrollment-not-after.spec.ts` | verts (relancé) ; bornée par l'autorité **active**, jamais par une retirée (cycle 2 de WP03) |
| FR-013 (création des clés par l'administration) | WP07 | `api/unit/cli/device-keys.spec.ts` | `npx jest test/unit/cli/device-keys.spec.ts` | verts (relancé) ; **non essayé contre AWS** ; course de deux exécutions : OP-N215 (8) |
| FR-014 (consignation de l'écart C-006) | WP08 | `consignation.spec.ts` (bloc 12b-2), `architecture.spec.ts`, `device-signing-keys.spec.ts`, `public-process-ports.spec.ts` | `npx jest test/integration/invariants-cloture/consignation.spec.ts test/unit/architecture.spec.ts test/unit/device-keys` | verts (relancé) ; OP-N213, ADR-241, mutations ci-dessus |
| NFR-001 (aucun réseau en test) | tous | `api/support/no-external-network.ts` (enregistré dans `jest.config.cjs`) | toute suite Jest | aucune suite n'a échoué par la garde ; faux serveur KMS local ; **limite** : contournable par `lookup` (OP-N207) |
| NFR-002 (coût de la vérification) | WP04 | `verification-keys.spec.ts` (« NFR-002 : médiane du réel moins médiane du faux : moins de 1 ms sur 1 000 vérifications ») | `npx jest test/unit/device-tokens` | vert (relancé) ; note WP04 : 0,28 ms contre 0,26 ms |
| NFR-003 (délai d'enrôlement) | WP03 | `enrollment-kms.spec.ts` (« NFR-003 : KMS à 50 ms, p95 < 1 s ») | `npx jest test/integration/devices/enrollment-kms.spec.ts` | vert (relancé, hors `SKIP_LATENCY`) |
| NFR-004 (limite de temps KMS) | WP02 | `device-signing-keys.spec.ts` (« KMS muet : DeviceKeysUnavailableError à timeoutMs, minuteur annulé »), `enrollment-kms.spec.ts` (« KMS plus lent que le délai ») | `npx jest test/unit/device-keys test/integration/devices/enrollment-kms.spec.ts` | verts (relancé) |
| NFR-005 (rien de secret dans les journaux) | WP02, WP04, WP06, WP07 | `key-check.spec.ts` (« aucune référence ni clé publique dans les lignes de journal »), `kms-token-signer.spec.ts` (« ni claims, ni signature, ni référence de clé dans les messages d'erreur »), `device-keys-trial.spec.ts`, `cli/device-keys.spec.ts` (« aucune clé privée écrite ») | `npx jest test/unit` (fichiers cités) | verts (relancé) |
| C-001 (contrat stable) | WP05 | `api/unit/contracts/device-keys-503.spec.ts`, `contract-additions-9b.spec.ts`, `receive-psp-webhook-12b1.spec.ts` ; `check.mjs` | `node tools/contract-stability/check.mjs` | 317 admises, 0 refusée ; 9 lignes ajoutées à `openapi.yaml`, rien d'autre ; Dart inchangé (note WP05) ; limite de la garde : voir plus bas |
| C-002 (clés jamais hors de KMS) | WP01, WP07 | `cli/device-keys.spec.ts` (« aucune clé privée écrite (C-002) »), `public-keys.spec.ts` (refus de `PRIVATE KEY` et des champs privés du JWK) | `grep` de la section « Relancé par WP08 » ; `npx jest test/unit/cli test/unit/device-keys` | verts (relancé) ; aucune clé privée dans le code ni les documents ; limite : refus limité aux formes connues (OP-N215, 7) |
| C-003 (réutiliser l'adaptateur KMS de la 12b-1) | WP02 | `device-signing-keys.spec.ts` (« adaptateur réel sur un faux serveur local : signature vérifiable, aucune autre opération ») | `npx jest test/unit/device-keys` | vert (relancé) ; aucune dépendance ajoutée (`package.json` : seul le script `device-keys`) |
| C-004 (aucun faux en production) | WP06 | `production-guard.spec.ts`, `device-latency.spec.ts`, `processes.spec.ts` (refus conservés, causes exactes) | `npx jest test/unit/production-guard.spec.ts test/integration/end-to-end/device-latency.spec.ts test/unit/processes.spec.ts` | verts (relancé) ; `PRODUCTION_ENABLED_SERVICES` vide ; limites : OP-N216 (WP06) |
| C-005 (hors périmètre) | WP08 | `git diff --stat main -- apps/gateway packages/ledger-sql` | voir « Relancé par WP08 » | vide ; passerelle, OIDC, argent non touchés |
| C-006 (écart du processus public) | WP02, WP06, WP07 | `architecture.spec.ts` (borne et liste fermée), `device-signing-keys.spec.ts`, `public-process-ports.spec.ts` | `npx jest test/unit/architecture.spec.ts test/unit/device-keys` | verts (relancé) ; mutations : voir « Résultats par lot » (WP02, WP06, WP07) et OP-N214 pour ce qu'elles ne voient pas |
| C-007 (révocation inchangée) | tous | `git diff --stat main -- apps/api/src` (aucune liste de révocation, aucun OCSP) ; `enrollment.spec.ts`, `refresh.spec.ts` (suites existantes) | `npx jest test/integration/devices` | verts (relancé) ; statut du terminal et empreinte en base, inchangés |
| SC-001 (public et `tag-keys` démarrent avec le réel levé, refus sinon) | WP06 | `production-guard.spec.ts`, `verification-keys.spec.ts` (« production + real + service listé : démarre »), `device-latency.spec.ts`, `processes.spec.ts` | `npx jest test/unit/production-guard.spec.ts test/unit/device-tokens test/integration/end-to-end/device-latency.spec.ts test/unit/processes.spec.ts` | verts (relancé) ; **« levé » prouvé par simulation de la liste** (`jest.mock`, local au fichier) : la liste réelle est vide, aucun essai réel |
| SC-002 (certificats et jetons vérifiés avec les seules clés publiques, forgés refusés) | WP03, WP04 | `kms-device-ca.spec.ts`, `kms-token-signer.spec.ts`, `verification-keys.spec.ts` | `npx jest test/unit/device-ca test/unit/device-tokens` | verts (relancé) |
| SC-003 (rotation sans réenrôlement) | WP06 | `integration/devices/rotation.spec.ts` (cas 1 à 4) | `npx jest test/integration/devices/rotation.spec.ts` | verts (relancé) ; API `real` contre faux serveur KMS HTTP |
| SC-004 (aucune clé privée hors de KMS) | WP01, WP07 | voir C-002 | voir C-002 | idem C-002 ; **non vérifié sur les fichiers de réglage de production** (aucun n'existe encore) |
| SC-005 (OP-N73 levé côté code, C-006 consigné) | WP08 | `consignation.spec.ts` (bloc 12b-2) | `npx jest test/integration/invariants-cloture/consignation.spec.ts` | vert (relancé) ; OP-N73 « levé côté code, en attente de l'essai réel » ; OP-N213, ADR-241, test de borne cité |

## Limite de `check-baseline-decision.mjs` (antérieure à la mission)

Le script accepte n'importe quelle ligne `Décision du porteur : <date> ADR-<n>` présente dans
`DECISIONS_ADR.md` (première occurrence), même si elle n'a aucun rapport avec le changement du
contrat : la ligne d'ADR-237 le satisfaisait déjà. Il ne prouve donc pas D5. La trace voulue est la
ligne `Décision du porteur : 30/11/2026 ADR-241` (ligne 3779 de `DECISIONS_ADR.md`, aussi dans le
commit de WP05 `9f8a5071`), gardée par `consignation.spec.ts`. Le `_comment` de
`contract-baseline.json` cite bien ADR-241. La limite n'est pas corrigée ici.

## Points soumis au porteur (rien n'est décidé à sa place)

Les points 1 et 2 sont **décidés par le porteur le 01/12/2026** (cycle 2 de WP08) ; ils restent
listés pour la traçabilité.

1. **OP-N213 (écart C-006)** : ne bloque pas la production ; réexamen à l'audit de sécurité externe
   (SPEC §13.6, mission 13).
2. **OP-N214 à OP-N217** : OP-N214, OP-N215 et OP-N216 ne bloquent pas, mission 13 (OP-N215 point
   (2), `AccessDenied` et limitation de débit qui dégradent : accepté, test à écrire en mission
   13). **OP-N217 (clé retirée parce que compromise, sans borne codée, sorti d'OP-N215 (6)) bloque
   la production** : mission 13, condition de levée : borne codée, ou procédure de retrait
   (`quickstart.md`, « Clé compromise ») testée en recette. Test de borne existant : `public-keys.spec.ts`
   (« 5 entrées : refus », « 5 clés : refus ») et `rotation.spec.ts` (cas 3 et 4) ; aucun ne borne
   la durée.
3. **Décision A** : seule `cli/device-keys.ts` utilise l'exemption ; `device-keys-trial.ts`, nommé
   par la décision, n'en a pas eu besoin. Confirmer que la liste reste à une entrée.
4. **Essais réels** de `device-ca` et de `device-token-signer` sur un compte AWS de test (porteur),
   puis la PR relue qui les ajoute à `PRODUCTION_ENABLED_SERVICES` ; retrait d'OP-N73 à ce moment.
5. **Choix de la région** (OP-N11, `eu-west-3` provisoire) et **politique IAM** (`kms:Sign` et
   `kms:GetPublicKey` du public sur les seuls ARN des deux clés ; aucun droit de `tag-keys`).
6. **Numérotation** (décidée par le porteur le 01/12/2026) : ADR-241 et ADR-242 gardés ; les ADR
   de la SPEC 2.0 (PR #31, brouillon, ADR-233 à ADR-296) se décalent ensuite (prévus en ADR-243 à
   ADR-306).
7. **Divergences d'artefacts de la mission : constat périmé.** Le constat du cycle 1 sur
   `quickstart.md` (`--out` pour `create-token-key`) et sur `contracts/configuration.md`
   (`DEVICE_CA_VALIDITY_DAYS`) ne vaut plus : ces fichiers sont justes (relecture du 01/12/2026), et
   `quickstart.md` dit maintenant aussi « une seule personne à la fois ».

## Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`)

L'agent qui a écrit le code ne vaut pas relecture indépendante.

**Clés et cryptographie**

- `apps/api/src/device-keys/ecdsa-der.ts`, `device-signing-keys.ts`, `key-check.ts`,
  `public-keys.ts`, `device-keys.module.ts`
- `apps/api/src/device-ca/device-ca.port.ts`, `kms-device-ca.ts`, `device-ca.module.ts`
- `apps/api/src/device-tokens/kms-token-signer.ts`, `device-token.service.ts`,
  `device-token-signing.module.ts`
- `apps/api/src/kms/kms.module.ts`
- `apps/api/src/cli/device-keys.ts`
- `deviceKeysSettings` de `apps/api/src/config/config.ts`

**Bornes de sécurité**

- `apps/api/test/unit/architecture.spec.ts` (borne C-006 et liste fermée d'exemption)
- `apps/api/src/external-services/trial/device-keys-trial.ts`, `apps/api/src/processes/bootstrap.ts`
- `apps/api/test/integration/devices/rotation.spec.ts`,
  `apps/api/test/unit/device-keys/public-process-ports.spec.ts`
- les trois suites de refus retouchées : `apps/api/test/unit/processes.spec.ts`,
  `apps/api/test/integration/devices/enrollment.spec.ts`,
  `apps/api/test/integration/end-to-end/device-latency.spec.ts`
- `apps/api/src/devices/enrollment/enrollment.service.ts`,
  `apps/api/src/devices/tokens/refresh.service.ts`

**Contrat**

- `tools/contract-stability/contract-baseline.json`, `packages/contracts/openapi.yaml` (neuf lignes)
- `apps/api/test/unit/contracts/contract-additions-9b.spec.ts`, `receive-psp-webhook-12b1.spec.ts`,
  `tools/contract-stability/check.test.mjs`

**Documents**

- `docs/POINTS_OUVERTS.md` §17, `docs/DECISIONS_ADR.md` ADR-241 et ADR-242, politique IAM de
  `docs/SERVICES-EXTERNES.md` §2.3.

## Ce qui n'est pas prouvé

- Tout comportement du vrai KMS (`GetPublicKey` sur une clé réelle, délai de disponibilité d'une clé
  créée, forme de l'erreur `AccessDenied`) : aucun essai contre AWS.
- Les comptes rendus `docs/essais/device-ca.json` et `docs/essais/device-token-signer.json`
  n'existent pas.
- La politique IAM n'a pas été appliquée ni relue par une personne.
- Les limites d'OP-N214 à OP-N217 (import pour effet, `import()` dynamique, accès calculé par
  chaîne, course de `create-token-key`, `DEVICE_CA_GUARD` sur le graphe public) n'ont pas de test.
