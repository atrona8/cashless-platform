# Work Packages: Passerelle locale reportée en V2 (mission A de la refonte SPEC 2.0)

**Inputs**: `kitty-specs/passerelle-v2-01M8S54V/` (spec, plan, research, data-model, contracts, quickstart,
`interfaces.md`, qui fait foi sur les noms partagés).
**Prerequisites**: plan.md (décisions S1-S3, D1, D3, D5 du porteur), spec.md (US1-US5), interfaces.md.
**Fiche commune des agents** : `docs/passation-A/fiche-implementation.md`.

**Tests**: demandés par la spec (chaque règle entre par un test qui échoue, ADR-307 §8.2 ; NFR-002 vérifié par test ;
C-004 prouvé par test).

**Organization**: 6 lots. Fondations en parallèle (WP01 base, WP02 contrat, WP05 CI), puis API (WP03), démarrage
(WP04), documents (WP06).

**Prompt Files**: un fichier par lot dans `tasks/`. Suivi des sous-tâches par
`spec-kitty agent tasks mark-status`, pas par case à cocher.

**Amendement du 02/12/2026 (au /spec-kitty.tasks)** : interrupteur **par prestataire** (data-model, research R-03,
plan IC-01 et IC-03) pour que les suites Jest parallèles sur base partagée ne s'influencent pas. Renforcement (garde
ouverte plus étroitement), consigné par WP06 dans ADR-308.

---

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Migration 0103 : table `gateway_v2_switch`, fonctions de lecture | WP01 | |
| T002 | Migration 0103 : garde CL070 sur les trois enveloppes | WP01 | |
| T003 | `post-roles.sql` : droits (aucun droit de table, deux EXECUTE) | WP01 | |
| T004 | pgTAP `tests_gateway_v2_guard.sql` | WP01 | |
| T005 | Suites pgTAP existantes de la passerelle : ouvrir l'interrupteur du prestataire | WP01 | |
| T006 | Contrat : `x-release: V2` et descriptions des opérations de la passerelle | WP02 | [P] |
| T007 | Contrat : `GATEWAY_V2_ONLY`, 422 sur `requestDebitAuthorityChange` | WP02 | [P] |
| T008 | Contrat : `cash_topup_offline` marqué `deprecated` | WP02 | [P] |
| T009 | Baseline de stabilité, types TypeScript et Dart régénérés | WP02 | |
| T010 | Test du contrat de la mission | WP02 | |
| T011 | `CL070` → `422 GATEWAY_V2_ONLY` et son test unitaire | WP03 | |
| T012 | Refus en amont de la bascule vers `EDGE` dans le service | WP03 | |
| T013 | Fixtures des suites existantes : interrupteur ouvert pour leur prestataire | WP03 | |
| T014 | Suite d'intégration du refus (US1, US2, NFR-002) | WP03 | |
| T015 | Matrices transverses et suites existantes de la bascule | WP03 | |
| T016 | Garde de démarrage du processus `edge` (production) | WP04 | |
| T017 | Garde de démarrage du processus `edge` (hors production, interrupteur) | WP04 | |
| T018 | Règle de production de la passerelle (`startup-guard.ts`) | WP04 | [P] |
| T019 | Tests de démarrage (API et passerelle) | WP04 | |
| T020 | Retrait du job `gateway-e2e` | WP05 | [P] |
| T021 | Garde du workflow déplacée dans une suite qui tourne en CI | WP05 | |
| T022 | `.github/CI.md` et commande manuelle | WP05 | |
| T023 | `sync_protocol.md` aligné | WP06 | [P] |
| T024 | `SPECIFICATION.md` : report des passages de la SPEC 2.0 cible | WP06 | [P] |
| T025 | ADR-308 et points ouverts (OP-N218, OP-N219, OP-N100 à N113) | WP06 | |
| T026 | Report dans `PROMPTS-A-ENVOYER.md` et `PRD.md`, note aux équipes clientes | WP06 | |

---

## Phase 1 — Fondations

## Work Package WP01: Garde en base de la passerelle (Priority: P0)

**Goal**: la base refuse l'inscription d'une passerelle, la bascule et l'accusé de bascule par CL070 tant que
l'interrupteur du prestataire est fermé ; aucun rôle applicatif ne peut l'ouvrir.
**Independent Test**: `pg_prove packages/ledger-sql/tests/tests_gateway_v2_guard.sql` vert ; toutes les suites
pgTAP vertes, dont la suite de référence générée inchangée.
**Prompt**: `tasks/WP01-garde-base.md`
**Requirement Refs**: FR-001, FR-002, NFR-002, C-001, C-002, C-006

### Included Subtasks
T001 Migration 0103 : table `gateway_v2_switch`, fonctions de lecture (WP01)
T002 Migration 0103 : garde CL070 sur les trois enveloppes (WP01)
T003 `post-roles.sql` : droits (WP01)
T004 pgTAP `tests_gateway_v2_guard.sql` (WP01)
T005 Suites pgTAP existantes de la passerelle : ouvrir l'interrupteur du prestataire (WP01)

### Implementation Notes
- Corps d'origine repris à l'identique (dernière définition), garde en tête. Aucun déclencheur.
- Les suites pgTAP de la passerelle ouvrent l'interrupteur dans leur transaction, sans changer leurs attentes.

### Dependencies
- Aucune.

### Risks & Mitigations
- Corps repris avec une différence → `diff` mécanique avec la définition d'origine, montré au relecteur.
- Migration qui nomme un rôle → droits dans `post-roles.sql` seulement ; rejeu sur cluster vierge.

---

## Work Package WP02: Contrat marqué V2 (Priority: P0)

**Goal**: opérations de la passerelle marquées V2, refus documenté, réglage de recharge hors ligne obsolète, sans rien
retirer ; baseline et types générés à jour.
**Independent Test**: `node tools/contract-stability/check.mjs` et le test du contrat de la mission verts.
**Prompt**: `tasks/WP02-contrat-v2.md`
**Requirement Refs**: FR-004, FR-007, C-003

### Included Subtasks
T006 Contrat : `x-release: V2` et descriptions (WP02)
T007 Contrat : `GATEWAY_V2_ONLY`, 422 (WP02)
T008 Contrat : `cash_topup_offline` `deprecated` (WP02)
T009 Baseline, types régénérés (WP02)
T010 Test du contrat de la mission (WP02)

### Dependencies
- Aucune.

### Risks & Mitigations
- Retrait involontaire d'un champ ou d'un code → test de diff du contrat.

---

## Work Package WP05: CI sans la passerelle (Priority: P2)

**Goal**: la CI ne lance plus les preuves de bout en bout de la passerelle ; la garde utile du workflow tourne encore.
**Independent Test**: suite de garde du workflow verte dans un job restant ; workflow valide.
**Prompt**: `tasks/WP05-ci-sans-passerelle.md`
**Requirement Refs**: FR-010, NFR-003

### Included Subtasks
T020 Retrait du job `gateway-e2e` (WP05)
T021 Garde du workflow déplacée (WP05)
T022 `.github/CI.md` et commande manuelle (WP05)

### Dependencies
- Aucune.

---

## Phase 2 — API et démarrage

## Work Package WP03: API, bascule vers une passerelle refusée (Priority: P1)

**Goal**: `CL070` → `422 GATEWAY_V2_ONLY` ; la demande de bascule vers `EDGE` est refusée en amont sans demande
d'approbation ; les suites existantes de la passerelle restent vertes en ouvrant l'interrupteur de leur prestataire.
**Independent Test**: suite `gateway-v2-refused.spec.ts` verte ; `test/integration/debit-authority/` et
`test/integration/edge/` vertes.
**Prompt**: `tasks/WP03-api-refus-bascule.md`
**Requirement Refs**: FR-002, FR-003, FR-006, NFR-001, NFR-002

### Included Subtasks
T011 `CL070` → `422 GATEWAY_V2_ONLY` (WP03)
T012 Refus en amont dans le service (WP03)
T013 Fixtures des suites existantes (WP03)
T014 Suite d'intégration du refus (WP03)
T015 Matrices transverses et suites existantes (WP03)

### Dependencies
- Depends on WP01 (fonction `gateway_v2_enabled`, CL070), WP02 (code `GATEWAY_V2_ONLY` dans les types générés).

---

## Work Package WP04: Démarrage refusé en production (Priority: P1)

**Goal**: le processus `edge` de l'API et la passerelle refusent de démarrer en production avant d'ouvrir un port ;
`edge` refuse aussi hors production tant qu'aucun interrupteur n'est ouvert.
**Independent Test**: `test/integration/edge/process/` et les tests de démarrage de `apps/gateway/test/startup/`
verts.
**Prompt**: `tasks/WP04-demarrage-refuse.md`
**Requirement Refs**: FR-005, C-004

### Included Subtasks
T016 Garde `edge` en production (WP04)
T017 Garde `edge` hors production (WP04)
T018 Règle de production de la passerelle (WP04)
T019 Tests de démarrage (WP04)

### Dependencies
- Depends on WP01 (`gateway_v2_any_enabled`), WP03 (fixtures qui ouvrent l'interrupteur avant `startEdge`).

---

## Phase 3 — Documents normatifs et consignation

## Work Package WP06: Documents normatifs et dette consignée (Priority: P2)

**Goal**: `sync_protocol.md` et `SPECIFICATION.md` décrivent la V1 sans passerelle ni recharge en espèces hors ligne ;
ADR-308, OP-N218, OP-N219 écrits ; OP-N100 à N113 reclassés V2 ; report dans PROMPTS et PRD ; note aux équipes.
**Independent Test**: relecture des sections listées ; aucun passage ne décrit la passerelle ou la recharge en
espèces hors ligne comme V1 (SC-005).
**Prompt**: `tasks/WP06-documents-normatifs.md`
**Requirement Refs**: FR-008, FR-009, FR-011, C-003, C-006

### Included Subtasks
T023 `sync_protocol.md` (WP06)
T024 `SPECIFICATION.md` (WP06)
T025 ADR-308 et points ouverts (WP06)
T026 PROMPTS, PRD, note aux équipes (WP06)

### Dependencies
- Depends on WP01, WP02, WP03, WP04, WP05 (l'ADR et les points ouverts citent les tests et les noms livrés).

---

## Dependency & Execution Summary

- **Sequence**: WP01, WP02, WP05 en parallèle → WP03 → WP04 → WP06.
- **Parallelization**: 3 lots au départ ; WP05 est indépendant de tout.
- **MVP Scope**: WP01 (la garde en base porte FR-001 et FR-002).

---

## Requirements Coverage Summary

| Requirement ID | Covered By Work Package(s) |
|---|---|
| FR-001 | WP01 |
| FR-002 | WP01, WP03 |
| FR-003 | WP03 |
| FR-004 | WP02 |
| FR-005 | WP04 |
| FR-006 | WP03 (déjà refusée depuis la mission 7, R-01 : preuve par test d'un lot mixte, T015) |
| FR-007 | WP02 |
| FR-008 | WP06 |
| FR-009 | WP06 |
| FR-010 | WP05 |
| FR-011 | WP06 |
| NFR-001 | WP03 |
| NFR-002 | WP01, WP03 |
| NFR-003 | WP05 |
| C-001 | WP01 |
| C-002 | WP01 |
| C-003 | WP02, WP06 |
| C-004 | WP04 |
| C-006 | WP01, WP06 |
