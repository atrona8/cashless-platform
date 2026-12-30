# Work Packages: Pertes « Autre »

**Inputs**: `spec.md`, `plan.md`, `interfaces.md`, `data-model.md`, `contracts/contract-delta.md`
**Tests**: exigés par la spécification (test d'abord).

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | SPEC 1.11 | WP01 |  |
| T002 | ADR-477 | WP01 |  |
| T003 | Points ouverts | WP01 |  |
| T004 | Tests qui échouent d'abord | WP02 |  |
| T005 | Règle et perte groupée | WP02 |  |
| T006 | Annulation sous preuve | WP02 |  |
| T007 | Verrous | WP02 |  |
| T008 | Droits et preuve | WP02 |  |
| T009 | Trois opérations et champs facultatifs | WP03 |  |
| T010 | Types, stabilité et balayages | WP03 |  |
| T011 | Test de bornage | WP03 |  |
| T012 | Tests qui échouent d'abord | WP04 |  |
| T013 | Perte simple et perte groupée | WP04 |  |
| T014 | Annulation | WP04 |  |
| T015 | Listes et trace | WP04 |  |
| T016 | Concurrence et mesure | WP04 |  |
| T017 | Écarts | WP05 |  |
| T018 | Pertes en vigueur | WP05 |  |
| T019 | Approbations et langues | WP05 |  |
| T020 | Parcours complet | WP06 |  |
| T021 | Preuves et relecture | WP06 |  |

## Work Package WP01: Règles écrites avant le code (Priority: P1)

**Goal**: La SPEC dit la règle complète avant qu'une ligne de code la porte.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP01-regles-ecrites.md`
**Requirement Refs**: C-001, C-003, C-004

### Included Subtasks

T001 SPEC 1.11 (WP01)
T002 ADR-477 (WP01)
T003 Points ouverts (WP01)

### Dependencies

- None

## Work Package WP02: Preuves et gardes en base (Priority: P1)

**Goal**: Quelle que soit la voie d'écriture, la base ne laisse jamais une perte dépasser le reste imputable, ni une perte s'annuler sans preuve.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP02-base.md`
**Requirement Refs**: FR-001, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, NFR-001, C-001, C-003, C-005

### Included Subtasks

T004 Tests qui échouent d'abord (WP02)
T005 Règle et perte groupée (WP02)
T006 Annulation sous preuve (WP02)
T007 Verrous (WP02)
T008 Droits et preuve (WP02)

### Dependencies

- Depends on WP01

## Work Package WP03: Contrat (Priority: P1)

**Goal**: Le contrat porte les cinq ajouts de la liste, et rien d'autre.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP03-contrat.md`
**Requirement Refs**: C-002

### Included Subtasks

T009 Trois opérations et champs facultatifs (WP03)
T010 Types, stabilité et balayages (WP03)
T011 Test de bornage (WP03)

### Dependencies

- Depends on WP01

## Work Package WP04: Demandes, annulation et liste (Priority: P1)

**Goal**: Deux personnes passent en perte ou annulent une perte par l'API, et chaque refus dit quoi faire.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP04-api.md`
**Requirement Refs**: FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-011, FR-013, NFR-001, NFR-002

### Included Subtasks

T012 Tests qui échouent d'abord (WP04)
T013 Perte simple et perte groupée (WP04)
T014 Annulation (WP04)
T015 Listes et trace (WP04)
T016 Concurrence et mesure (WP04)

### Dependencies

- Depends on WP02, WP03

## Work Package WP05: Écrans du back-office (Priority: P2)

**Goal**: L'administrateur voit la voie possible de chaque achat, demande une perte groupée ou une annulation, et comprend chaque refus.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP05-ecrans.md`
**Requirement Refs**: FR-002, FR-014, NFR-003

### Included Subtasks

T017 Écarts (WP05)
T018 Pertes en vigueur (WP05)
T019 Approbations et langues (WP05)

### Dependencies

- Depends on WP03

## Work Package WP06: Preuves et documents (Priority: P2)

**Goal**: La mission est prouvée de bout en bout et prête à relire par une personne.
**Independent Test**: critères de la Definition of Done du prompt.
**Prompt**: `tasks/WP06-preuves-et-documents.md`
**Requirement Refs**: NFR-001, NFR-002, C-006

### Included Subtasks

T020 Parcours complet (WP06)
T021 Preuves et relecture (WP06)

### Dependencies

- Depends on WP04, WP05
