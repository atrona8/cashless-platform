# Implementation Plan: Autorité des terminaux et signataire des jetons d'appareil sur AWS KMS (mission 12b-2)

**Branch**: `feat/autorite-terminaux-kms` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/autorite-terminaux-kms-01M8NZVS/spec.md`

## Summary

La mission écrit deux adaptateurs réels, derrière les ports existants `DeviceCaPort` et `TokenSignerPort`, dont les clés
P-256 vivent dans AWS KMS. Elle réutilise le port de signature de la 12b-1 (`SignPort`, `AwsKms.sign` en
`ECDSA_SHA_256`, signature DER), sans le donner au processus public. Celui-ci reçoit un **signataire lié aux seules
références de clés des terminaux**, construit par un module dédié.

Les clés publiques sont fournies par la configuration :
- un faisceau de certificats d'autorité ;
- un fichier de clés publiques de jetons indexées par `kid`.

La vérification reste donc locale. Le processus `tag-keys`, qui ne fait que vérifier les jetons, n'obtient aucun droit
KMS.

Au démarrage, le processus public confronte les clés actives à KMS (`GetPublicKey`) en mode dégradé (D4). En
production, les deux adaptateurs restent refusés jusqu'à l'ajout de `device-ca` et `device-token-signer` à
`PRODUCTION_ENABLED_SERVICES`, après essai réel et PR relue, sur la méthode de la 12b-1. Les faux ne changent pas et
restent le défaut hors production.

### Décisions du porteur (30/11/2026)

| # | Décision | Source |
|---|---|---|
| D1 | Autorité auto-signée, clé P-256 dans KMS ; pas d'AWS Private CA ; révocation inchangée (statut et empreinte en base) | specify, DM `01M8NZWV3Q…` |
| D2 | Rotation par recouvrement : une seule clé active ; clés retirées acceptées jusqu'à l'échéance de leurs certificats ou jetons | specify, DM `01M8NZY7EC…` |
| D3 | Le processus public détient `kms:Sign` (et `kms:GetPublicKey`) sur les seules clés de cette mission : écart C-006, consigné | specify, DM `01M8P00079…` |
| D4 | Démarrage en mode dégradé : KMS injoignable → enrôlement et renouvellement en 503 et alarme, jusqu'à une vérification de fond réussie ; clé absente, désactivée, d'un autre type ou discordante → refus de démarrer | plan, DM `01M8P0B6HN…` |
| D5 | Contrat : ajout rétrocompatible de `503 SERVICE_UNAVAILABLE` à `enrollDevice` et `refreshDeviceToken` ; l'app terminal (déléguée) est prévenue | plan, DM `01M8P1PS6B…` |

## Technical Context

**Language/Version**: TypeScript 5 sur Node.js 22 (NestJS), comme `apps/api` (`docs/08-pile-logicielle.md`, ADR-78)
**Primary Dependencies**: déjà en place, sans aucun ajout :
- `@aws-sdk/client-kms` 3.1172.0, par `AwsKms` de la 12b-1 ;
- `jose` 6.2.12 (vérification, JWK, empreinte) ;
- `@peculiar/x509` 2.1.0 et `@peculiar/asn1-x509` et `@peculiar/asn1-schema` 2.10.0 (construction et vérification des certificats).

**Storage**: aucune migration. Les clés publiques sont dans des fichiers de configuration ; les références de clés dans
l'environnement.
**Testing**: Jest (unitaire et intégration, `apps/api/test`), contre le faux KMS existant (`FakeKms`, ECC P-256, signature
DER) et un faux serveur KMS local pour le client AWS. Vecteurs DER vers `r||s` dans les tests. Aucun réseau (NFR-001,
garde `test/support/no-external-network.ts`).
**Target Platform**: processus Node sur Linux, AWS `eu-west-3` provisoire (OP-N11).
**Project Type**: monorepo existant, `apps/api` seulement.
**Performance Goals**: vérification d'un jeton < 1 ms de plus en médiane sur 1 000 (NFR-002) ; enrôlement p95 < 1 s avec
un KMS simulé à 50 ms (NFR-003).
**Constraints**: appel KMS abandonné à 5 s (NFR-004, réglable) ; aucune clé privée hors KMS (C-002) ; `openapi.yaml`
modifié par le seul ajout D5 (C-001) ; aucun faux en production (C-004).
**Scale/Scope**: 2 ports, 2 adaptateurs, 1 module de clés des terminaux, 2 commandes d'essai, 1 commande
d'administration ; environ 15 fichiers source et 15 fichiers de test.

### Supply chain (DIRECTIVE_051)

Aucune dépendance ajoutée, retirée ou mise à jour. Les bibliothèques citées sont déjà épinglées et auditées par la
12b-1 (`docs/08-pile-logicielle.md`). Aucun contrôle de chaîne d'approvisionnement n'est donc dû. Le passage
adversarial porte sur l'écart C-006 et la rotation (voir `research.md`, R-07), pas sur une dépendance.

## Charter Check

Pas de charte Spec Kitty (`.kittify/charter/charter.yaml` absent) : section sautée. Les règles qui s'appliquent sont
celles de `CLAUDE.md` :
- **Règle 1 (écarts de sécurité)** : C-006 a été soumis au porteur et décidé avant tout code (D3).
- **Règle 2 (aucun faux en production)** : les tests de refus existants restent en place.
- **Règle 3 (dette nommée)** : point ouvert, ADR, test de borne et reports sont prévus par IC-07.
- **Règle 4 (relecture humaine)** : la liste des fichiers à faire relire par une personne est prévue par IC-07.

## Project Structure

### Documentation (this mission)

```
kitty-specs/autorite-terminaux-kms-01M8NZVS/
├── spec.md
├── plan.md              # ce fichier
├── research.md          # R-01 à R-07
├── data-model.md        # configuration, états des clés, invariants
├── quickstart.md        # création des clés, réglages, essai, levée
├── contracts/
│   ├── ports.md         # DeviceCaPort et TokenSignerPort révisés, DeviceSigningKeys
│   ├── configuration.md # variables d'environnement et fichiers
│   └── production-guard.md  # services, essais, garde, test de borne C-006
├── checklists/requirements.md
└── decisions/
```

### Source Code (repository root)

Chemins réglés au plan. Un fichier nouveau est marqué (N), un fichier modifié (M).

```
apps/api/src/
├── device-keys/                        (N) module des clés des terminaux
│   ├── device-signing-keys.ts          (N) signataire lié aux références configurées (D3, C-006)
│   ├── device-keys.module.ts           (N) fabrique : faux KMS hors production, AwsKms lié sinon ; garde
│   ├── key-check.ts                    (N) vérification de démarrage et de fond (D4, FR-005)
│   ├── ecdsa-der.ts                    (N) DER → r||s (64 octets), refus strict
│   └── public-keys.ts                  (N) lecture du faisceau d'autorités et du fichier de clés de jetons
├── device-ca/
│   ├── device-ca.port.ts               (M) émission par un signataire abstrait ; autorité active distincte du faisceau
│   ├── kms-device-ca.ts                (N) adaptateur réel
│   ├── device-ca.module.ts             (M) faux ou réel selon `DEVICE_KEYS`
│   └── fake-device-ca.ts               (inchangé)
├── device-tokens/
│   ├── token-signer.port.ts            (M) clés publiques acceptées par `kid` (recouvrement)
│   ├── kms-token-signer.ts             (N) adaptateur réel (JWS compact, signature KMS)
│   ├── token-verifier.ts               (N) vérificateur seul, pour `tag-keys` (aucun droit KMS)
│   ├── device-token.service.ts         (M) vérifie contre l'ensemble des `kid` acceptés
│   └── device-tokens.module.ts         (M) faux ou réel ; `tag-keys` reçoit le vérificateur seul
├── devices/enrollment/enrollment.service.ts   (M) indisponibilité des clés → 503, code non consommé
├── devices/tokens/…                    (M) renouvellement : indisponibilité → 503, jeton de renouvellement non consommé
├── config/config.ts                    (M) réglages de contracts/configuration.md
(packages/contracts/openapi.yaml, generated/, dart/, tools/contract-stability/contract-baseline.json  (M) ajout D5)
├── processes/bootstrap.ts              (M) faisceau d'autorités en `ca` ; garde inchangée
├── external-services/services.ts       (M) `device-ca`, `device-token-signer`
├── external-services/trial/device-keys-trial.ts  (N) deux essais
└── cli/device-keys.ts                  (N) création des clés et du certificat d'autorité (FR-013)

apps/api/test/
├── unit/device-keys/*.spec.ts          (N) DER, liaison des références, vérification de démarrage, faisceau
├── unit/device-ca/kms-device-ca.spec.ts      (N)
├── unit/device-tokens/kms-token-signer.spec.ts (N)
├── unit/architecture.spec.ts           (M) test (b) remplacé par la borne C-006
├── unit/production-guard.spec.ts       (M) deux services de plus
├── integration/devices/rotation.spec.ts      (N) recouvrement de bout en bout
└── integration/end-to-end/device-latency.spec.ts (M) refus du faux inchangé, refus du réel non levé
```

**Structure Decision**: tout reste dans `apps/api`. Le module `device-keys/` est le seul point du processus public qui
atteint `kms/`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Le processus public atteint `kms/kms.module.ts` (test d'architecture (b) actuel) | Le public signe certificats et jetons (D3) | Un processus de signature dédié a été écarté par le porteur (D3). La borne devient : le public n'atteint KMS que par `device-keys/`, qui n'expose aucun `SignPort` générique |

## Implementation Concern Map

### IC-01 — Signataire lié et vérification des clés

- **Purpose**: donner au processus public le droit de signer avec les seules clés des terminaux, et vérifier ces clés
  au démarrage puis en fond.
- **Relevant requirements**: FR-005, FR-008, FR-009, FR-014 (borne), NFR-004, NFR-005, C-002, C-003, C-006.
- **Affected surfaces**:
  - `apps/api/src/device-keys/` (tout le dossier) ;
  - `apps/api/src/kms/kms.module.ts`, s'il faut exposer une fabrique de `sign` + `publicKey` sans module global ;
  - `apps/api/test/unit/architecture.spec.ts`.
- **Sequencing/depends-on**: none.
- **Risks**:
  - `KmsModule.forCapabilities` est global dans le processus. Le public ne doit pas l'importer : `device-keys` construit
    son propre `AwsKms.forCapabilities(['sign'])` et ne l'exporte jamais.
  - Le test de borne prouve que `SIGN_PORT` n'est pas injectable dans le public et que les références signables sont
    exactement les clés configurées.
  - L'état dégradé (D4) est un état partagé par l'autorité et le signataire.

### IC-02 — Autorité réelle

- **Purpose**: émettre le certificat client par la clé KMS active, avec les règles d'émission actuelles.
- **Relevant requirements**: FR-001, FR-002, FR-006, FR-012.
- **Affected surfaces**:
  - `apps/api/src/device-ca/` ;
  - `apps/api/src/devices/enrollment/enrollment.service.ts` (`certificateNotAfter` borné par l'autorité **active**) ;
  - `apps/api/src/processes/bootstrap.ts` (faisceau en `ca`).
- **Sequencing/depends-on**: IC-01.
- **Risks**:
  - `issueDeviceCertificate` attend une `CryptoKey`. Il faut l'adapter pour signer par un signataire abstrait sans
    changer une seule règle (R-03). Le test d'équivalence compare les champs d'un certificat du faux et du réel.
  - Le faisceau du TLS doit contenir les autorités retirées, mais seule l'active borne l'échéance.

### IC-03 — Signataire réel des jetons et recouvrement

- **Purpose**: signer les jetons par la clé KMS active, et accepter les jetons de toutes les clés déclarées.
- **Relevant requirements**: FR-003, FR-004, FR-007, FR-008.
- **Affected surfaces**:
  - `apps/api/src/device-tokens/` ;
  - `apps/api/src/devices/tokens/` (renouvellement, 503) ;
  - `packages/contracts/openapi.yaml` et les fichiers générés, `tools/contract-stability/contract-baseline.json` (ajout D5, avec `enrollDevice`).
- **Sequencing/depends-on**: IC-01.
- **Risks**:
  - Conversion DER vers `r||s` : composantes de longueur variable, zéros de tête, refus de toute forme non canonique (R-02).
  - `verify` accepte aujourd'hui un seul `kid`. Le refus avant crypto d'un `kid` inconnu est gardé sur l'ensemble.
  - `tag-keys` passe au vérificateur seul, sans changer son comportement.

### IC-04 — Configuration

- **Purpose**: lire les références de clés, le faisceau d'autorités, le fichier de clés de jetons et le mode `DEVICE_KEYS`.
- **Relevant requirements**: FR-005, FR-006, FR-007, FR-008, C-002.
- **Affected surfaces**:
  - `apps/api/src/config/config.ts` ;
  - `apps/api/src/device-keys/public-keys.ts`.
- **Sequencing/depends-on**: none (peut précéder IC-01).
- **Risks**:
  - Garder les réglages de test actuels (`DEVICE_CA_CERT_FILE`, `DEVICE_CA_FAKE_KEY_FILE`) pour le faux.
  - Refus en production de toute clé privée dans un fichier (`DEVICE_CA_FAKE_KEY_FILE` déjà refusé).

### IC-05 — Garde de production et commandes d'essai

- **Purpose**: refuser le réel non levé en production, et fournir les deux essais.
- **Relevant requirements**: FR-010, FR-011, NFR-005, C-004.
- **Affected surfaces**:
  - `apps/api/src/external-services/` ;
  - `docs/essais/README.md` ;
  - `apps/api/test/unit/production-guard.spec.ts` ;
  - `apps/api/test/integration/end-to-end/device-latency.spec.ts`.
- **Sequencing/depends-on**: IC-02, IC-03.
- **Risks**: `PRODUCTION_ENABLED_SERVICES` reste vide. `production-enabled.spec.ts` exige un compte rendu d'essai pour
  tout service listé.

### IC-06 — Création des clés et du certificat d'autorité

- **Purpose**: créer les deux clés par l'administration des clés, et produire le certificat auto-signé de l'autorité
  et le fichier de clés publiques.
- **Relevant requirements**: FR-013, C-002.
- **Affected surfaces**:
  - `apps/api/src/cli/device-keys.ts` ;
  - `apps/api/src/processes/key-admin.module.ts` : aucune capacité `sign` globale ajoutée. La commande construit,
    par `device-keys/`, un signataire lié à la seule clé qu'elle vient de créer, pour l'auto-signature.
- **Sequencing/depends-on**: IC-02 (même construction de certificat).
- **Risks**: la commande ne doit jamais écrire de clé privée. Elle produit le certificat et la clé publique seulement.

### IC-07 — Consignation et preuves

- **Purpose**: consigner l'écart C-006 et la levée d'OP-N73, et lister les fichiers à faire relire par une personne.
- **Relevant requirements**: FR-014, SC-005.
- **Affected surfaces**:
  - `docs/POINTS_OUVERTS.md`, `docs/DECISIONS_ADR.md` ;
  - `docs/SERVICES-EXTERNES.md`, `PRD.md`, `PROMPTS-A-ENVOYER.md` ;
  - `docs/passation-12b-2/`.
- **Sequencing/depends-on**: IC-01 à IC-06.
- **Risks**: le test de borne C-006 doit échouer si une autre référence de clé devient signable, ou si un autre
  processus atteint `device-keys/`.

## Lifecycle et invariants

```mermaid
stateDiagram-v2
  [*] --> Active: déclarée active (une seule par usage)
  Active --> Retiree: nouvelle clé active déclarée
  Retiree --> [*]: sortie de la configuration (fin du recouvrement)
  note right of Active: signe ; acceptée
  note right of Retiree: ne signe jamais ; acceptée
```

- Il y a exactement une clé active par usage (autorité, jetons). Sinon, le démarrage est refusé (FR-008).
- Une signature n'est jamais faite avec une clé retirée.
- L'échéance d'un certificat de terminal est au plus celle de l'autorité active (FR-012).
- KMS injoignable : état `UNVERIFIED`, et l'enrôlement et le renouvellement répondent 503 avec une alarme. Une
  discordance constatée au démarrage fait refuser le démarrage. Constatée en fond, elle met les clés en état `MISMATCH` :
  503 et alarme, sans arrêter les autres routes (D4).
