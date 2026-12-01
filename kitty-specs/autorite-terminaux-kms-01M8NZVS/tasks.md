# Tasks — Autorité des terminaux et signataire des jetons d'appareil sur AWS KMS (mission 12b-2)

Mission `autorite-terminaux-kms-01M8NZVS`. Planification et fusion sur `feat/autorite-terminaux-kms`.

Références :
- `spec.md` ;
- `plan.md` (IC-01 à IC-07, D1 à D5) ;
- `interfaces.md`, qui fait foi sur les noms, les signatures, les réglages et les propriétaires ;
- `research.md` (R-01 à R-07), `data-model.md`, `contracts/` ;
- la fiche commune `docs/passation-12b-2/fiche-implementation.md`.

Les lignes `Txxx` sont des références. L'avancement s'enregistre par `spec-kitty agent tasks mark-status`.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Réglages `DEVICE_KEYS`, références, fichiers et délai dans `config.ts` | WP01 | |
| T002 | Services `device-ca` et `device-token-signer` dans `services.ts` | WP01 | [P] |
| T003 | Lecture et contrôles du faisceau d'autorités | WP01 | |
| T004 | Lecture et contrôles du JWKS des jetons | WP01 | [P] |
| T005 | Gabarits de test (faisceau, JWKS) et tests des refus | WP01 | |
| T006 | Conversion DER ↔ `r||s` et vecteurs | WP02 | [P] |
| T007 | `createDeviceSigningKms` dans `kms.module.ts` | WP02 | |
| T008 | `DeviceSigningKeys` : références liées, délai, traduction des erreurs | WP02 | |
| T009 | Vérification de démarrage et de fond, états et alarmes | WP02 | |
| T010 | `DeviceKeysModule`, tests de liaison, test d'architecture (b) réécrit (borne C-006) | WP02 | |
| T011 | Émission par signataire abstrait (`asn1-x509`), test d'équivalence | WP03 | |
| T012 | `KmsDeviceCa` et fabrique (faux, réel, garde `device-ca`) | WP03 | |
| T013 | Faisceau en TLS, autorité active pour l'échéance (FR-012) | WP03 | |
| T014 | Enrôlement : `503` sur indisponibilité, code non consommé | WP03 | |
| T015 | Tests d'intégration de l'enrôlement en mode réel (faux KMS) | WP03 | |
| T016 | Port des jetons : clés acceptées par `kid` ; faux adapté | WP04 | |
| T017 | `KmsTokenSigner` (JWS, signature KMS, vérification avant remise) | WP04 | |
| T018 | Vérification multi-`kid`, modules de vérification et de signature | WP04 | |
| T019 | Renouvellement : `503`, jeton de renouvellement non consommé | WP04 | |
| T020 | Tests unitaires et d'intégration des jetons | WP04 | |
| T021 | `openapi.yaml` : `503` sur `enrollDevice` et `refreshDeviceToken` | WP05 | [P] |
| T022 | Types générés (TS, Dart) et `contract-baseline.json` | WP05 | |
| T023 | Test de l'ajout et contrôle de stabilité | WP05 | |
| T024 | Commandes d'essai `device-ca` et `device-token-signer` | WP06 | |
| T025 | Garde de production : refus du réel non levé (deux services) | WP06 | |
| T026 | Borne C-006 à l'injection : ports du processus public (`SIGN_PORT`, `KMS_PROVIDER`) | WP06 | |
| T027 | Recouvrement de bout en bout (rotation des deux clés) | WP06 | |
| T028 | `device-latency.spec.ts` : refus des faux inchangé, cas réel | WP06 | |
| T029 | `create-ca` : clé KMS et certificat auto-signé | WP07 | |
| T030 | `create-token-key` : clé KMS et ajout au JWKS | WP07 | |
| T031 | Script, refus en production, tests sans clé privée écrite | WP07 | |
| T032 | Points ouverts et ADR : C-006, OP-N73 levé côté code, D5, `tag-keys` | WP08 | |
| T033 | `SERVICES-EXTERNES.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md` | WP08 | |
| T034 | Passation : preuves, fichiers à faire relire, note aux équipes (app terminal) | WP08 | |

## Phase 1 — Fondations

### WP01 — Configuration et matériel public

**Prompt** : `tasks/WP01-configuration-materiel-public.md`. **Priorité** : P1. **Dépend de** : aucun.

- **But** : lire et contrôler les réglages, le faisceau d'autorités et le JWKS ; déclarer les deux services.
- **Test indépendant** : faisceaux et JWKS valides acceptés ; chaque refus de `interfaces.md` §3 testé, avec une
  mutation.

T001 Réglages `DEVICE_KEYS`, références, fichiers et délai dans `config.ts` (WP01)
T002 Services `device-ca` et `device-token-signer` dans `services.ts` (WP01)
T003 Lecture et contrôles du faisceau d'autorités (WP01)
T004 Lecture et contrôles du JWKS des jetons (WP01)
T005 Gabarits de test (faisceau, JWKS) et tests des refus (WP01)

- **Risques** : ne pas casser les réglages de test actuels (un PEM, `DEVICE_CA_FAKE_KEY_FILE`).

### WP02 — Signataire lié et vérification des clés

**Prompt** : `tasks/WP02-signataire-lie.md`. **Priorité** : P1. **Dépend de** : WP01.

- **But** : donner au processus le droit de signer avec les seules clés configurées (C-006), avec un délai, la
  traduction des erreurs et la machine d'états de démarrage (D4).
- **Test indépendant** : signatures sur `FakeKms` vérifiables ; aucune référence arbitraire signable ; états
  `READY`, `UNVERIFIED` et `MISMATCH`.

T006 Conversion DER ↔ `r||s` et vecteurs (WP02)
T007 `createDeviceSigningKms` dans `kms.module.ts` (WP02)
T008 `DeviceSigningKeys` : références liées, délai, traduction des erreurs (WP02)
T009 Vérification de démarrage et de fond, états et alarmes (WP02)
T010 `DeviceKeysModule`, tests de liaison, test d'architecture (b) réécrit (borne C-006) (WP02)

- **Risques** : `KmsModule` global ne doit pas être enregistré dans le public ; DER non canonique.

### WP05 — Contrat : 503 sur l'enrôlement et le renouvellement

**Prompt** : `tasks/WP05-contrat-503.md`. **Priorité** : P2. **Dépend de** : aucun (parallèle).

T021 `openapi.yaml` : `503` sur `enrollDevice` et `refreshDeviceToken` (WP05)
T022 Types générés (TS, Dart) et `contract-baseline.json` (WP05)
T023 Test de l'ajout et contrôle de stabilité (WP05)

## Phase 2 — Adaptateurs

### WP03 — Autorité réelle

**Prompt** : `tasks/WP03-autorite-reelle.md`. **Priorité** : P1. **Dépend de** : WP02.

T011 Émission par signataire abstrait (`asn1-x509`), test d'équivalence (WP03)
T012 `KmsDeviceCa` et fabrique (faux, réel, garde `device-ca`) (WP03)
T013 Faisceau en TLS, autorité active pour l'échéance (FR-012) (WP03)
T014 Enrôlement : `503` sur indisponibilité, code non consommé (WP03)
T015 Tests d'intégration de l'enrôlement en mode réel (faux KMS) (WP03)

- **Risques** : changer une règle d'émission sans le voir. Le test d'équivalence et les tests existants de
  `device-ca.spec.ts` restent verts sans modification de leurs attentes.

### WP04 — Signataire réel des jetons et recouvrement

**Prompt** : `tasks/WP04-signataire-jetons.md`. **Priorité** : P1. **Dépend de** : WP02.

T016 Port des jetons : clés acceptées par `kid` ; faux adapté (WP04)
T017 `KmsTokenSigner` (JWS, signature KMS, vérification avant remise) (WP04)
T018 Vérification multi-`kid`, modules de vérification et de signature (WP04)
T019 Renouvellement : `503`, jeton de renouvellement non consommé (WP04)
T020 Tests unitaires et d'intégration des jetons (WP04)

- **Risques** : `tag-keys` doit garder la vérification sans signataire ; refus avant crypto d'un `kid` inconnu.

## Phase 3 — Production et outillage

### WP06 — Garde de production, essais et bornes

**Prompt** : `tasks/WP06-garde-essais-bornes.md`. **Priorité** : P1. **Dépend de** : WP03, WP04.

T024 Commandes d'essai `device-ca` et `device-token-signer` (WP06)
T025 Garde de production : refus du réel non levé (deux services) (WP06)
T026 Borne C-006 à l'injection : ports du processus public (`SIGN_PORT`, `KMS_PROVIDER`) (WP06)
T027 Recouvrement de bout en bout (rotation des deux clés) (WP06)
T028 `device-latency.spec.ts` : refus des faux inchangé, cas réel (WP06)

### WP07 — Commande de création des clés

**Prompt** : `tasks/WP07-commande-cles.md`. **Priorité** : P2. **Dépend de** : WP03.

T029 `create-ca` : clé KMS et certificat auto-signé (WP07)
T030 `create-token-key` : clé KMS et ajout au JWKS (WP07)
T031 Script, refus en production, tests sans clé privée écrite (WP07)

## Phase 4 — Consignation

### WP08 — Consignation et passation

**Prompt** : `tasks/WP08-consignation.md`. **Priorité** : P1. **Dépend de** : WP05, WP06, WP07.

T032 Points ouverts et ADR : C-006, OP-N73 levé côté code, D5, `tag-keys` (WP08)
T033 `SERVICES-EXTERNES.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md` (WP08)
T034 Passation : preuves, fichiers à faire relire, note aux équipes (app terminal) (WP08)

## Parallélisme

- WP01 et WP05 démarrent ensemble.
- WP03 et WP04 démarrent en parallèle après WP02.
- WP07 peut tourner en parallèle de WP04 et WP06.
- MVP : WP01 à WP04. L'autorité et le signataire réels fonctionnent alors en mode `real` sur le faux KMS.
