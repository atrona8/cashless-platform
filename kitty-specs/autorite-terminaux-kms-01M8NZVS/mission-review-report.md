# Rapport de revue post-fusion : autorite-terminaux-kms-01M8NZVS (mission 12b-2)

**Relecteur** : agent Claude (relecture post-fusion, indépendante des agents de lots)
**Date** : 2026-12-01
**Mission** : `autorite-terminaux-kms-01M8NZVS` : autorité des terminaux et signataire des jetons d'appareil sur AWS KMS
**Base** : `9a42b177` (baseline_merge_commit) ; squash `efd691cb` ; dernier commit de doc relu : `39b1614b`
**Périmètre du diff** : `git diff main...feat/autorite-terminaux-kms`, hors les 5 fichiers de la PR #32 déjà dans main
(`closing-world.ts`, `statements-world.ts`, `closing-prep.ts`, `gen_golden.py`, `scenario_reference_test.sql`)
**Lots** : WP01 à WP08, tous `done` (événements : aucun `ReviewerSelfApproval`, aucun arbitre ; 5 retours en arrière
`approved`/`in_review` vers `planned` forcés par l'orchestrateur ou le porteur, chacun adossé à un `review-cycle-N.md`)

## Verdict : PASS WITH NOTES

Aucun constat bloquant. Les 14 FR, les 5 NFR et les 7 C sont couverts par du code et des tests qui contraignent le
comportement. Tous les écarts de sécurité attendus (OP-N213 à OP-N217, ADR-241, ADR-242) sont consignés avec leurs
quatre éléments (point ouvert, ADR, test de borne, report dans `PROMPTS-A-ENVOYER.md` et `PRD.md`). Réserves : rien
n'est prouvé contre un vrai KMS, la production reste fermée par construction (liste des services levés vide, OP-N217
bloquant), et quelques bornes de preuve sont consignées comme limites.

## Gates du skill (contrat, architecture, E2E inter-dépôts, matrice d'issues)

Les quatre gates du skill visent le dépôt Spec Kitty lui-même (`tests/contract/`, `tests/architectural/`, dépôt
`spec-kitty-end-to-end-testing`, `issue-matrix.json`). Ils ne s'appliquent pas à ce dépôt : sans objet, ni échec ni
exception. Équivalents du projet :

| Contrôle | Résultat |
|---|---|
| Stabilité du contrat (`tools/contract-stability`) | Diff lu : `openapi.yaml` ne gagne que `503` sur `enrollDevice` et `refreshDeviceToken` plus une phrase de description (D5, décision du porteur du 30/11/2026) ; `contract-baseline.json` mis à jour avec la ligne « Décision du porteur » (ADR-241). Conforme à C-001. Le script de stabilité n'a pas été relancé ici ; la matrice d'acceptation le déclare vert. |
| Suites ciblées rejouées par le relecteur (`SKIP_LATENCY=1`, `--runInBand`, sans Jest complet) | `production-guard`, `architecture`, `device-keys/*`, `device-ca/*`, `device-tokens/*`, `config`, `processes`, `cli/device-keys` : **17 suites, 544 tests, tous verts** |
| `.sql` générés de `packages/ledger-sql` | Seuls `scenario_reference_test.sql` (1 ligne) et `gen_golden.py` diffèrent : ce sont les fichiers de la PR #32 (déjà dans main), pas un changement de la mission. Règle respectée. |
| Rétrospective | `kitty-specs/autorite-terminaux-kms-01M8NZVS/retrospective.yaml` présent (écrit à la fusion). |

## Matrice de couverture des FR

| FR | Lot | Tests (constat de lecture) | Adéquation |
|---|---|---|---|
| FR-001 autorité réelle | WP03 | `kms-device-ca.spec.ts`, `enrollment-kms.spec.ts` : certificat vérifié contre l'autorité active seule ; `assemble()` (`device-ca.port.ts`) relit et vérifie la signature avant de rendre le certificat | ADEQUATE (faux KMS uniquement) |
| FR-002 règles d'émission | WP03 | `issue-equivalence.spec.ts` (ancienne et nouvelle voie, champ par champ), « un CSR refusé n'appelle jamais KMS » ; les contrôles de CSR précèdent `authority.sign` | ADEQUATE |
| FR-003 signataire réel, DER vers r\|\|s | WP02, WP04 | `ecdsa-der.spec.ts` (DER non canonique, r ou s ≥ n, courts), `kms-token-signer.spec.ts` ; `KmsTokenSigner.sign` vérifie le jeton avec `jose` avant remise | ADEQUATE |
| FR-004 vérification locale | WP04 | `verification-keys.spec.ts` : `kid` inconnu refusé avant la cryptographie ; `tag-keys` sans signataire ni droit KMS ; NFR-002 mesurée | ADEQUATE |
| FR-005 concordance au démarrage | WP01, WP02 | `key-check.spec.ts`, `public-keys.spec.ts`, `device-signing-keys.spec.ts` (mode real) ; `startupCheck()` refuse sur `mismatch` ou `key` en nommant le réglage | ADEQUATE (non prouvé contre AWS : OP-N206) |
| FR-006 recouvrement des autorités | WP01, WP03, WP06 | `mtls-bundle.spec.ts`, `rotation.spec.ts` (poignée de main TLS réelle : active et retirée acceptées, hors faisceau refusée) ; `tlsServerOptions` charge tout le faisceau | ADEQUATE |
| FR-007 recouvrement des clés de jetons | WP04, WP06 | `verification-keys.spec.ts`, `rotation.spec.ts` cas 2, `token-refresh-kms.spec.ts` | ADEQUATE |
| FR-008 une seule active | WP01, WP03, WP06 | `public-keys.spec.ts`, `kms-device-ca.spec.ts`, `rotation.spec.ts` cas 3 ; constructeurs de `KmsDeviceCa` et `KmsTokenSigner` re-contrôlent | ADEQUATE |
| FR-009 échec propre | WP02 à WP04 | `enrollment-kms.spec.ts`, `token-refresh-kms.spec.ts` : 503 + `Retry-After`, code et jeton de renouvellement non consommés ; traduction en 503 hors de la transaction (`refresh.service.ts`) | ADEQUATE |
| FR-010 commandes d'essai | WP06 | `device-keys-trial.spec.ts`, `trial.spec.ts` : compte rendu sans secret, refus en production | ADEQUATE (aucun essai réel, voir I-1) |
| FR-011 garde par service | WP03, WP04, WP06 | `production-guard.spec.ts` (bloc 12b-2), `verification-keys.spec.ts`, `kms-device-ca.spec.ts`, `device-latency.spec.ts` : faux refusé (`FakeInProductionError`), réel non listé refusé (`UntriedInProductionError`) | ADEQUATE |
| FR-012 échéance bornée | WP03 | `kms-device-ca.spec.ts`, `enrollment-kms.spec.ts`, `enrollment-not-after.spec.ts` ; borne par l'autorité active seule | ADEQUATE |
| FR-013 création des clés | WP07 | `cli/device-keys.spec.ts` : aucune clé privée écrite, refus en production | ADEQUATE (non essayé contre AWS) |
| FR-014 consignation C-006 | WP08 | `consignation.spec.ts`, `architecture.spec.ts`, `public-process-ports.spec.ts`, `device-signing-keys.spec.ts` | ADEQUATE avec limites OP-N214 |

NFR : NFR-001 (garde réseau `support/no-external-network.ts`, enregistrée dans `jest.config.cjs`), NFR-002
(`verification-keys.spec.ts:350`, écart de médianes < 1 ms sur 1 000 vérifications), NFR-004 (`device-signing-keys.spec.ts`,
délai et minuteur annulé), NFR-005 (commande d'essai et signataire : aucune référence ni signature dans les erreurs)
sont couvertes. NFR-003 : voir M-1.

## Constats

### Bloquants

Aucun.

### Importants

**I-1. Aucune preuve contre un vrai KMS ; production fermée par construction.**
`apps/api/src/external-services/production-enabled.ts` : la liste des services levés ne contient ni `device-ca` ni
`device-token-signer` (voulu : lever exige l'essai réel puis une PR relue). Conséquence : les processus public et
`tag-keys` restent non démarrables en production (OP-N209), OP-N73 n'est levé que « côté code ». Le comportement réel de
`GetPublicKey`, du DER renvoyé par `kms:Sign`, d'`AccessDenied` et de la limitation de débit n'est pas figé par un test
(OP-N206, OP-N207, OP-N215). Statut : consigné et accepté, pas un défaut ; à lever par les deux essais réels de
l'exploitant.

**I-2. OP-N217 bloque la production (consigné).**
`apps/api/src/device-keys/public-keys.ts` : une clé retirée parce que compromise reste acceptée (certificats et jetons
qu'elle a signés) tant qu'elle figure dans le faisceau ou le JWKS ; le code n'impose aucune durée. Borné seulement par le
nombre (quatre entrées au plus : `public-keys.spec.ts`) et par la sortie sur redémarrage (`rotation.spec.ts` cas 3 et 4).
Décision du porteur du 01/12/2026 : bloque la production, mission 13, levée par une borne codée ou la procédure
« Clé compromise » (`quickstart.md`) jouée en recette. À ne pas oublier avant tout passage en production.

### Mineurs

**M-1. NFR-003 prouvée plus faiblement que l'énoncé.** La spec demande 100 enrôlements complets (KMS simulé à 50 ms,
p95 < 1 s). `apps/api/test/integration/devices/enrollment-kms.spec.ts:222` mesure 100 émissions de certificat puis 20
enrôlements complets. Marge confortable ; écart de procédure seulement.

**M-2. Métadonnées de la matrice d'acceptation vides.** `kitty-specs/autorite-terminaux-kms-01M8NZVS/acceptance-matrix.json:3`
(et la ligne suivante) : `mission_number` et `mission_type` sont `""` alors que `meta.json` donne `11` et `software-dev`.
Sans effet fonctionnel.

**M-3. Texte de la réponse commune `ServiceUnavailable`.** Parle de « MÊME clé » (idempotence), imprécis pour ces deux
opérations ; les descriptions ajoutées le corrigent localement. Déjà signalé dans `docs/passation-12b-2/note-equipes.md`
et OP-N216.

**M-4. Batterie complète non rejouée par ce relecteur.** Jest complet, pgTAP et les suites d'intégration à base de
données n'ont pas été relancés (contrainte de la revue : base partagée). La matrice d'acceptation déclare 383 suites
vertes et 13 rouges avant la PR #32, puis 20 suites vertes après application des fichiers de la #32. Un rejeu complet est
à faire en CI de la PR de la mission.

### Observations sans constat

- Aucun code mort : `DeviceKeysModule`, `DeviceTokenSigningModule`, `KmsDeviceCa`, `KmsTokenSigner` et
  `createSelfSignedAuthority` ont chacun un appelant de production (`public.module.ts`, `device-ca.module.ts`,
  `cli/device-keys.ts`).
- Le test d'architecture borne `SIGN_PORT` et `KMS_PROVIDER` hors du processus public ; une exemption nommée
  (`FACTORY_EXEMPT = ['cli/device-keys.ts']`, `apps/api/test/unit/architecture.spec.ts:247`) existe pour la commande
  d'administration (décision A d'ADR-241, trois conditions testées, limite consignée en OP-N214).
- Pas de `catch` qui renvoie une valeur vide : les erreurs de KMS deviennent `DeviceKeysUnavailableError` (503) ou
  `DeviceKeyError` (500) ; une erreur inattendue ne donne jamais `READY` (`key-check.ts`, `probe()`).
- Sécurité : aucune clé privée lue ou écrite hors KMS (C-002) ; messages d'erreur sans référence de clé, signature ni
  jeton ; appel KMS borné (5 s par défaut, 500 à 30 000) avec minuteur toujours annulé ; commande `device-keys` refuse
  `NODE_ENV=production`.

## Écarts de sécurité ouverts (règle du porteur du 13/10/2026)

| Écart | Point ouvert | ADR | Test qui échoue si la limite s'élargit | Report (PROMPTS et PRD) | Bloque la production |
|---|---|---|---|---|---|
| C-006 : `kms:Sign` et `kms:GetPublicKey` dans le processus public, sur deux clés seulement | OP-N213 (`docs/POINTS_OUVERTS.md:192`) | ADR-241 | `architecture.spec.ts` (portée d'import, mutations), `public-process-ports.spec.ts`, `device-signing-keys.spec.ts` (aucune référence arbitraire signable), `consignation.spec.ts` | Oui (mission 13, audit de sécurité) | Non, décision du 01/12 |
| Bornes de preuve du test d'architecture (import pour effet, `import()` dynamique, accès par chaîne, fabriques bornées par leur nom, `DEVICE_CA_GUARD` sans test sur le graphe public) | OP-N214 (`:193`) | ADR-242 | Limite assumée, dite au §17 | Oui | Non |
| Démarrage dégradé, `AccessDenied` et limitation de débit qui dégradent, clé refusée en fond (500), région par défaut, refus des clés privées limité aux formes connues, course de `create-token-key` | OP-N215 (`:194`) | ADR-242 | Partiel ; test du point (2) à écrire en mission 13 | Oui | Non |
| Mineurs de relecture | OP-N216 (`:195`) | ADR-242 | Sans objet (aucun effet de sécurité connu) | Oui | Non |
| Clé retirée compromise sans borne de durée | OP-N217 (`:196`) | ADR-242 | `public-keys.spec.ts` (au plus quatre), `rotation.spec.ts` (cas 3, 4) ; aucun test sur la durée (assumé) | Oui | **Oui** |
| Faux refusés, réel non levé refusé | OP-N73, OP-N209 (levés côté code seulement) | ADR-119 et ADR-241 | `production-guard.spec.ts`, `device-latency.spec.ts` | Oui | Oui jusqu'aux essais réels et à la PR relue |

Vérifications de la règle 3 : chaque écart a son entrée de point ouvert, son ADR, son report dans `PROMPTS-A-ENVOYER.md`
(mission 12b-2, 12b, 13) et `PRD.md` §2.11, et `consignation.spec.ts` garde leur présence et leur classement. Règle 2
(aucun faux en production) : `production-guard.spec.ts` bloc « mission 12b-2 » (faux de l'autorité, faux signataire,
réel non listé, liste vide) et `device-latency.spec.ts` (graphe réel compilé en configuration de production). Aucun
écart de sécurité non consigné n'a été trouvé ; aucun constat bloquant à ce titre.

## Fichiers à faire relire par une personne

Clés, cryptographie, droits (l'agent qui a écrit le code ne vaut pas relecture indépendante) :

- `apps/api/src/device-keys/ecdsa-der.ts` (conversion DER vers `r||s`, refus stricts)
- `apps/api/src/device-keys/device-signing-keys.ts` (signataire lié, table figée de références, délai)
- `apps/api/src/device-keys/key-check.ts` (concordance clé KMS / matériel public, états et alarmes)
- `apps/api/src/device-keys/public-keys.ts` (lecture du faisceau et du JWKS, bornes, OP-N217)
- `apps/api/src/device-keys/device-keys.module.ts` et `apps/api/src/kms/kms.module.ts` (`createDeviceSigningKms`, seule voie vers KMS)
- `apps/api/src/device-ca/device-ca.port.ts` (assemblage et vérification locale du certificat, `createSelfSignedAuthority`) et `kms-device-ca.ts`
- `apps/api/src/device-tokens/kms-token-signer.ts`, `device-token.service.ts` (vérification multi-`kid`), `device-token-signing.module.ts`
- `apps/api/src/processes/bootstrap.ts` (`tlsServerOptions`, faisceau de confiance du TLS mutuel) et `processes/public.module.ts`
- `apps/api/src/cli/device-keys.ts` (création de clés, certificat auto-signé, exemption de la décision A)
- `apps/api/src/external-services/trial/device-keys-trial.ts` (commandes d'essai)
- `apps/api/src/config/config.ts` (`deviceKeysSettings`)
- `apps/api/test/unit/architecture.spec.ts` (borne C-006, exemption), `public-process-ports.spec.ts`, `rotation.spec.ts`
- `tools/contract-stability/contract-baseline.json` (changement de la référence du contrat)
- Hors code : politique IAM et droits KMS du processus public (deux clés seulement), procédure « Clé compromise »
  (`quickstart.md`), liste du §17 de `docs/POINTS_OUVERTS.md`

## Points ouverts non bloquants pour la suite

1. Lancer les deux essais réels (`device-ca`, `device-token-signer`) hors production, puis la PR relue qui ajoute les deux
   services à `PRODUCTION_ENABLED_SERVICES` (lève OP-N73 et en partie OP-N209).
2. Lever OP-N217 avant la production (borne codée ou procédure rejouée en recette), puis OP-N213 à OP-N216 en mission 13.
3. Rejouer Jest complet, pgTAP et le contrôle de stabilité du contrat en CI de la PR de la mission.

## Rappel de rétrospective

`retrospective.yaml` a été écrit à la fusion (`kitty-specs/autorite-terminaux-kms-01M8NZVS/retrospective.yaml`).
Suites : `spec-kitty retrospect summary` pour l'agrégation entre missions, puis
`spec-kitty agent retrospect synthesize --mission autorite-terminaux-kms-01M8NZVS` pour inspecter les propositions
(lecture seule par défaut ; `--apply` modifie).
