# Implementation Plan: Annulation et correction d'une recharge en espèces (mission RE)

**Branch**: `feat/annulation-recharge-especes` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/annulation-recharge-especes-01MB1AQJ/spec.md`

## Summary

Une seule opération de guichet corrige ou annule une recharge en espèces. La base tient les règles : une ligne de correction, que l'application ne peut pas écrire elle-même, est la preuve sans laquelle elle refuse l'annulation. Un message part ensuite au festivalier par la file d'envoi existante.

## Technical Context

**Language/Version**: TypeScript 5 sur Node 22 (API NestJS, back-office Next.js) ; SQL et PL/pgSQL PostgreSQL 17
**Primary Dependencies**: aucune nouvelle ; existantes : NestJS, `pg`, pgTAP, client WhatsApp et envoi SMS du dépôt
**Storage**: PostgreSQL 17 ; migrations `0165` (correction) et `0166` (messages au festivalier) ; droits dans `post-roles.sql`
**Testing**: pgTAP, Jest (unité, intégration, parcours complet, concurrence), test de stabilité du contrat, back-office
**Target Platform**: serveur Linux ; poste macOS avec Docker pour le développement
**Project Type**: web (API, back-office) avec base de données et contrat partagés
**Performance Goals**: correction p95 < 1 s avec 50 terminaux ; moins de 5 % sur le temps médian d'une vente ou d'une recharge
**Constraints**: contrat limité à [contract-delta.md](contracts/contract-delta.md) ; migrations livrées jamais modifiées ; aucun envoi payant réel
**Scale/Scope**: 2 opérations de contrat, 2 migrations, 1 écran du back-office, 3 calculs corrigés

## Charter Check

Pas de charte dans le dépôt : section sans objet. Règles appliquées : `CLAUDE.md` et SPEC §0.3.

| Règle de `CLAUDE.md` | Respect |
|---|---|
| Écart de sécurité soumis avant le code | Aucun affaiblissement. La liste fermée d'ADR-447 s'ouvre d'un type, sous preuve en base (ADR-471, décidé) |
| Aucun faux en production | Envois simulés déjà refusés au démarrage de production ; le test est étendu au nouveau message |
| Dette nommée | OP-N452 levé, OP-N430 levé pour moitié ; nouveaux points : achat « Autre » sans correction, langue du festivalier inconnue |
| Contrat | Trois ajouts acceptés par le porteur le 29/12/2026 |

## Décisions de conception

| # | Décision | Raison |
|---|---|---|
| P1 | Table `cash_topup_correction`, écrite par la seule fonction `begin_cash_topup_correction` | L'application ne peut pas fabriquer la preuve (modèle d'ADR-448) |
| P2 | La fonction contrôle session ouverte, caissier de la session, même terminal, bracelet, superviseur distinct et jeton consommé dans la même transaction | FR-006 à FR-008 et FR-011 tenus sans l'API |
| P3 | Ordre : preuve, **bonne recharge, puis annulation** | Le solde ne passe jamais sous zéro ; frais et caution restent |
| P4 | Au `COMMIT`, la base exige que la correction soit complète et que l'annulation soit l'inverse exact | Tout ou rien, même en écriture directe |
| P5 | `check_wallet_limits` et `wallet_topup_headroom` ne comptent plus une recharge annulée, ni celle qu'une correction de la même transaction remplace | Sinon la bonne recharge est refusée au plafond ; le montant corrigé étant plus petit, le net ne monte jamais |
| P6 | La bonne recharge ne reprend ni frais d'activation ni caution | Ils ont été pris sur la recharge erronée et restent dus |
| P7 | Les deux écritures sont rattachées à la session | Le comptage devient périmé (ADR-421) sans règle nouvelle |
| P8 | Assiette des frais du partenaire et console : une recharge annulée est exclue | FR-012 ; les graphiques le font déjà |
| P9 | Message mis en file dans la même transaction, envoyé par `notifier` : WhatsApp si configuré, sinon SMS ; SMS aussi après un échec définitif de WhatsApp | FR-014 ; un échec d'envoi ne touche pas l'argent |
| P10 | Table de messages propre au festivalier, séparée de celle du personnel | Numéros de téléphone et droits différents ; purge à 30 jours |
| P11 | Texte en français : la base ne connaît pas la langue d'un festivalier | Limite notée comme point ouvert ; les cinq textes sont écrits d'avance |
| P12 | Verrous : terminal, session, bracelet, soldes ; l'ordre d'une recharge | Pas d'interblocage avec une vente, une recharge ou une fermeture |

## Limite de la preuve en base

Le PIN du superviseur est vérifié par l'API et par Keycloak ; la base enregistre la validation, elle ne peut pas vérifier le PIN. Une API
entièrement compromise pourrait donc fabriquer une validation. La base refuse tout de même une correction hors session ouverte, hors
terminal, sans superviseur habilité et distinct, au-delà du solde, inexacte ou répétée. Cette limite est celle de toutes les validations
sur place (ADR-362) ; la User Story 3 et FR-011 se lisent ainsi. Limite acceptée et consignée par le porteur le 29/12/2026 (OP-N456).

## Déroulement d'une correction

```mermaid
sequenceDiagram
    actor C as Caissier
    actor S as Superviseur
    participant API
    participant Base
    C->>API: Bracelet relu, bon montant, motif
    S->>API: Validation sur place (usage unique)
    API->>Base: Preuve de correction
    Base->>Base: Session, terminal, personnes, bracelet
    API->>Base: Bonne recharge, puis annulation de la mauvaise
    alt solde suffisant et tout concorde
        Base-->>API: Validé, message en file
        API-->>C: Nouveau solde
    else refus
        Base-->>API: Rien n'est écrit
        API-->>C: Motif du refus
    end
```

## Project Structure

### Documentation (this mission)

```
kitty-specs/annulation-recharge-especes-01MB1AQJ/
├── plan.md, research.md, data-model.md, quickstart.md
├── contracts/contract-delta.md
└── tasks.md   # créé par /spec-kitty.tasks
```

### Source Code (repository root)

```
packages/ledger-sql/migrations/0165_*.sql, 0166_*.sql ; post-roles.sql ; tests/
packages/contracts/openapi.yaml
apps/api/src/topups/desk/        # correction, à côté de la recharge
apps/api/src/approval/issue/     # nouvelle opération validable
apps/api/src/closing/calculators/, apps/api/src/operator-console/
apps/api/src/notifier/, apps/api/src/whatsapp/
apps/back-office/src/features/   # liste des corrections
docs/                            # SPEC, ADR, points ouverts, note aux équipes
```

**Structure Decision**: aucun module nouveau au premier niveau ; la correction vit à côté de la recharge au guichet, dont elle reprend l'accès et les verrous.

## Implementation Concern Map

### IC-01 — Règles écrites

- **Purpose**: réécrire la SPEC (§3.4, §5.3, §6.3, §8.5, §11.2, §13.5, §18.5) et l'ADR avant le code.
- **Relevant requirements**: C-003, C-004
- **Affected surfaces**: `docs/SPECIFICATION.md`, `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`
- **Sequencing/depends-on**: none
- **Risks**: une règle oubliée laisse la SPEC contredire la base.

### IC-02 — Preuve et gardes en base

- **Purpose**: refuser toute annulation de recharge en espèces sans correction complète, et corriger les plafonds.
- **Relevant requirements**: FR-002, FR-004 à FR-008, FR-010 à FR-013, NFR-002, NFR-003, C-007
- **Affected surfaces**: `packages/ledger-sql/migrations/0165_*.sql`, `post-roles.sql`, `packages/ledger-sql/tests/`
- **Sequencing/depends-on**: IC-01
- **Risks**: argent et droits ; relecture par une personne obligatoire.

### IC-03 — Contrat et opération de guichet

- **Purpose**: servir la correction et l'annulation au terminal.
- **Relevant requirements**: FR-001 à FR-010, FR-017, FR-019, NFR-001, C-002
- **Affected surfaces**: `packages/contracts/openapi.yaml`, `apps/api/src/topups/desk/`, `apps/api/src/approval/issue/`
- **Sequencing/depends-on**: IC-02, accord du porteur sur le contrat
- **Risks**: le jeton du superviseur doit être lié au montant et à la recharge.

### IC-04 — Calculs et relevés

- **Purpose**: ne plus compter une recharge annulée.
- **Relevant requirements**: FR-012, FR-016
- **Affected surfaces**: `apps/api/src/closing/calculators/operator-fee.ts`, `apps/api/src/operator-console/`, `apps/api/src/statements/`, `apps/api/src/customer-app/`
- **Sequencing/depends-on**: IC-02
- **Risks**: un calcul oublié ; inventaire complet dans [research.md](research.md).

### IC-05 — Message au festivalier

- **Purpose**: premier envoi hors code de connexion vers un festivalier.
- **Relevant requirements**: FR-014, FR-015, NFR-004, NFR-005, C-005
- **Affected surfaces**: `packages/ledger-sql/migrations/0166_*.sql`, `apps/api/src/notifier/`, `apps/api/src/whatsapp/`
- **Sequencing/depends-on**: IC-02
- **Risks**: données personnelles ; modèle de message à faire accepter par Meta.

### IC-06 — Consultation

- **Purpose**: montrer les corrections d'un événement, par caissier et par superviseur.
- **Relevant requirements**: FR-018, NFR-005
- **Affected surfaces**: contrat, `apps/api/src/topups/desk/`, `apps/back-office/src/features/`
- **Sequencing/depends-on**: IC-03
- **Risks**: ne pas montrer le théorique de la caisse au caissier.

### IC-07 — Preuves de bout en bout

- **Purpose**: parcours complet, concurrence, mesure, documentation et note aux équipes des applications.
- **Relevant requirements**: SC-001 à SC-004, NFR-001 à NFR-004, C-006
- **Affected surfaces**: `apps/api/test/integration/`, `docs/`
- **Sequencing/depends-on**: IC-01 à IC-06
- **Risks**: base de test partagée ; suites en série sur une même base.
