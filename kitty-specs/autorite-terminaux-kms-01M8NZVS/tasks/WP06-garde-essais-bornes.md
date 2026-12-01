---
work_package_id: WP06
title: 'Garde de production, essais et bornes : deux services, test de borne C-006, rotation de bout en bout'
dependencies: [WP03, WP04]
requirement_refs:
- FR-006
- FR-007
- FR-010
- FR-011
- FR-014
- NFR-001
- NFR-005
- C-004
- C-006
- SC-001
- SC-003
planning_base_branch: feat/autorite-terminaux-kms
merge_target_branch: feat/autorite-terminaux-kms
branch_strategy: >-
  Planning artifacts for this mission were generated on feat/autorite-terminaux-kms. During
  /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must
  merge back into feat/autorite-terminaux-kms unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-autorite-terminaux-kms-01M8NZVS
base_commit: 34908fa21070fad97ebd54e0d5728431ebd8d1ce
created_at: '2026-11-30T15:31:48.585192+00:00'
subtasks: [T024, T025, T026, T027, T028]
phase: Phase 3 - Production et outillage
agent: claude
history:
- timestamp: '2026-11-30T12:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/api/src/external-services/trial/
create_intent:
- apps/api/src/external-services/trial/device-keys-trial.ts
- apps/api/test/unit/external-services/trial/device-keys-trial.spec.ts
- apps/api/test/unit/external-services/trial/trial.spec.ts
- apps/api/test/unit/device-keys/public-process-ports.spec.ts
- apps/api/test/integration/devices/rotation.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/api/src/external-services/trial/**
- docs/essais/README.md
- apps/api/test/unit/external-services/trial/device-keys-trial.spec.ts
- apps/api/test/unit/production-guard.spec.ts
- apps/api/test/unit/device-keys/public-process-ports.spec.ts
- apps/api/test/integration/devices/rotation.spec.ts
- apps/api/test/integration/end-to-end/device-latency.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP06 — Garde de production, essais et bornes

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer / Agent :
claude). Lis ensuite la fiche commune `docs/passation-12b-2/fiche-implementation.md` (démarrage, règles, base de
données, fin d'implémentation : ne pas la recopier ici), ce prompt, puis seulement (`<M>` =
`kitty-specs/autorite-terminaux-kms-01M8NZVS`). Lance d'abord `merge-deps.sh` : tu travailles sur le code fusionné de
WP01 à WP04.

- `<M>/interfaces.md` §4 à §6 et §8 (fait foi) ; `<M>/contracts/production-guard.md` (tableau des bornes : source des
  tests) ; `<M>/research.md` R-05, R-06, R-07 ; `<M>/quickstart.md` §4 et §5 ; `<M>/plan.md` IC-05 et la ligne
  « Complexity Tracking » (C-006) ;
- essais : `src/external-services/trial/{main,runner,context,report,aws-trial}.ts` en entier (800 lignes) ;
  `src/external-services/{services,production-enabled}.ts` ; `docs/essais/README.md` ;
  `test/unit/external-services/trial/trial.spec.ts` (aides `run`, `awsEnv`, démarrage de `startFakeKms`, l. 60-140, et
  l. 515-530) ; `test/support/fake-servers/kms.ts` ;
- garde : `src/kms/production-guard.ts` (`assertNoFakeInProduction`, `UntriedInProductionError`) ;
  `test/unit/production-guard.spec.ts` l. 264-300 (modèle `processWith`) et l. 483-520 (marques des adaptateurs réels) ;
  `test/integration/end-to-end/device-latency.spec.ts` l. 296-380 (`compile`, `it.each` des faux) ;
- bornes : `test/unit/architecture.spec.ts` l. 100-185 (racines, `reachable`, `CAPABILITIES`, premier test sur le public),
  l. 486-525 (tests (a) et (b)) ;
- le code de WP02 à WP04 réellement fusionné : `src/device-keys/*`, `src/kms/kms.module.ts`
  (`createDeviceSigningKms`), `src/device-ca/*`, `src/device-tokens/*`, `src/processes/public.module.ts`,
  `src/processes/key-admin.module.ts`.

## Objective

Rendre la levée de la garde possible et vérifiable, sans la lever : `PRODUCTION_ENABLED_SERVICES` **reste vide**.
(1) Deux commandes d'essai contre le vrai KMS ; (2) la garde refuse en production le réel non levé et le faux, avec des
tests ; (3) **le test d'architecture (b) réécrit est LE test de borne de l'écart C-006** (règle 3 de `CLAUDE.md`) ;
(4) la rotation des deux clés est prouvée de bout en bout.

Dépendances : WP03, WP04. Implémentation :
`LC_ALL=C LANG=C spec-kitty agent action implement WP06 --agent claude --mission autorite-terminaux-kms-01M8NZVS`.

## Branch Strategy

Planification et fusion sur `feat/autorite-terminaux-kms`. Le worktree d'exécution est celui de la lane calculée dans
`<M>/lanes.json` ; WP06 dépend d'autres lanes : `bash docs/passation-12b-2/scripts/merge-deps.sh <lettre>` d'abord.

## Subtasks

### T024 — Commandes d'essai `device-ca` et `device-token-signer` (FR-010, NFR-005)

Nouveau `src/external-services/trial/device-keys-trial.ts`, sur le modèle de `aws-trial.ts` (classe `Recorder`, étapes
`{ name, ok, durationMs }`, `ctx.seen`, motifs fermés de `reasonOf`). Branchements : `main.ts` (parseArgs accepte les
deux noms : ils sont dans `EXTERNAL_SERVICES` depuis WP01 ; aucun argument de plus), `runner.ts` (choix du parcours ;
`externalModes` forcé reçoit `deviceKeys: 'real'`, le type `AppConfig` l'exige), `context.ts` si besoin.
- **Services construits par les fabriques de production** (`createDeviceSigningKms`, `createDeviceCa`, fabrique du
  signataire de jetons de WP04), réglage `real`, hors production. Jamais `new AwsKms(...)` ni `@aws-sdk` dans le
  dossier d'essai (`trial.spec.ts` l. 515-525 le vérifie par lecture de source).
- **`device-ca`** : crée une clé de test `ECC_NIST_P256` (même procédé que `runKmsTrial` : `createKms(config,
  ['keyAdmin', 'sign'])`, ref mise dans `ctx.seen`), construit un certificat d'autorité auto-signé par cette clé,
  vérifie la concordance `GetPublicKey` / certificat, émet un certificat pour un CSR jetable, le vérifie contre
  l'autorité, puis **désactive la clé de test dans un `finally`**, comme `runKmsTrial`. Étapes suggérées :
  `construction`, `creation-cle`, `autorite`, `concordance`, `emission`, `verification`, `desactivation-cle`.
- **`device-token-signer`** : même schéma ; signe un jeton jetable, le vérifie par `jose` avec le JWK de la clé de
  test, refuse un jeton altéré (le test de rejet est une étape : accepté à tort = échec), désactive la clé.
- **Auto-signature de l'autorité de test** : WP07 en a besoin aussi (`create-ca`) et WP03 construit déjà des
  certificats par signataire abstrait. Cherche l'export dans `src/device-ca/` (fabrication d'un certificat racine) ;
  s'il n'existe pas, construis-le dans ton fichier avec `@peculiar/asn1-x509` (pas de dépendance nouvelle) et
  signale-le dans la note de lane (doublon à fusionner par l'orchestrateur, voir « Points ouverts »).
- **Aucun secret, aucune clé privée** : la sortie ne contient que des étapes. **Ne passe pas par `looksSecret` de
  force.** `SECRET_LOOKING` contient `/[A-Za-z0-9_-]{30,}/` : une empreinte SHA-256 hexadécimale (64) ou un `kid` RFC 7638
  (43 caractères) la déclenche et `main.ts` refuserait la sortie. Donc le compte rendu **ne porte ni empreinte ni
  `kid` entiers** (c'est plus strict que `contracts/production-guard.md`, qui les cite : écart qui renforce, à
  consigner). Les valeurs lues vont dans `ctx.seen`. N'élargis ni ne contourne jamais `SECRET_LOOKING`.
- Refus en production : déjà fait par `main.ts` (`NODE_ENV=production`, `config.production`), exit 3 ; teste-le pour
  les deux noms.
- **Docs** : `docs/essais/README.md` : ajoute les deux services à la liste, et la mention « mission 12b-2 », sans
  rien effacer.

Tests (`device-keys-trial.spec.ts`, faux serveur KMS local `startFakeKms` + `awsEnv`, aucun réseau) : chaque service
rend un compte rendu `ok` ; refus en production (exit 3) ; une étape en échec saute les suivantes ; la clé de test est
désactivée même si la signature échoue ; **sortie piégée** : aucun ARN, empreinte, `kid` ni jeton dans la sortie
(recherche des valeurs de `ctx.seen`) ; le compte rendu passe `reportViolations(report, '<service>')`.
Mutations : retirer la désactivation du `finally` ; laisser passer une valeur de `ctx.seen` dans la sortie ; chaque fois
le test échoue.

### T025 — Garde de production : réel non levé refusé, faux toujours refusés (FR-011, C-004)

Dans `production-guard.spec.ts` (deux cas de plus, tableau de `contracts/production-guard.md`) :
1. Dans « marques des adaptateurs réels » (l. ~483-520) : ajoute `KmsDeviceCa` (`device-ca`) et `KmsTokenSigner`
   (`device-token-signer`) à la liste `real` : `isFake === false`, `service` attendu, présent dans `EXTERNAL_SERVICES` ;
   construits directement : `UntriedInProductionError` s'ils ne sont pas listés, acceptés si on passe leur nom dans le
   paramètre `enabled` (le paramètre ne sert qu'aux tests, jamais à un réglage), acceptés hors production.
   Le constructeur de chaque adaptateur doit pouvoir se tester sans KMS réel : utilise le faux de WP02.
2. **Production + `DEVICE_KEYS=fake`** : `loadConfig` refuse (WP01 l'a écrit ; ajoute ici le test de garde si WP01 ne
   l'a pas fait : lis `config-device-authorities.spec.ts`, n'en double pas le contenu).
3. **Ne modifie aucune attente existante** : les cas de la l. 270-280 (faux de `DEVICE_CA` et `TOKEN_SIGNER` refusés,
   un fournisseur « réel » sans marque passe) restent verts sans changement.
4. `PRODUCTION_ENABLED_SERVICES` reste vide : aucune ligne de `production-enabled.ts` ne change (fichier hors carte) ;
   `production-enabled.spec.ts` doit rester vert tel quel. **Si `trial.spec.ts` (hors carte) échoue sur
   `expect(all).toBe(6)` (l. 525) parce que `EXTERNAL_SERVICES` en compte maintenant 8, ne le modifie pas : signale-le**
   (« Points ouverts »).

Mutations : retirer `service: 'device-ca'` de l'adaptateur → cas rouge ; ajouter `device-ca` à `enabled` → le test de
refus échoue ; mettre `isFake` à `true` sur un adaptateur réel → rouge.

### T026 — Bornes C-006 : test d'architecture (b), ports du processus public (FR-014)

**Le nœud du lot.** Après WP02 à WP04, le public atteint `kms/kms.module.ts` par `device-keys/device-keys.module.ts`
(seul chemin), donc les tests actuels échouent ; ils se réécrivent sans perdre de force.

1. **Premier test sur le public** (l. ~172, « l'API publique n'atteint aucun fichier du service de clés qui donne un
   port ») : `forbidden` passe de `kms/kms.module.ts` à `[]` pour ce fichier-là ; garde `kms/kms.ports.ts`/`fake-kms.ts`
   selon ce que WP02 a réellement rendu atteignable (ne retire une interdiction que si le code l'impose, et dis
   laquelle dans la note). Les fichiers atteignables qui nomment `KmsModule|MAC_PORT|DATA_KEY_PORT|DECRYPT_PORT|
   KEY_ADMIN_PORT|SIGN_PORT` ne sont tolérés que : `kms/kms.module.ts` lui-même (exemption nommée), et jamais
   `device-keys/**`, `device-ca/**`, `device-tokens/**`.
2. **Test (b) réécrit** (l. ~508-525), assertions de `interfaces.md` §8 :
   - l'ensemble des importeurs de `kms/kms.module.ts` parmi les fichiers atteignables depuis `main.ts` et
     `ROOTS.public` est **exactement** `['device-keys/device-keys.module.ts']` ;
   - aucun fichier atteignable du public, hors `kms/kms.module.ts`, n'importe `kms/aws/` ; et `users` (les importeurs
     de `kms/aws/` sur tout `src/`) reste `['kms/kms.module.ts']` ;
   - **aucun processus autre que `public` et `key-admin` n'atteint un fichier de `device-keys/`** : pour chaque racine de
     `ROOTS` hors ces deux, `[...reachable(root)].filter(p => p.startsWith('device-keys/'))` est vide. Cela couvre
     `tag-keys`, `maintenance`, `edge`, `vendor-pin`, etc. ; et ceux qui importent `device-keys/` hors processus
     (`importersOf`-style, sur tout `src/`) sont une liste nommée fermée : `device-ca/**`, `device-tokens/**`,
     `processes/public.module.ts` (si WP04 l'y importe), `external-services/trial/**`, `cli/device-keys.ts`.
   - Piège : l'atteignabilité est **transitive** et `kms.module.ts` importe `./aws/aws-kms` : « le public n'atteint
     jamais `kms/aws/` » ne peut donc pas s'écrire sur `reachable()` seul. Écris l'assertion en importeurs directs (ci-dessus).
     Si tu juges la formulation de `interfaces.md` §8 contradictoire avec le code, **dis-le dans la note de lane**.
3. **Mutations de borne exigées (ajoute-les en dur au test, comme la mutation de (a))** : une liste `mutated` de
   faux fichiers montre que le test voit (i) un import de `kms/kms.module.ts` depuis `device-ca/x.ts`, (ii) un import de
   `kms/aws/aws-kms` depuis `device-keys/y.ts`, (iii) un import de `device-keys/device-keys.module` depuis un fichier
   atteint par `tag-keys`. Chaque cas doit faire échouer l'assertion correspondante.
4. **Test (a)** : met à jour seulement si WP02 déplace l'importeur de `@aws-sdk/client-kms` ; sinon inchangé.
5. `test/unit/device-keys/public-process-ports.spec.ts` (nouveau) : compile un module Nest minimal qui reproduit les
   imports du processus public liés aux clés (`DeviceKeysModule` seul, sans `KmsModule`) et prouve que `SIGN_PORT` et
   `KMS_PROVIDER` ne se résolvent pas (`moduleRef.get(..., { strict: false })` jette) ; `DEVICE_SIGNING_KEYS` se
   résout. Complète-le par le module réel : `PublicProcessModule` compilé hors production avec le faux (WP01 : mode
   `fake`) ne résout ni `SIGN_PORT` ni `KMS_PROVIDER`. Mutation : exporter `SIGN_PORT` depuis `DeviceKeysModule` →
   rouge.
6. La ligne `CAPABILITIES.public: []` et le test « demande exactement ses droits de clé » restent vrais : le public ne
   demande aucun `KmsModule.forCapabilities`. Ne les change pas.

### T027 — Recouvrement de bout en bout (FR-006, FR-007, SC-003)

`test/integration/devices/rotation.spec.ts`, base `cashless_wp06` (fiche commune), API publique en mode `real` contre
`FakeKms` (aucun réseau). Quatre cas, chacun avec sa mutation :
1. **Autorité** : un terminal enrôlé sous l'autorité A ; passage à B (faisceau A+B, `…ACTIVE_CERT_SHA256` = B, ref de B) ;
   son certificat (signé par A) est **encore accepté** par la vérification du TLS mutuel (faisceau complet dans `ca`), un
   terminal enrôlé après passage porte un certificat signé par B ; `certificateNotAfter` est borné par B (FR-012).
   Mutation : retirer A du faisceau → le certificat de A est refusé.
2. **Jetons** : jeton signé par K1 ; passage à K2 (JWKS K1+K2, actif K2) ; le jeton K1 est **accepté** tant que K1 est
   dans le JWKS, les nouveaux jetons portent le `kid` de K2. Mutation : sortir K1 du JWKS → refus **avant toute
   cryptographie** (`kid` inconnu).
3. **Clé retirée ne signe pas** : après le passage, aucun appel `Sign` du faux KMS ne vise la ref de K1 ou de A (compte
   des appels par ref) ; référence retirée passée à la place de l'active → la construction refuse (FR-008).
4. **Sortie de liste** : certificat ou jeton de la clé sortie du faisceau / JWKS → refus (`401`/TLS). Mutation : accepter
   toute clé du JWKS, active ou non, mais jamais une absente.
Chaque cas lit les clés par `readAuthorityBundle`/`readTokenJwks` (gabarits de WP01 : `test/support/device-keys-fixtures.ts`)
et ne place jamais de clé privée dans un fichier.

### T028 — `device-latency.spec.ts` : faux refusés inchangés, cas réel (NFR-001, C-004)

- `compile` (l. ~335) pose `externalModes` : ajoute `deviceKeys: 'real'` (le type l'exige depuis WP01) et override
  `DEVICE_SIGNING_KEYS` par un fournisseur neutre « réel » (le public en production ne doit pas appeler KMS).
- **Ne change aucune attente** des deux cas existants (« faux de l'autorité des terminaux seul : démarrage refusé » et
  celui du signataire : `FakeInProductionError`, `names` = le seul faux).
- **Cas réel (deux de plus)** : `DEVICE_CA` puis `TOKEN_SIGNER` portent un adaptateur « réel » (`isFake: false`,
  `service` = `device-ca` / `device-token-signer`), absent de la liste : `assertProcessIsSafe` lève
  `UntriedInProductionError` nommant le service (et seulement lui). « sans faux » (l. ~296) reste vert avec des
  « réels » neutres sans `service`.
- Pas de mesure de latence nouvelle ici (NFR-002/003 sont du ressort de WP03/WP04). Le NFR-009 d'origine est inchangé.
Mutation : retirer le contrôle de `service` côté garde (fichier non modifiable : simule-le par un adaptateur sans
`service`) et constate que le cas « réel » ne prouve plus rien, donc nomme-le dans la note.

## Definition of Done

- Les cinq sous-tâches faites ; fichiers limités aux `owned_files` (+ retouches de compilation nommées) ;
- `npx jest` sur : `external-services/trial`, `production-guard`, `external-services/production-enabled`, `architecture`,
  `device-keys/public-process-ports`, `integration/devices/rotation`, `integration/end-to-end/device-latency`
  (avec `SKIP_LATENCY=1`), sur la base `cashless_wp06` ; jamais de batterie complète ;
- `PRODUCTION_ENABLED_SERVICES` vide, `docs/essais/` sans nouveau compte rendu ;
- chaque contrôle ajouté a sa mutation notée ; aucun appel réseau externe ;
- `eslint`, `prettier --check`, `tsc --noEmit` propres ;
- note de lane : retouches hors carte, écarts (dire s'ils renforcent : compte rendu sans empreinte ; aucun écart qui
  affaiblit n'est attendu), exemptions ajoutées à l'architecture (laquelle, pourquoi), **fichiers à faire relire par une
  personne** : `architecture.spec.ts` (borne C-006), `device-keys-trial.ts`.

## Risks

- Vider le sens du test (b) en l'assouplissant trop : le test de borne de C-006 doit échouer dans les trois mutations ci-dessus.
- Un essai qui écrit une valeur secrète ou laisse une clé de test active : `finally` et `ctx.seen`.
- `EXTERNAL_SERVICES` à 8 : tests hors carte qui comptent 6 (voir « Points ouverts »).

## Reviewer Guidance

À casser : un import de `kms/kms.module.ts` depuis `device-ca/` ou `device-tokens/` ; `SIGN_PORT` exporté par
`DeviceKeysModule` ; `device-keys/` importé par `tag-keys` ; un `kid` ou une empreinte dans le compte rendu ; une clé
de test restée active ; `PRODUCTION_ENABLED_SERVICES` non vide ; une clé retirée qui signe ; un certificat de l'autorité
A refusé après passage à B ; un `kid` inconnu vérifié cryptographiquement ; un faux qui démarre en production.
Relancer : `architecture.spec.ts`, `production-guard.spec.ts`, `device-latency.spec.ts`, `device-ca.spec.ts`,
`device-token.spec.ts`, `test/integration/devices/`.

## Retouches hors carte permises

Seulement les retouches de compilation imposées par un changement de signature d'un lot antérieur (`interfaces.md`
§1), nommées dans la note de lane. Tout autre besoin : signale-le, ne le code pas.

## Points ouverts pour l'orchestrateur

1. **`trial.spec.ts` l. 525 (`expect(all).toBe(6)`)** casse dès que WP01 ajoute deux services ; ce fichier n'appartient à
   aucun lot de `interfaces.md` §1. À ajouter à WP06 ou à retoucher par l'orchestrateur.
2. **`interfaces.md` §8** dit que le public « n'atteint jamais `kms/aws/` » : faux en atteignabilité transitive
   (`kms.module.ts` importe `./aws/aws-kms`). Le prompt le traduit en « importeurs directs » ; à confirmer.
3. **`contracts/production-guard.md`** veut l'empreinte et le `kid` dans le compte rendu d'essai ; `SECRET_LOOKING` les
   refuse (`[A-Za-z0-9_-]{30,}`). Le prompt retient « jamais entiers » (renforce). À confirmer.
4. **Certificat auto-signé** : WP06 (essai) et WP07 (`create-ca`) en ont besoin ; l'export partagé n'est dans la carte
   de personne. Proposition : WP03 l'exporte (`src/device-ca/`).

## Résolutions de l'orchestrateur (30/11/2026) — font foi sur ce qui précède

- **`test/unit/architecture.spec.ts` n'est plus à toi** : il passe à WP02. T026 se limite à `public-process-ports.spec.ts` : `SIGN_PORT` et `KMS_PROVIDER` ne se résolvent pas dans le module du processus public. Ignore les étapes de T026 qui réécrivent le test (b) ; vérifie seulement qu'il est vert.
- `test/unit/external-services/trial/trial.spec.ts` est maintenant **à toi** : passe `expect(all).toBe(6)` à 8.
- Le compte rendu d'essai donne les 16 premiers caractères de l'empreinte et du `kid`, jamais entiers (`contracts/production-guard.md` corrigé). Ce n'est plus un écart à consigner.
- Pour une autorité auto-signée dans les gabarits, utilise `createSelfSignedAuthority` (WP03).
