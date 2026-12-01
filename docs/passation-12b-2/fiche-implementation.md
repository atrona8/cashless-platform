# Fiche commune — implémentation et relecture des lots (mission 12b-2)

- **Dépôt** : `/Users/xaamga/Documents/omar_sylla_work/cashless/cashless-platform` (`<R>`).
- **Mission** : `autorite-terminaux-kms-01M8NZVS` (`<M>` = `<R>/kitty-specs/<mission>`).
- **Branche** : planification et fusion sur `feat/autorite-terminaux-kms`.

Ne relis pas CLAUDE.md, README ni la SPECIFICATION en entier : l'essentiel est ici. **Toute commande `spec-kitty` se
lance avec `LC_ALL=C LANG=C`**.

## Démarrer

1. Lance la commande du lot :
   ```
   cd <R>
   LC_ALL=C LANG=C spec-kitty agent action implement WPxx --agent claude --mission autorite-terminaux-kms-01M8NZVS
   ```
   Pour une relecture, c'est `… action review WPxx …`. La commande affiche le prompt du lot : c'est la source du lot.
   Lis aussi `<M>/interfaces.md`, qui fait foi sur les noms.
   **Prends le lot (claim) avant ton premier commit** : un commit fait avant n'est pas attribuable.
2. Travaille **uniquement** dans le worktree de la lane (`<R>/.worktrees/autorite-terminaux-kms-01M8NZVS-lane-x`).
   Fais `cd <lane> || exit 1` avant toute commande. Écrire dans le checkout principal est une faute grave.
3. Si ta lane dépend d'autres lanes, lance d'abord `bash <R>/docs/passation-12b-2/scripts/merge-deps.sh <lettre>`.
4. Si `node_modules/@cashless/{api,contracts,ledger-sql,shared-rules}` manque dans la lane :
   - `mkdir -p node_modules/@cashless` ;
   - puis crée les liens `ln -s ../../apps/api` et `../../packages/{shared-rules,contracts,ledger-sql}`.

## Ce que fait la mission

- **Deux adaptateurs réels** remplacent les faux de l'autorité des terminaux (`DeviceCaPort`) et du signataire des
  jetons d'appareil (`TokenSignerPort`), qui sont refusés en production (OP-N73). Leurs clés P-256 vivent dans AWS
  KMS, et on réutilise `AwsKms` de la 12b-1.
- **Signataire lié** : le processus public ne reçoit qu'un signataire lié aux deux seules clés configurées (écart
  C-006, accepté par le porteur).
- **Clés publiques** : elles viennent de la configuration (faisceau d'autorités, JWKS). La vérification est locale.
- **Recouvrement** : une seule clé active par usage ; les clés retirées restent acceptées.
- **Démarrage dégradé** si KMS est injoignable (D4).
- **Contrat** : `503 SERVICE_UNAVAILABLE` est ajouté à `enrollDevice` et `refreshDeviceToken` (D5, WP05 seul).
- **Garde de production** : les services `device-ca` et `device-token-signer` restent hors de
  `PRODUCTION_ENABLED_SERVICES`, qui est vide.

## Règles du projet (résumé obligatoire)

- **Sécurité (règle 1)** : tout écart qui affaiblit la sécurité est soumis au porteur **avant d'être codé**. Cela
  couvre un droit plus large, un contrôle retiré, un secret plus exposé ou un faux gardé. Décris-le dans ton compte
  rendu (risque, options), ne le code pas, et continue le reste. Un renforcement se fait, puis se signale.
- **C-006** : c'est le seul élargissement accepté. Le processus public signe avec les seules clés configurées, par
  `DeviceSigningKeys`. Tout autre accès à KMS depuis le public est une faute bloquante.
- **Aucune clé privée** hors KMS : rien dans le code, l'environnement, un fichier, un journal ou un compte rendu. En
  test, les clés privées vivent dans `FakeKms` ou en mémoire.
- **Aucun faux en production** (règle 2). Les tests de refus existants restent verts sans changement d'attente.
- **Aucune migration**, aucun `.sql` modifié, aucun `GRANT`. **Aucune dépendance nouvelle** : on utilise `jose`,
  `@peculiar/x509`, `@peculiar/asn1-x509`, `@peculiar/asn1-schema` et `@aws-sdk/client-kms`, déjà présents.
- **Sources** : tests exécutables > `openapi.yaml` > SPECIFICATION > PRD. Dans la mission, `interfaces.md` fait foi.
- **Fichiers** : seulement les `owned_files` du lot, plus les retouches de compilation nommées dans la note de lane.
  Lignes de 100 caractères au plus.
- **Chaque contrôle ajouté a une mutation vérifiée** : retire-le, constate l'échec du test, remets-le, et note la
  mutation.
- **Tests sans réseau** : `FakeKms`, ou le faux serveur `test/support/fake-servers/kms.ts`. Jamais AWS.

## Base de données (Docker, partagée)

- **Serveur** : `PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres`. **`cashless_test` est réservée à l'orchestrateur.**
  Chaque lot utilise sa propre base, `cashless_wpXX`. Avant tout test, vérifie que `docker ps` montre
  `cashless-platform-pg17` ; sinon, arrête-toi.
- **Remise à zéro**, depuis la lane : `PGDATABASE=cashless_wpXX bash packages/ledger-sql/scripts/reset-db.sh`.
- **Jest**, depuis `apps/api` de la lane, **dans le même appel Bash** :
  1. `export PGDATABASE=cashless_wpXX; source ../../tools/dev-db/env.sh; env | grep DATABASE_URL` : **toutes** les
     URL doivent viser ta base ;
  2. puis `SKIP_LATENCY=1 npx jest <chemin> --runInBand --forceExit`.
- **Interdits** : jamais de batterie complète, jamais de test en tâche de fond. Ne touche jamais à l'**API partagée du
  porteur** (ngrok, `exports/cashless-api`). Aucun `pkill`.
- **Instabilités connues** : `claim-code-order.spec.ts`, `auth-keys.spec.ts`, `transverse/migrate-lock.spec.ts`,
  `vendor-pin-bounds.spec.ts`.

## Fin d'implémentation

1. Lance `npx eslint <tes fichiers>`, `npx prettier --check <tes fichiers>` et
   `npx tsc --noEmit -p apps/api/tsconfig.json`.
2. Dans la lane : `git add <tes fichiers>`, puis `git commit -m "feat(WPxx): …"`. Termine le message par
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Jamais de push.
3. Lance `LC_ALL=C LANG=C spec-kitty agent tasks mark-status <Txxx…> --status done --mission autorite-terminaux-kms-01M8NZVS`.
4. Lance `bash <R>/docs/passation-12b-2/scripts/align-lane.sh <lettre>` avant `move-task`. Si la garde `kitty-specs`
   bloque : **pas de `--force`**, signale-le.
5. Lance `LC_ALL=C LANG=C spec-kitty agent tasks move-task WPxx --to for_review --mission autorite-terminaux-kms-01M8NZVS
   --note "…"`. La note dit : retouches hors carte, écarts, mutations.
6. Écris un compte rendu final de 25 lignes au plus :
   - commits et fichiers ;
   - retouches hors carte ;
   - écarts, en disant s'ils renforcent ou affaiblissent la sécurité ;
   - points soumis au porteur ;
   - fichiers à faire relire par une personne ;
   - preuves.

## Relecture (agent distinct de l'implémenteur)

- **Tente de casser** :
  - signer avec une référence non configurée ;
  - atteindre `SIGN_PORT` ou `KMS_PROVIDER` depuis le public ;
  - un DER non canonique ou trop long accepté ;
  - un jeton ou un certificat remis sans vérification ;
  - une règle d'émission changée (sujet, extensions, série, `notBefore`) ;
  - une échéance qui dépasse l'autorité active ;
  - un `kid` inconnu vérifié cryptographiquement au lieu d'être refusé avant ;
  - une clé retirée qui signe ;
  - deux clés actives acceptées ;
  - une clé privée dans un fichier acceptée ;
  - un code d'enrôlement ou un jeton de renouvellement consommé sur un échec KMS ;
  - un faux ou un réel non levé qui démarre en production ;
  - un secret dans un journal ;
  - un appel réseau réel en test.
- **Gardes transverses à relancer** : `test/unit/architecture.spec.ts`, `test/unit/production-guard.spec.ts`,
  `test/unit/device-ca.spec.ts`, `test/unit/device-token.spec.ts`, `test/integration/devices/`.
- **Verdict** : `… move-task WPxx --to approved --note "…"`, ou `--to planned --review-feedback-file <fichier>`. Pas de
  `--force`. Compte rendu final de 20 lignes au plus.

## Consignes issues de l'analyse et des relectures

(Complété par l'orchestrateur au fil de la mission.)
- **Analyse (30/11/2026, verdict `ready`, `755554fe`)** :
  - **WP02 (U1)** : dans `architecture.spec.ts`, le test « l'API publique n'atteint aucun fichier du service de clés
    qui donne un port » (l. ~160-173) ne s'assouplit que pour **trois fichiers exactement** : `kms/kms.module.ts`,
    `kms/kms.ports.ts` et `kms/fake-kms.ts`, et seulement parce qu'ils sont atteints par
    `device-keys/device-keys.module.ts` (une mutation le prouve). Aucun fichier hors de `kms/` atteint par le public
    ne nomme `KmsModule` ni un jeton de port, `SIGN_PORT` compris : `device-keys/` utilise le **type** `SignPort`,
    jamais le jeton. Le test « le droit de signer n'est atteignable que depuis snapshot-signer » (l. ~208) **ne
    change pas** et reste vert.
  - **WP06 (I1)** : tu ne touches pas `architecture.spec.ts` (il est à WP02). T026 = `public-process-ports.spec.ts`
    seul. Les étapes du corps de ton prompt qui réécrivent le test (b) sont caduques.
  - **Tous (U2)** : le mode dégradé (D4) se juge sur la machine d'états de `<M>/data-model.md` : `UNVERIFIED` au
    démarrage si KMS est injoignable ; `MISMATCH` en fond ; 503 et alarme hors de `READY` ; refus de démarrer sur une
    clé absente, désactivée, d'un autre type ou discordante.
- **Mutations : au premier plan seulement** (incident WP01, 30/11/2026 : un script en arrière-plan bloqué a laissé un
  contrôle à `if (false)` dans la lane). Sauvegarde du fichier, jest borné à 120 s, `cmp` après rétablissement,
  `git status --short` vide avant tout commit et à la fin.
- **WP03 (relecture de WP01, approuvé le 30/11/2026)** : `readAuthorityBundle` accepte une autorité **expirée**. Prouve
  par un test qu'une autorité active expirée n'émet aucun certificat (échéance bornée, FR-012).
- **WP08** : fichiers à faire relire par une personne, en plus : `device-keys/public-keys.ts`, `deviceKeysSettings`
  de `config/config.ts`, `contract-additions-9b.spec.ts`, `receive-psp-webhook-12b1.spec.ts`, `check.test.mjs`.
  Limite à consigner : refus des clés privées dans les fichiers limité aux formes connues. Mutation B64URL_32 de
  `public-keys.ts` survivante selon l'implémenteur, **non confirmée** par le relecteur.
- **WP02 (relecture du 30/11/2026, rouvert pour un cycle 2 de preuves)**. Pour **WP03 et WP04** : importer
  `DeviceKeysModule` et les types de `device-signing-keys.ts`, jamais `kms.module` ; garde de production dans les
  fabriques, avant `onModuleInit` ; vérification locale du certificat (WP03) et du jeton (WP04) avant remise. En test
  `real`, le signataire naît `UNVERIFIED` : poser `parts.state.status='READY'`. `architecture.spec.ts` reste à WP02.
  **WP04** : `tag-keys` n'atteint de `device-keys/` que `public-keys.ts`.
- **WP08, à consigner** : `TAG_JOB_POLL_SECONDS=0` rend le 503 définitif après un démarrage sans KMS (échec sûr) ;
  `AccessDenied` et limitation de débit dégradent (503, alarme 12) au lieu de refuser le démarrage ; clé refusée par KMS
  en fond : 500 et alarme 12 ; région `eu-west-3` par défaut si `config.aws` manque. À relire par une personne :
  `device-signing-keys.ts`, `kms.module.ts`, `ecdsa-der.ts`, `key-check.ts`, `device-keys.module.ts`, `architecture.spec.ts`.
- **WP02 approuvé (cycle 2, 30/11/2026)**. **WP03 et WP04** : aucun fichier de `src/` ne nomme `createDeviceKeysParts`,
  `createDeviceSigningKeys`, `buildDeviceKeysRuntime`, `createDeviceSigningKms` ni `bindDeviceSigningKeys` ; injecter
  `DEVICE_SIGNING_KEYS`. Les tests, eux, peuvent les importer. **WP06 et WP07** : ne démarrent pas avant la décision du
  porteur sur l'exemption (ou non) de `cli/device-keys.ts` et de l'essai. **WP08** : limite résiduelle de la borne (accès
  calculé par chaîne, `require(...)['create'+'…']`, non vu).
- **WP06 (livraison de WP04, 30/11/2026)** : deux suites hors carte sont rouges une fois WP02 à WP04 réunis, parce que
  la cause du refus en production a changé (le refus reste) :
  - `test/integration/…/processes.spec.ts` (3 cas : API publique, clés de bracelet, cause du refus) : en production,
    `tag-keys` lit le JWKS au chemin fictif de `DEVICE_PRODUCTION` et refuse en `DeviceKeysConfigError` au lieu de
    `FakeInProductionError` ;
  - `enrollment.spec.ts`, cas « faux d'attestation en production » : `DeviceKeysModule` refuse d'abord faute de
    `DEVICE_CA_KEY_REF`.
  **Retouches hors carte autorisées à WP06**, à nommer dans la note de lane : ces deux suites et
  `test/support/tls.ts`. Règle : **garder l'intention de chaque test**. Le refus testé doit rester celui que le test
  nomme (fournir des gabarits réels de faisceau, JWKS et références pour que la cause visée soit atteinte), et non
  accepter « une erreur quelconque ». Ajouter un cas qui prouve que `tag-keys` refuse encore en production un faux
  qu'il porte (attestation, KMS des bracelets), puisqu'il ne porte plus de faux signataire.
- **Décision du porteur (30/11/2026, option A) : exemptions nommées de la borne C-006 pour les commandes hors
  processus.** Les commandes qui doivent signer hors du processus public peuvent nommer une fabrique de signataire,
  par une **liste fermée** dans `architecture.spec.ts`, sous trois conditions testées : (1) le fichier n'est atteint par
  **aucune racine de processus** (`ROOTS`) ; (2) la commande refuse de tourner si `NODE_ENV=production` ; (3) elle ne
  signe qu'avec la clé qu'elle vient de créer (WP07) ou les clés configurées (WP06).
  - **WP07** : ajoute `cli/device-keys.ts` à la liste (retouche hors carte nommée d'`architecture.spec.ts`), avec les
    trois tests et une mutation (fichier retiré de la liste → rouge ; fichier atteint depuis une racine → rouge).
  - **WP06** : essaie d'abord sans exemption (essai par un contexte Nest qui injecte `DEVICE_SIGNING_KEYS`, sans nommer
    de fabrique). Seulement si c'est impossible, ajoute `external-services/trial/device-keys-trial.ts` à la même liste,
    aux mêmes conditions, et dis pourquoi dans la note de lane. Les deux lots touchent la même liste : l'orchestrateur
    résout le conflit de fusion (union des deux entrées).
  - **WP08** : ADR-241 (ou numéro corrigé, voir la SPEC 2.0) consigne cette décision ; OP-N213 cite la liste fermée ;
    risque : deux commandes de plus savent signer, pour qui a les droits AWS et le code.
- **Fichiers temporaires (incident du 30/11/2026, relectures parallèles de WP03 et WP04)** : chaque agent écrit ses
  scripts et sauvegardes **dans un sous-dossier à son nom** du scratchpad (`<scratchpad>/wpXX-implementation/` ou
  `wpXX-relecture/`), jamais à sa racine ; avant chaque mutation, `cmp` de la sauvegarde avec `git show HEAD:<chemin>`
  de **sa** lane. Un script d'un autre agent a fait tourner des mutations dans la mauvaise lane.
- **WP04 approuvé (30/11/2026)**. Mineurs pour **WP08** : la liste des algorithmes acceptés n'a pas de test propre (la
  mutation qui l'élargit survit, sans effet : le type de clé est fixé à l'import) ; `jku`, `x5u`, `jwk` de l'en-tête
  ignorés, sans test permanent. **WP06** : `enrollment.spec.ts` a **2** cas rouges (dont « API publique :
  vérificateur dans son graphe »), pas 1 ; `TOKEN_VERIFICATION_KEYS` n'y est pas surchargé.
- **WP03 renvoyé (cycle 1, 30/11/2026)** : la durée d'un certificat de terminal doit être bornée par l'autorité
  **active**, et aucun test ne le distinguait du faisceau (les deux autorités de test avaient la même durée). Pour
  **WP08** : `createDeviceCa` ne passe en réel que si `deviceKeys === 'real'` est posé (absent = faux, refusé en
  production), alors que le signataire des jetons applique « absent = réel en production » ; même refus final, écart de
  forme à consigner.
- **WP07 approuvé (30/11/2026)**. Pour **WP08**, à consigner :
  - **Limite antérieure de la borne d'architecture** : `imports()` ne lit que `from '…'` ; un import pour effet
    (`import '../cli/device-keys'`) ou un `import()` dynamique échappe au graphe d'atteignabilité (mutations A1 et A7
    survivantes). Elle s'ajoute à l'accès calculé par chaîne (relecture de WP02). Proposition : la lever en mission 13.
  - `create-token-key` : deux exécutions simultanées peuvent perdre une entrée du JWKS (clé KMS restée active sans
    entrée) ; une seule personne lance la commande, procédure à écrire dans `quickstart.md` (WP08).
  - À relire par une personne : `cli/device-keys.ts`, ajouts d'`architecture.spec.ts` (exemption de la décision A).
- **WP06 approuvé (30/11/2026)** : essais **sans** exemption de la borne (la décision A ne vise que `cli/device-keys.ts`).
  Pour **WP08**, à consigner : (1) la garde `DEVICE_CA_GUARD` du module est redondante avec celle de la fabrique et
  aucun test permanent ne la prouve sur le graphe public (mutation survivante) ; (2) le dossier temporaire de l'essai
  n'est pas prouvé effacé (matériel public seulement) ; (3) `processes.spec.ts` prouve le refus de l'API publique par un
  autre faux (WhatsApp) ; la cause « signataire des jetons » est prouvée par `device-latency.spec.ts` et
  `production-guard.spec.ts` ; (4) `enrollment.spec.ts` et `device-latency.spec.ts` simulent la liste des services levés
  (`jest.mock`, local au fichier). À relire par une personne : `device-keys-trial.ts`, `rotation.spec.ts`,
  `device-ca.module.ts`, `bootstrap.ts` et les trois suites de refus retouchées.
- **WP08, numérotation** : garde **ADR-241** et **OP-N213** (côté `main`). La SPEC 2.0 (PR #31, brouillon) réutilise
  ADR-233 à 241 avec un autre sens ; la renumérotation sera décidée avec le porteur et son supérieur. Signale ce point
  dans l'ADR et dans la passation, sans renuméroter.
- **Relecteurs, toujours** : relancer aussi les suites de borne des **autres** lots que le diff peut toucher
  (`test/unit/device-tokens/`, `test/unit/device-keys/`, `architecture`, `production-guard`, `processes`). WP06 a été
  approuvé avec `verification-keys.spec.ts` (borne de WP04) rouge ; vu à la fusion dans la lane h, WP06 rouvert.
- **Décisions du porteur (01/12/2026), WP08 cycle 2** : OP-N213 ne bloque pas la production, réexamen à l'audit de la
  mission 13 ; OP-N214 et OP-N216 ne bloquent pas, mission 13 ; OP-N215 ne bloque pas, mission 13 (le point 2,
  `AccessDenied` qui dégrade, est accepté, avec un test à écrire en mission 13), **sauf** son point 6 (clé retirée sans
  borne codée), sorti en **OP-N217 : bloque la production** jusqu'à une borne codée ou une procédure de retrait testée
  en recette (mission 13 ; procédure : `quickstart.md`, « Clé compromise »). Numérotation : ADR-241 et ADR-242 gardés,
  la SPEC 2.0 se décale ensuite (ses ADR 233 à 296 sont prévus en 243 à 306). `quickstart.md` et
  `contracts/configuration.md` sont justes : le constat contraire de `preuves.md` est périmé.
- **Décision du porteur (01/12/2026), écrite dans OP-N216 après la consolidation** (`docs/POINTS_OUVERTS.md` §17, code dans la lane h) : deux
  faiblesses de `consignation.spec.ts` vues à la relecture du cycle 2 de WP08 ; le titre d'ADR-242 raccourci et la
  référence « `rotation.spec.ts` (cas 4) » changée ne font rougir aucun test.
