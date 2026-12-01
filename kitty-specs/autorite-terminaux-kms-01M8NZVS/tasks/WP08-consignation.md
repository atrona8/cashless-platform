---
work_package_id: WP08
title: "Consignation : écart C-006, levée d'OP-N73 côté code, ADR D1 à D5, services, preuves, note aux équipes"
dependencies: [WP05, WP06, WP07]
requirement_refs:
- FR-014
- C-005
- C-007
- SC-005
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
subtasks: [T032, T033, T034]
phase: Phase 4 - Consignation
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: docs/passation-12b-2/
create_intent:
- docs/passation-12b-2/preuves.md
- docs/passation-12b-2/note-equipes.md
- apps/api/test/integration/invariants-cloture/consignation.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- docs/POINTS_OUVERTS.md
- docs/DECISIONS_ADR.md
- docs/SERVICES-EXTERNES.md
- PRD.md
- PROMPTS-A-ENVOYER.md
- docs/passation-12b-2/preuves.md
- docs/passation-12b-2/note-equipes.md
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP08 — Consignation et passation

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`). Lance d'abord `merge-deps.sh` : tu documentes ce que les lots WP01 à
WP07 ont réellement livré.

- `<M>/spec.md` (FR-014, C-001 à C-007, SC-005), `<M>/plan.md` (D1 à D5, `Complexity Tracking`, IC-07),
  `<M>/research.md` R-07 (tableau A1 à A6), `<M>/quickstart.md`, `<M>/contracts/production-guard.md` ;
- les notes de lane et comptes rendus de relecture de WP01 à WP07 (`<M>/tasks/WP*/`) : **source des faits**, surtout
  les écarts, retouches hors carte et fichiers à faire relire ;
- `docs/POINTS_OUVERTS.md` : tableau d'ensemble (OP-N73 l. 54, OP-N209 l. 188, OP-N199 à OP-N212 l. 178-191),
  fiche `### OP-N73` l. 976-994, §16 « Mission 12b-1 » l. 3396 à la fin (forme d'une section de mission : lots,
  retouches, écarts qui renforcent, limites, fichiers à faire relire, tests de borne) ;
- `docs/DECISIONS_ADR.md` : ADR-119 (l. 131 et 1699), ADR-237 (l. 3701-3727, en-tête et ligne « Décision du porteur »),
  ADR-240 (l. 3761-3771, forme d'un ADR de limites) ; **dernier ADR existant : ADR-240**, dernier OP : **OP-N212** ;
- `docs/SERVICES-EXTERNES.md` § 1 (ligne 3 « AWS KMS »), § 2.3, § 5 ; `PRD.md` §2.11 (l. 307-310) et la liste des
  missions (l. 448) ; `PROMPTS-A-ENVOYER.md` « Mission 12b-2 » (l. 967-995) et « Mission 13 » (l. 997) ;
- modèles : `docs/passation-12b-1/preuves.md` et `note-equipes.md` ; `apps/api/test/integration/invariants-cloture/
  consignation.spec.ts` l. 161-250 (garde de la 12b-1, **à lire, non modifiable ici**).

## Objective

Dette nommée (règle 3) et livrables documentaires : l'écart **C-006** (le processus public détient `kms:Sign` sur les
deux clés de la mission) a son point ouvert, son ADR, son test de borne cité et son report ; OP-N73 est levé **côté
code, en attente de l'essai réel** ; le porteur sait quoi poser, essayer et relire. Aucun code : seulement des
documents.

Dépendances : WP05, WP06, WP07. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP08 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; WP08 dépend d'autres lanes : `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>` d'abord.
`execution_mode: code_change` : tes fichiers sont hors `kitty-specs/`, donc soumis à la garde habituelle.

## Subtasks

### T032 — Points ouverts et ADR (règle 3 : risque, raison, mission qui le lève, condition de levée, test de borne)

**Numéros** : OP-N213 et suivants, **ADR-241** (vérifie encore le dernier numéro au moment d'écrire : la 12b-1 peut avoir
été suivie d'autre chose dans `main`).

1. **OP nouveau pour C-006 (OP-N213)**, fiche dans une **nouvelle §17 « Mission 12b-2 »** de `POINTS_OUVERTS.md`
   (après la §16, même structure) et ligne dans le tableau d'ensemble (colonnes : Bloque le code `Non`, Bloque la
   production : à décider avec le porteur, **ne l'invente pas** : dis « écart accepté par le porteur le 30/11/2026 »
   et propose `Non (écart accepté)` en le signalant), contenant :
   - **Risque** (sans le minimiser, `research.md` A1) : une API publique compromise peut faire signer des certificats
     et des jetons d'appareil tant qu'elle reste compromise, sans pouvoir emporter les clés ; le certificat n'est utile
     que si le terminal existe en base avec cette empreinte, ce qu'une API compromise peut aussi écrire ;
   - **Raison** : un processus de signature dédié a été écarté par le porteur (D3) ;
   - **Droits exacts** : `kms:Sign` et `kms:GetPublicKey` sur les seuls ARN actifs et retirés des deux clés ; le
     processus `tag-keys` n'a aucun droit ; la barrière du code (signataire sans méthode qui prenne une référence) ;
   - **Mission qui le lève** : aucune n'est prévue au plan. **Ne choisis pas** ; écris « à décider par le porteur » et
     liste-le dans « Points soumis au porteur » (T034). Proposition possible, non décisive : réexamen à la mission 13 ;
   - **Condition de levée** : processus de signature dédié (ou HSM) qui retire le droit au public, et suppression du test
     (b) réécrit au profit de l'ancien ;
   - **Test qui échoue si la limite s'élargit** : les noms **réels** livrés (relis-les dans le code fusionné) :
     `apps/api/test/unit/architecture.spec.ts` test (b) réécrit (il échoue si le public atteint KMS autrement que par
     `device-keys/`, ou si un autre processus que `public` et `key-admin` importe `device-keys/`),
     `test/unit/device-keys/device-signing-keys.spec.ts` (aucune référence arbitraire), `public-process-ports.spec.ts`
     (`SIGN_PORT` et `KMS_PROVIDER` absents du public) ; **nomme aussi les mutations** de WP02 et WP06.
   - Autres OP à créer s'ils restent ouverts après les notes de lane (OP-N214…) : démarrage dégradé (D4 : un attaquant
     qui bloque KMS au démarrage empêche l'enrôlement, `research.md` A6) ; clé retirée gardée sans borne codée (A3) ;
     tout écart relevé par les relectures. Un OP chacun, avec test cité ou « absence assumée » dite.
2. **ADR-241** : « Mission 12b-2 : autorité des terminaux et signataire des jetons sur AWS KMS, décisions du porteur du
   30/11/2026 ». Sur le modèle d'ADR-237 : D1 (autorité auto-signée, pas de Private CA, révocation inchangée), D2
   (rotation par recouvrement, une seule clé active), D3 (écart C-006), D4 (démarrage dégradé), D5 (ajout `503`). Renvoie
   à ADR-242 pour les limites si tu en écris un second, sur le modèle d'ADR-240. Statut « Acceptée ». Ne réécris aucune
   ADR passée ; ajoute, en tête de l'ADR-119, la mention « Mise à jour du 30/11/2026 (ADR-241) : levé côté code,
   en attente de l'essai réel » **sans effacer** son texte (même procédé que les lignes 1931, 2062 et 2964 pour l'ADR-237).
3. **Ligne lue par `check-baseline-decision.mjs`, pour D5.** Écris, seule sur sa ligne et dans ADR-241 :
   `Décision du porteur : 30/11/2026 ADR-241` (regex : `Décision du porteur : (aaaa-mm-jj|jj/mm/aaaa) (ADR-<n>)`). **Ce
   que fait la garde** : si `contract-baseline.json` diffère de celui de `main`, elle exige la ligne dans le dernier
   commit qui touche le fichier **ou n'importe où dans `DECISIONS_ADR.md`** (première occurrence). La ligne d'ADR-237 la
   satisfait déjà : la garde ne prouvera donc pas D5 ; **ta ligne est la trace voulue**. Vérifie en lançant
   `node tools/contract-stability/check-baseline-decision.mjs --main-ref main` (code 0) et en prouvant ta ligne par un
   `grep -n` dans `preuves.md`. Le commit de WP05 porte la même ligne dans son message ; vérifie que le numéro d'ADR cité
   par `contract-baseline.json` (`_comment`) est bien **ADR-241** ; sinon, signale-le : ne modifie pas ce fichier (WP05).
4. **OP-N73** (ligne l. 54 et fiche l. 976) : ajoute « **levé côté code par la mission 12b-2 (30/11/2026, ADR-241), en
   attente de l'essai réel** » ; le point n'est retiré qu'après les essais `device-ca` et `device-token-signer` et la PR
   qui ajoute les deux services à `PRODUCTION_ENABLED_SERVICES`. **Sans effacer** le texte d'origine. Même traitement
   dans `DECISIONS_ADR.md` (ADR-119).
5. **OP-N209** (ligne l. 188 et fiche l. 3523) : met à jour — « public et `tag-keys` refusent de démarrer tant que le
   signataire est un faux » reste vrai pour le faux ; ajoute les deux services `device-ca` et `device-token-signer`
   au périmètre de la garde par service, et que le public en production avec l'adaptateur réel non listé échoue avec
   `UntriedInProductionError` nommant le service. **Garde de la 12b-1 à ne pas casser** : `consignation.spec.ts` l. 242
   exige que la ligne d'OP-N209 contienne « `S3SealCopy` » : conserve ce texte.
6. **`tag-keys` démarre en production avec le seul JWKS** : ce n'est pas un faux. Consigne-le dans la fiche d'OP-N209 et
   dans ADR-241, avec la raison (`isFake` absent, aucun signataire construit, aucun droit KMS, vérification locale
   des jetons par `readTokenJwks`). La note de lane de WP04 le confirme ; sinon, écris ce que le code fait réellement.
7. **Écarts qui renforcent la sécurité, faits puis consignés** (modèle §16 « Écarts qui renforcent… ») : relève dans les
   notes de lane ceux de WP01 à WP07 (par exemple le compte rendu d'essai sans empreinte ni `kid`).

### T033 — `SERVICES-EXTERNES.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md`

1. **`SERVICES-EXTERNES.md`** : § 1 ligne 3 et § 2.3 : les deux services **`device-ca`** et **`device-token-signer`**
   (deux, pas un) : état « adaptateur conforme, à essayer » ; réglages posés (`DEVICE_KEYS`, `DEVICE_CA_CERT_FILE`,
   `DEVICE_CA_ACTIVE_CERT_SHA256`, `DEVICE_CA_KEY_REF`, `DEVICE_TOKEN_PUBLIC_KEYS_FILE`, `DEVICE_TOKEN_ACTIVE_KID`,
   `DEVICE_TOKEN_KEY_REF`, `DEVICE_KEYS_KMS_TIMEOUT_MS` ; `contracts/configuration.md`) ; **droits IAM du quickstart §2**
   (`kms:Sign`, `kms:GetPublicKey` sur les ARN des deux clés, actives et retirées ; aucun autre droit KMS ; `tag-keys`
   : aucun ; `kms:CreateKey` et `GetPublicKey` pour la commande `device-keys`) ; commandes
   `npm run device-keys -w @cashless/api -- create-ca|create-token-key` et d'essai
   `npm run essai -w @cashless/api -- device-ca|device-token-signer` ; rotation (quickstart §5). § 5 : passe de six à
   huit services (`device-ca`, `device-token-signer`). Remplace dans l'en-tête et la règle commune « autorité des
   terminaux et signataire des jetons d'appareil » du reste « 12b » par « 12b-2 » **sans effacer** le reste de la liste.
   Aucune valeur de secret, aucun ARN réel.
2. **`PRD.md` §2.11** : la puce « Mission 12b-2 » (l. 307) existe ; complète-la : écart C-006 (OP-N213, ADR-241), démarrage
   dégradé (`503`), contrat (ajout `503`), recouvrement. Mets aussi à jour la liste des missions (l. 448) :
   « 12b-2 … lève OP-N73 côté code ; écart C-006 ». N'efface rien.
3. **`PROMPTS-A-ENVOYER.md`** : dans « Mission 12b-2 » : cases cochées par l'orchestrateur (ne coche rien toi-même, sauf
   si une ligne de statut est vide), ajoute un bloc **« Hérité / limites (ADR-241) »** : C-006 (OP-N213, **mission qui le
   lève : à décider par le porteur**), OP-N73 levé côté code, services à lever (`device-ca`, `device-token-signer`),
   essais réels à faire par le porteur. Dans « Mission 13 » : report des limites qui lui reviennent (si le porteur en
   décide ainsi : sinon, mets « non affecté »). Format de la ligne : celui des blocs « Hérité de la 12b-1 ».
4. **Garde de consignation** : `consignation.spec.ts` (12b-1) n'est pas dans ta carte. Ne le modifie pas ; signale dans la
   note de lane que les nouveaux OP et ADR n'ont **pas** de garde de présence (un test de présence est proposé à
   l'orchestrateur : voir « Points ouverts »).

### T034 — Passation

1. **`docs/passation-12b-2/preuves.md`**, sur le modèle de `passation-12b-1/preuves.md` : tableau
   critère → lot → test → commande → résultat pour FR-001 à FR-014, NFR-001 à NFR-005, C-001 à C-007, SC-001 à SC-005, à
   partir des notes de lane (**relance toi-même les commandes d'un échantillon**, ne recopie pas un résultat). Inclut :
   - C-001 : `git diff --stat main -- packages/contracts/openapi.yaml` et `check.mjs` code 0 ;
   - C-002 / SC-004 : aucune clé privée hors KMS (recherche de `PRIVATE KEY` et de `"d"` dans les fichiers de réglage
     et d'essai ; `device-keys.spec.ts`) ;
   - C-004 / C-005 : `PRODUCTION_ENABLED_SERVICES` vide, aucun fichier de la passerelle touché ;
   - C-006 : les trois tests de borne, avec **leurs mutations** ;
   - **aucune migration, aucun `.sql` modifié** : `git diff --stat main -- packages/ledger-sql` vide ;
   - la ligne `Décision du porteur : 30/11/2026 ADR-241` (`grep -n`).
2. **Liste des fichiers à faire relire par une personne** (règle 4 ; ajoute-la aussi à §17 de `POINTS_OUVERTS.md`) :
   `apps/api/src/device-keys/ecdsa-der.ts`, `device-signing-keys.ts`, `key-check.ts` ;
   `apps/api/src/device-ca/device-ca.port.ts`, `kms-device-ca.ts` ; `apps/api/src/device-tokens/kms-token-signer.ts`,
   `device-token.service.ts` ; `apps/api/src/kms/kms.module.ts` ; `apps/api/src/cli/device-keys.ts` ;
   `apps/api/test/unit/architecture.spec.ts` ; `tools/contract-stability/contract-baseline.json`. Ajoute tout fichier que
   les notes de lane signalent en plus.
3. **Points soumis au porteur** (section dédiée de `preuves.md`) : mission qui lève C-006 ; classement « bloque la
   production » d'OP-N213 ; essais réels de `device-ca` et `device-token-signer` ; PR qui lève les deux services, relue
   par une personne ; choix de la région (OP-N11) ; IAM.
4. **`docs/passation-12b-2/note-equipes.md`** (modèle : `passation-12b-1/note-equipes.md`) :
   - **équipe de l'app terminal (déléguée)** : l'API peut répondre **`503 SERVICE_UNAVAILABLE`** (en-tête `Retry-After`)
     à `enrollDevice` et `refreshDeviceToken` quand les clés de signature sont momentanément indisponibles (KMS
     injoignable ou lent, ou clés en discordance) ; ajout rétrocompatible déclaré dans `openapi.yaml` (D5). **Conduite
     à tenir côté terminal** : réessayer avec un délai croissant ; au renouvellement, le jeton de renouvellement n'est pas
     consommé, mais le nonce l'est (en demander un nouveau, `interfaces.md` §6) ; à l'enrôlement, le code d'enrôlement
     n'est pas consommé. Précise que le texte de la réponse commune parle de « MÊME clé » (imprécision, voir WP05) ;
   - équipes du back-office : rien ne change ;
   - porteur : étapes du `quickstart.md` (créer les clés, poser les réglages, droits IAM, essais, levée, rotation).
   N'écris aucun identifiant réel.

## Definition of Done

- Les trois sous-tâches faites ; fichiers limités aux `owned_files` (aucun code, aucun test) ;
- OP-N213 et ADR-241 présents avec les cinq éléments de la règle 3 (risque, raison, mission qui le lève ou « à décider »,
  condition de levée, test de borne **existant et nommé exactement**) ; chaque test cité existe (`ls`) ;
- OP-N73 et ADR-119 portent « levé côté code, en attente de l'essai réel » sans texte effacé ; OP-N209 mis à jour avec
  `S3SealCopy` conservé ;
- `node tools/contract-stability/check-baseline-decision.mjs --main-ref main` sort 0 ; la ligne du 30/11 existe seule sur
  sa ligne ;
- `npx jest test/integration/invariants-cloture/consignation.spec.ts` encore vert (base `cashless_wp08`) ;
- aucun secret, aucun identifiant AWS réel, aucune valeur d'ARN dans les documents ;
- `npx prettier --check` sur les `.md` modifiés si le dépôt les formate ; sinon, lignes de 100 caractères au plus pour
  les passages nouveaux ;
- note de lane : retouches hors carte, écarts, **points soumis au porteur**, liste des fichiers à faire relire.

## Risks

- Consigner un test de borne qui n'existe pas ou qui s'appelle autrement : relis les noms dans le code fusionné.
- Déclarer OP-N73 « levé » sans la mention « côté code, en attente de l'essai réel » : bloquant en relecture.
- Choisir à la place du porteur la mission qui lève C-006 ou le classement « bloque la production ».
- Effacer du texte d'ADR ou d'OP passés (le registre ne se réécrit pas : on ajoute).

## Reviewer Guidance

À casser : un écart de sécurité sans OP, ADR ou test de borne ; un OP levé sans preuve ; un test cité absent ou nommé de
travers ; la ligne « Décision du porteur : 30/11/2026 » mal formée (la regex exige `ADR-<n>` collé) ; `tag-keys` présenté
comme faux ou, à l'inverse, comme ayant un droit KMS ; un libellé « 12b » qui efface un héritage non livré ; un secret ou
un ARN réel ; la note aux équipes qui ne dit pas ce que le terminal doit faire sur `503` ; la liste de relecture humaine
incomplète (clés, cryptographie, droits).

## Retouches hors carte permises

Seulement les retouches de compilation imposées par un changement de signature d'un lot antérieur (`interfaces.md`
§1), nommées dans la note de lane. Tout autre besoin : signale-le, ne le code pas.

## Points ouverts pour l'orchestrateur

1. **Garde de présence des OP et ADR nouveaux** : `consignation.spec.ts` n'est dans la carte d'aucun lot de la 12b-2 ; à
   étendre (OP-N213…, ADR-241) par l'orchestrateur ou à ajouter à WP08.
2. **Mission qui lève C-006** et **classement « bloque la production »** : décisions du porteur, non prises. Le prompt
   n'en invente aucune.
3. **`check-baseline-decision.mjs`** est satisfait par la ligne d'ADR-237 : il ne prouve pas la décision du 30/11 (voir
   T032 point 3).
4. **`quickstart.md`** (`--out` pour `create-token-key`) et **`contracts/configuration.md`** (`DEVICE_CA_VALIDITY_DAYS`)
   divergent d'`interfaces.md` : à corriger avant que `SERVICES-EXTERNES.md` les cite.

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- Numéros réservés : **OP-N213** (C-006), **ADR-241** (D1 à D5, avec la ligne `Décision du porteur : 30/11/2026 ADR-241`), §17 de `POINTS_OUVERTS.md`.
- OP-N213 est une **proposition à confirmer par le porteur**. Il ne bloque pas la production, car le risque est accepté par D3. Il serait réexaminé à l'audit de sécurité externe (SPEC §13.6, mission 13). Test de borne : `architecture.spec.ts` (b), de WP02, et `public-process-ports.spec.ts`, de WP06.
- `test/integration/invariants-cloture/consignation.spec.ts` est maintenant **à toi**. Ajoute la présence d'OP-N213, d'ADR-241 et de la mention « OP-N73 levé côté code ».
- Note dans la passation la limite antérieure de `check-baseline-decision.mjs` : n'importe quelle ligne de ce format dans `DECISIONS_ADR.md` suffit.
- Consigne que `tag-keys` démarre en production avec le seul JWKS : c'est du matériel public, pas un faux. Mets à jour OP-N209.
