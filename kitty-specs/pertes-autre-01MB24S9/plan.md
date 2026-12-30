# Implementation Plan: Pertes « Autre » (mission PE)

**Branch**: `feat/pertes-autre` (à partir de RE, PR #93) | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/pertes-autre-01MB24S9/spec.md`

## Summary

La base refuse une perte simple tant qu'une caisse en manque a d'autres achats du même moyen sans issue. Une demande groupée passe tous les achats restants en une seule écriture. Une perte s'annule en entier, à deux, quand l'argent arrive. Les preuves sont écrites par la base ; l'API et l'écran expliquent les refus.

## Technical Context

**Language/Version**: TypeScript 5 sur Node 22 (API NestJS, back-office Next.js) ; SQL et PL/pgSQL PostgreSQL 17
**Primary Dependencies**: aucune nouvelle
**Storage**: PostgreSQL 17 ; migration `0168` ; droits dans `post-roles.sql` section 44
**Testing**: pgTAP, Jest (unité, intégration, concurrence), stabilité du contrat, tests du back-office
**Target Platform**: serveur Linux ; poste macOS avec Docker pour le développement
**Project Type**: web (API, back-office) avec base de données et contrat partagés
**Performance Goals**: demande ou validation, p95 < 1 s pour une session de 500 achats
**Constraints**: contrat limité à [contract-delta.md](contracts/contract-delta.md) ; migrations livrées jamais modifiées
**Scale/Scope**: 1 migration, 3 opérations de contrat, 1 écran complété

## Charter Check

Pas de charte dans le dépôt. Règles appliquées : `CLAUDE.md` et SPEC §0.3.

| Règle de `CLAUDE.md` | Respect |
|---|---|
| Écart de sécurité soumis avant le code | Aucun affaiblissement prévu. La liste fermée d'ADR-447 s'ouvre à la seule perte « Autre », sous preuve en base : annulation à deux décidée par le porteur (ADR-420, 23/12/2026) |
| Aucun faux en production | Aucun faux ajouté |
| Dette nommée | OP-N384 et OP-N386 levés ; nouveaux points dans WP01 |
| Contrat | Ajouts limités autorisés le 29/12/2026 ; liste exacte présentée au porteur avant toute fusion |

## Décisions de conception

| # | Décision | Raison |
|---|---|---|
| P1 | `other_payment.loss_tx_id` reste le lien d'une perte ; une perte groupée met la même écriture sur plusieurs achats | Écarts, rapprochement, photo et gardes existants marchent sans changer |
| P2 | Deux tables de preuve, écrites par la base seule : `other_payment_group_loss` et `other_payment_loss_cancellation` | L'application ne peut pas fabriquer la preuve (modèle de `0154` et `0165`) |
| P3 | La base relit la demande d'approbation (`APPROVED`, action, cible, charge) et les rôles actifs des deux personnes | FR-009 et FR-010 tenus sans l'API |
| P4 | L'unicité de `loss_tx_id` devient : unique, sauf perte groupée prouvée | Une même écriture ne couvre jamais deux pertes simples |
| P5 | Le reste imputable compte chaque écriture de perte une fois, et seulement celles en vigueur | Une perte groupée comptée par achat fausserait le plafond |
| P6 | Verrou de la session pris **en premier** : exclusif pour une perte ou une annulation, partagé pour un rapprochement | FR-011 ; deux imports de relevés ne s'attendent pas |
| P7 | Annulation : preuve ouverte, `REVERSAL` par le moteur, puis clôture de la preuve qui libère les achats ; jugée au `COMMIT` | Même forme que la correction d'une recharge (`0165`) |
| P8 | L'annulation n'est admise qu'en `LIVE` et `RECONCILING`, dans l'API et dans la base | En `SETTLING`, `A-TRANSIT` doit rester à 0 et aucun dépôt n'est admis : l'événement resterait bloqué |
| P9 | Liste des achats et montant figés dans la charge, recomparés à la validation | FR-005 ; un écart fait passer la demande `FAILED` |
| P10 | Aucun montant saisi pour une perte groupée ou une annulation | FR-004 |
| P11 | La liste des écarts dit la voie possible de chaque achat (`SINGLE`, `GROUP`, `NONE`) | L'écran n'essaie pas une demande refusée d'avance |

## Exemple chiffré

Achats Wave de 100 et 100, déclaré 100 : le payeur est chargé de 100 à la fermeture, reste imputable 100.

| Suite | Avant PE | Après PE |
|---|---|---|
| Le premier est passé en perte, puis l'argent du second arrive | Payeur chargé de 200 pour 100 manquants | Perte simple refusée ; le second se rapproche d'abord, reste 0 |
| Aucun n'arrive | Payeur chargé de 200, en deux pertes possibles | Une perte groupée de 100 ; payeur chargé de 200 en tout |
| Perte groupée, puis un arrive | Impossible à corriger | Annulation, rapprochement ; reste 0 ; payeur chargé de 100 |

## Déroulement

```mermaid
sequenceDiagram
    actor A as Première personne
    actor B as Seconde personne
    participant API
    participant Base
    A->>API: Demande de perte groupée, motif
    API->>Base: Achats restants et reste imputable, figés
    B->>API: Approuve
    API->>Base: Verrou de la session, liste et montant recomparés
    alt rien n'a changé
        API->>Base: Une écriture de perte, puis la preuve
        Base-->>API: Achats liés à la perte
    else changement
        Base-->>API: Refus, rien n'est écrit
    end
    Note over A,Base: L'argent d'un achat arrive plus tard
    A->>API: Demande d'annulation, motif
    B->>API: Approuve
    API->>Base: Preuve, écriture inverse, achats libérés
```

## Project Structure

### Documentation (this mission)

```
kitty-specs/pertes-autre-01MB24S9/
├── plan.md, research.md, data-model.md, interfaces.md, quickstart.md
├── contracts/contract-delta.md
└── tasks.md   # créé par /spec-kitty.tasks
```

### Source Code (repository root)

```
packages/ledger-sql/migrations/0168_other_loss_group_and_cancel.sql ; post-roles.sql ; tests/
packages/contracts/openapi.yaml
apps/api/src/other-payments/          # demandes, liste des pertes
apps/api/src/ledger/status-matrix.ts  # annulation d'une perte
apps/back-office/src/features/finance/, features/approvals/
docs/
```

**Structure Decision**: aucun module nouveau ; tout vit à côté de la perte actuelle.

## Implementation Concern Map

### IC-01 — Règles écrites

- **Purpose**: réécrire la SPEC (§3.4, §5.3, §5.4, §8.5, §11.3, §12.1, §13.5) et l'ADR avant le code.
- **Relevant requirements**: C-001, C-003, C-004
- **Affected surfaces**: `docs/SPECIFICATION.md`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`
- **Sequencing/depends-on**: none
- **Risks**: une règle oubliée laisse la SPEC contredire la base.

### IC-02 — Preuves et gardes en base

- **Purpose**: refuser une perte trop tôt, écrire une perte groupée, annuler une perte, sans jamais dépasser le reste imputable.
- **Relevant requirements**: FR-001, FR-003 à FR-012, NFR-001, C-001, C-003, C-005
- **Affected surfaces**: `packages/ledger-sql/`
- **Sequencing/depends-on**: IC-01
- **Risks**: argent, droits et interblocages ; relecture par une personne obligatoire.

### IC-03 — Contrat

- **Purpose**: porter les seuls ajouts de la liste.
- **Relevant requirements**: C-002
- **Affected surfaces**: `packages/contracts/`, `tools/contract-stability/`
- **Sequencing/depends-on**: IC-01
- **Risks**: un ajout de trop.

### IC-04 — Demandes et liste

- **Purpose**: servir la demande groupée, l'annulation, la liste des pertes et la voie possible de chaque écart.
- **Relevant requirements**: FR-001 à FR-005, FR-007 à FR-009, FR-013, NFR-001, NFR-002
- **Affected surfaces**: `apps/api/src/other-payments/`, `apps/api/src/ledger/status-matrix.ts`
- **Sequencing/depends-on**: IC-02, IC-03
- **Risks**: ordre des verrous entre l'écriture, les achats et la session.

### IC-05 — Écrans

- **Purpose**: demander, suivre et valider, en cinq langues.
- **Relevant requirements**: FR-002, FR-014, NFR-003
- **Affected surfaces**: `apps/back-office/src/features/finance/`, `apps/back-office/src/features/approvals/`
- **Sequencing/depends-on**: IC-03
- **Risks**: proposer une demande que la base refusera.

### IC-06 — Preuves et documents

- **Purpose**: parcours complet, mesure, documentation, fichiers à faire relire.
- **Relevant requirements**: SC-001 à SC-004, NFR-001, NFR-002, C-006
- **Affected surfaces**: `apps/api/test/`, `docs/`
- **Sequencing/depends-on**: IC-01 à IC-05
- **Risks**: base de test partagée.
