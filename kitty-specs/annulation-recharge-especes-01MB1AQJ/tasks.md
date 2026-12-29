# Work Packages: Annulation et correction d'une recharge en espèces

**Inputs**: `spec.md`, `plan.md`, `interfaces.md`, `data-model.md`, `contracts/contract-delta.md`
**Tests**: exigés par la spécification (test d'abord).

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | SPEC 1.10 | WP01 |  |
| T002 | ADR-475 | WP01 |  |
| T003 | Points ouverts | WP01 |  |
| T004 | Tests qui échouent d'abord | WP02 |  |
| T005 | Table et fonctions | WP02 |  |
| T006 | Annulation admise sous preuve | WP02 |  |
| T007 | Plafonds sur le net | WP02 |  |
| T008 | Droits et preuve | WP02 |  |
| T009 | Deux opérations | WP03 | [P] |
| T010 | Liste des validations sur place | WP03 | [P] |
| T011 | Types, stabilité et balayages | WP03 | [P] |
| T012 | Tests qui échouent d'abord | WP04 |  |
| T013 | Accès et validation | WP04 |  |
| T014 | Transaction | WP04 |  |
| T015 | Refus, rejeu et audit | WP04 |  |
| T016 | Concurrence et mesure | WP04 |  |
| T017 | Inventaire des lecteurs de recharges | WP05 | [P] |
| T018 | Frais du partenaire et console | WP05 | [P] |
| T019 | Relevés, graphiques et couverture | WP05 | [P] |
| T020 | Historique du festivalier | WP05 | [P] |
| T021 | Tests qui échouent d'abord | WP06 |  |
| T022 | File en base | WP06 |  |
| T023 | Envoi | WP06 |  |
| T024 | Textes | WP06 |  |
| T025 | Suivi et production | WP06 |  |
| T026 | Route de lecture | WP07 | [P] |
| T027 | Écran | WP07 | [P] |
| T028 | Langues et accès | WP07 | [P] |
| T029 | Parcours complet | WP08 |  |
| T030 | Mesures finales | WP08 |  |
| T031 | Documents et note aux équipes | WP08 |  |
| T032 | Relecture humaine | WP08 |  |

## Work Package WP01: Règles écrites avant le code (Priority: P1)

**Goal**: La SPEC dit la règle complète avant qu'une ligne de code la porte.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP01-regles-ecrites.md`
**Requirement Refs**: C-001, C-003, C-004, C-006

### Included Subtasks

T001 SPEC 1.10 (WP01)
T002 ADR-475 (WP01)
T003 Points ouverts (WP01)

### Dependencies

- None

## Work Package WP02: Preuve et gardes en base (Priority: P1)

**Goal**: La base refuse toute annulation d'une recharge en espèces qui n'est pas une correction complète et prouvée.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP02-correction-en-base.md`
**Requirement Refs**: FR-002, FR-004, FR-005, FR-006, FR-007, FR-008, FR-010, FR-011, FR-012, FR-013, NFR-002, C-003, C-007

### Included Subtasks

T004 Tests qui échouent d'abord (WP02)
T005 Table et fonctions (WP02)
T006 Annulation admise sous preuve (WP02)
T007 Plafonds sur le net (WP02)
T008 Droits et preuve (WP02)

### Dependencies

- Depends on WP01

## Work Package WP03: Contrat (Priority: P1)

**Goal**: Le contrat porte les trois ajouts acceptés, et rien d'autre.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP03-contrat.md`
**Requirement Refs**: FR-009, FR-018, FR-019, C-002

### Included Subtasks

T009 Deux opérations (WP03)
T010 Liste des validations sur place (WP03)
T011 Types, stabilité et balayages (WP03)

### Dependencies

- Depends on WP01

## Work Package WP04: Opération de guichet (Priority: P1)

**Goal**: Le terminal corrige ou annule une recharge en espèces en une seule requête.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP04-operation-guichet.md`
**Requirement Refs**: FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-017, FR-019, NFR-001, NFR-003

### Included Subtasks

T012 Tests qui échouent d'abord (WP04)
T013 Accès et validation (WP04)
T014 Transaction (WP04)
T015 Refus, rejeu et audit (WP04)
T016 Concurrence et mesure (WP04)

### Dependencies

- Depends on WP02, WP03

## Work Package WP05: Calculs et relevés (Priority: P1)

**Goal**: Une recharge annulée ne compte plus nulle part comme une recharge.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP05-calculs-et-releves.md`
**Requirement Refs**: FR-012, FR-016

### Included Subtasks

T017 Inventaire des lecteurs de recharges (WP05)
T018 Frais du partenaire et console (WP05)
T019 Relevés, graphiques et couverture (WP05)
T020 Historique du festivalier (WP05)

### Dependencies

- Depends on WP02

## Work Package WP06: Message au festivalier (Priority: P2)

**Goal**: Le festivalier qui a un compte reçoit un seul message ; un échec d'envoi ne touche jamais l'argent.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP06-message-festivalier.md`
**Requirement Refs**: FR-014, FR-015, FR-016, FR-020, FR-021, NFR-004, NFR-005, C-005

### Included Subtasks

T021 Tests qui échouent d'abord (WP06)
T022 File en base (WP06)
T023 Envoi (WP06)
T024 Textes (WP06)
T025 Suivi et production (WP06)

### Dependencies

- Depends on WP02, WP04

## Work Package WP07: Liste des corrections (Priority: P2)

**Goal**: Un superviseur ou l'administrateur de l'organisateur voit qui a corrigé quoi, et qui l'a validé.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP07-consultation.md`
**Requirement Refs**: FR-018, NFR-005

### Included Subtasks

T026 Route de lecture (WP07)
T027 Écran (WP07)
T028 Langues et accès (WP07)

### Dependencies

- Depends on WP02, WP03

## Work Package WP08: Preuves de bout en bout et documents (Priority: P1)

**Goal**: La mission est prouvée d'un bout à l'autre et transmise.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP08-preuves-et-documents.md`
**Requirement Refs**: FR-013, FR-016, NFR-001, NFR-002, NFR-003, NFR-004, C-006

### Included Subtasks

T029 Parcours complet (WP08)
T030 Mesures finales (WP08)
T031 Documents et note aux équipes (WP08)
T032 Relecture humaine (WP08)

### Dependencies

- Depends on WP01, WP04, WP05, WP06, WP07

## Ordre

WP01, puis WP02 et WP03 ensemble, puis WP04, WP05 et WP07 ensemble, puis WP06, enfin WP08. Premier résultat utile : WP01 à WP04.
