# Implementation Plan: Modèle d'argent unique (mission MU)

**Branch**: `feat/modele-unique` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/modele-unique-01MAMQCC/spec.md`

## Summary

Ne garder que le modèle `PLATFORM` dans la base, le serveur, le contrat, le back-office, le scénario de référence et la
démonstration ; livrer l'enregistrement du virement PSP → banque à deux personnes ; produire le schéma consolidé et le contrôler
en CI. Approche : la base refuse d'abord l'ancien modèle, puis les branches partent, puis la colonne `funds_model` est supprimée en
dernier, quand plus rien ne la lit. Mesures et choix : [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5 sur Node 22 (API NestJS, back-office Next.js) ; SQL et PL/pgSQL PostgreSQL 17 ; Python 3 (générateurs) ; Dart (types générés du contrat)
**Primary Dependencies**: aucune nouvelle ; existantes : NestJS, `pg`, pgTAP, `openapi-typescript`, générateur Dart du dépôt, `pg_dump` 17 du conteneur PostgreSQL
**Storage**: PostgreSQL 17 ; migrations `0146` et suivantes ; une table nouvelle (`psp_settlement`), une colonne retirée sur `event` et `ledger`
**Testing**: pgTAP (`packages/ledger-sql/tests`), scénario généré, Jest (API unité, intégration, scénario ; back-office), contrôle de stabilité du contrat, CI `ledger-tests.yml`
**Target Platform**: serveur Linux (production fermée, OP-B3) ; poste macOS avec Docker pour le développement
**Project Type**: web (API, back-office) avec base de données et contrat partagés
**Performance Goals**: paiement en ligne p95 ≤ 200 ms côté serveur, au plus +10 % par rapport à la mesure de référence (NFR-002) ; schéma consolidé produit et comparé en moins de 2 min (NFR-003)
**Constraints**: aucune règle d'argent nouvelle hors virement PSP ; contrat limité à la liste acceptée ; `.sql` générés, schéma d'origine et migrations fusionnées jamais modifiés ; aucune reprise de données
**Scale/Scope**: 16 fonctions, 4 vues et 1 déclencheur à reprendre ; 17 suites pgTAP sur 120 et 57 suites Jest de l’API sur 187 rejouées à adapter ; 2 opérations et 1 écran nouveaux

## Charter Check

Pas de charte dans le dépôt (`.kittify/charter/charter.yaml` absent) : section sans objet. Règles appliquées : `CLAUDE.md` et SPEC §0.3.

| Règle de `CLAUDE.md` | Respect |
|---|---|
| Écart de sécurité soumis avant le code | Aucun affaiblissement prévu. Les écarts trouvés renforcent (titulaire vérifié en base, rôles retirés) |
| Aucun faux en production | Aucun faux ajouté |
| Dette nommée | OP-N387 levé par la mission ; OP-N236, OP-N237 et OP-N378 inchangés |
| Fichiers `.sql` générés | Passer par `gen_tests.py`, `gen_golden.py`, `scenario_reference.json` |
| Contrat | Liste acceptée par le porteur le 24/12/2026 (`contracts/contract-delta.md`) |

## Décisions de conception

| # | Décision | Raison |
|---|---|---|
| P1 | `funds_model` est **supprimée** de `event` et de `ledger`, en dernier | Une colonne figée garderait un cas à lire partout ; supprimée, l'ancien modèle ne peut plus s'écrire |
| P2 | Première migration : arrêt avec un message clair si une ligne `LEGACY` existe, puis défaut et contrainte sur `PLATFORM` | FR-005 : ni conversion ni perte en silence ; les lots suivants travaillent dans le modèle unique avant le retrait de la colonne |
| P3 | La base vérifie que le titulaire de `A-BANQUE`, des `A-PSP-*` et de `ledger.funds_holder_id` est la partie plateforme (grands livres d'événement et d'organisateur) | Sans ce contrôle, retirer la colonne laisserait recréer l'ancien modèle à la main : FR-002 ne serait pas tenu. Renforcement |
| P4 | Virement PSP : table `psp_settlement` écrite par une fonction `SECURITY DEFINER`, dans la transaction de l'écriture ; unicité (grand livre, PSP, référence normalisée) | Le refus de double saisie tient en base, même sous concurrence ; un virement groupé garde la même référence dans plusieurs grands livres |
| P5 | Virement PSP : action d'approbation `PSP_SETTLEMENT`, sur le modèle de `cash-deposit-action.ts`, rôle `PLATFORM_ADMIN` comme `desk-debt-writeoff-action.ts` | Mécanique éprouvée : auteur ≠ valideur au service (`guardDecision`, `403`, la demande reste en attente) et en base, exécution une seule fois |
| P6 | Statuts admis pour le virement inchangés (`LIVE`, `RECONCILING`) | C-001. Conséquence : l'argent des PSP doit être viré avant `SETTLING`, comme le veut ADR-309 |
| P7 | Un seul module d'aide aux tests ouvre un grand livre conforme (parties, titulaires, `C-CONVERSION`) ; les tests l'appellent au lieu d'insérer leurs comptes | La cause des échecs mesurés est la même partout : un grand livre monté à la main |
| P8 | Schéma consolidé : `pg_dump --schema-only` du client 17, normalisé (lignes `\restrict` aléatoires, version, propriétaire retirés), dans `packages/ledger-sql/schema_consolide.sql`, produit et comparé par `check:schema` | Aucun outil nouveau ; `pg_dump` 17 est déjà en CI |
| P9 | L'option `--from-xlsx` de `gen_golden.py` est retirée | Le classeur joue l'ancien modèle ; `scenario_reference.json` est la seule source |
| P10 | Une personne de la plateforme atteint une demande `PSP_SETTLEMENT` rattachée à un prestataire : le serveur retrouve le prestataire en base, comme `PayoutTargets` (ADR-413), pour cette seule action ; connexion récente exigée | Constat du 24/12/2026 : `/approval-requests` ne sert à la plateforme que ses propres demandes (reste d'OP-N237). Sans ce chemin, ADR-429 serait inapplicable par l'API. Aucune autre action n'est ouverte. **Accord du porteur donné le 24/12/2026 (ADR-430, OP-N388)** |

## Déroulement du virement PSP

```mermaid
sequenceDiagram
    actor A as Administrateur plateforme 1
    actor B as Administrateur plateforme 2
    participant API
    participant Base
    A->>API: Demander un virement (PSP, montant net, référence)
    API->>Base: Demande PENDING, audit
    API-->>A: 202, rien n'est écrit
    B->>API: Approuver
    API->>Base: Auteur différent, rôle, référence unique
    alt solde du PSP suffisant et statut admis
        Base->>Base: PSP_SETTLEMENT : A-BANQUE +, A-PSP −
        API-->>B: Exécutée
    else refus
        API-->>B: Demande FAILED, aucun solde changé
    end
```

## Project Structure

### Documentation (this mission)

```
kitty-specs/modele-unique-01MAMQCC/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/contract-delta.md
├── interfaces.md            # noms, codes et répartition des fichiers communs aux lots
└── tasks.md                 # produit par /spec-kitty.tasks
```

### Source Code (repository root)

```
packages/ledger-sql/
├── migrations/0146…              # garde, fonctions et vues, virement PSP, retrait de la colonne
├── post-roles.sql                # droits de psp_settlement ; droits de funds_model retirés
├── scenario_reference.json, gen_golden.py, gen_tests.py   # sources des .sql générés
├── schema_consolide.sql          # nouveau, produit, lecture seule
├── scripts/check-schema.sh       # nouveau
└── tests/
packages/contracts/               # openapi.yaml, types TypeScript et Dart générés
tools/contract-stability/         # contract-baseline.json
apps/api/src/
├── ledger/                       # types, moteur, constructeurs sans fundsModel
├── payouts/, cash-sessions/, other-payments/, closing/, events/
└── psp-settlements/              # nouveau : action, contrôleur, liste
apps/api/test/support/            # aide unique d'ouverture d'un grand livre
apps/back-office/src/features/    # finance, payouts, royalty, approvals ; psp-settlements (nouveau)
tools/demo-data/, tools/activite-simulee/
docs/passation-MU/                # fiche des agents ; protection/WPxx.md puis table-protection.md (FR-007)
.github/workflows/ledger-tests.yml
```

**Structure Decision**: structure existante du monorepo ; seuls modules nouveaux : `apps/api/src/psp-settlements/` et
`apps/back-office/src/features/psp-settlements/`.

## Complexity Tracking

Sans objet (aucune charte, aucune dérogation).

## Implementation Concern Map

### IC-01 — Base : garde de l'ancien modèle et titulaires

- **Purpose**: Refuser l'ancien modèle en base avant d'en retirer les branches (P2, P3).
- **Relevant requirements**: FR-001, FR-002, FR-005
- **Affected surfaces**: `packages/ledger-sql/migrations/0146_*.sql`, `packages/ledger-sql/tests/`
- **Sequencing/depends-on**: none
- **Risks**: Fait échouer 17 suites pgTAP et 57 suites Jest tant que IC-02 n'est pas fait : à fusionner ensemble. Relecture humaine.

### IC-02 — Tests dans le modèle unique et table de protection

- **Purpose**: Ouvrir partout un grand livre conforme et prouver qu'aucune règle ne perd son test (P7).
- **Relevant requirements**: FR-007, NFR-005
- **Affected surfaces**: `apps/api/test/support/`, `apps/api/test/integration/**`, `packages/ledger-sql/tests/`, `packages/ledger-sql/gen_tests.py`, `docs/passation-MU/protection/`
- **Sequencing/depends-on**: IC-01
- **Risks**: Tentation d'affaiblir un test pour le faire passer ; chaque attente changée cite sa règle dans la table.

### IC-03 — Scénario de référence

- **Purpose**: Réécrire le scénario chiffré dans le modèle unique et l'ordre d'ADR-309, d'abord rouge sur l'existant.
- **Relevant requirements**: FR-006, NFR-001
- **Affected surfaces**: `scenario_reference.json`, `gen_golden.py`, `moteur_ecritures_reference.py`, `apps/api/test/scenario/`
- **Sequencing/depends-on**: IC-01
- **Risks**: Montants recalculés : contrôle par une seconde méthode (somme des droits = argent reçu moins frais PSP). Garder le cas d'un versement échoué puis refait. Relecture humaine.

### IC-04 — Fonctions et vues sans double cas

- **Purpose**: Retirer les branches des 16 fonctions, 4 vues et du déclencheur.
- **Relevant requirements**: FR-003, FR-004
- **Affected surfaces**: `packages/ledger-sql/migrations/`, `packages/ledger-sql/post-roles.sql`
- **Sequencing/depends-on**: IC-01, IC-02, IC-03
- **Risks**: Repartir de la dernière définition réelle (`pg_get_functiondef`), pas d'une migration ancienne. Droits à revérifier après chaque reprise. Relecture humaine.

### IC-05 — Serveur sans double cas

- **Purpose**: Retirer `fundsModel` du moteur, des versements, de la dette du guichet et des achats « Autre ».
- **Relevant requirements**: FR-003, FR-004
- **Affected surfaces**: `apps/api/src/ledger/`, `payouts/`, `cash-sessions/`, `other-payments/`, `closing/`, `events/`
- **Sequencing/depends-on**: IC-02
- **Risks**: `closing/calculators/calculator.ts` calcule en `LEGACY` codé en dur : prouver des lignes identiques. Un versement ne se règle plus jamais à une personne.

### IC-06 — Contrat d'API

- **Purpose**: Appliquer la liste acceptée, sans rien d'autre.
- **Relevant requirements**: FR-013, FR-015
- **Affected surfaces**: `packages/contracts/`, `tools/contract-stability/contract-baseline.json`, `docs/notes/`
- **Sequencing/depends-on**: none
- **Risks**: Un seul lot touche au contrat. Messages en français et en anglais, listes d'exclusion des balayages d'isolement à compléter.

### IC-07 — Virement PSP : base et serveur

- **Purpose**: Demande, approbation, écriture, unicité, audit, liste et rapprochement (P4, P5, P6).
- **Relevant requirements**: FR-008, FR-009, FR-010, FR-011, NFR-004
- **Affected surfaces**: `packages/ledger-sql/migrations/`, `post-roles.sql`, `apps/api/src/psp-settlements/`, `apps/api/src/audit/`, `apps/api/src/statements/`
- **Sequencing/depends-on**: IC-04, IC-06
- **Risks**: Un seul lot à la fois sur `post-roles.sql`. Accès d'une personne de la plateforme à la demande d'un prestataire (P10) : borné à `PSP_SETTLEMENT`, un test par autre action refusée. Relecture humaine.

### IC-08 — Back-office

- **Purpose**: Retirer la lecture de `funds_model` et livrer l'écran du virement PSP.
- **Relevant requirements**: FR-012, FR-014
- **Affected surfaces**: `apps/back-office/src/features/{finance,payouts,royalty,approvals,audit,psp-settlements}`, relais `server/bff/operations.ts`
- **Sequencing/depends-on**: IC-06, IC-07
- **Risks**: Cinq langues obligatoires ; écrans vérifiés dans un vrai navigateur contre la vraie API.

### IC-09 — Retrait de la colonne et schéma consolidé

- **Purpose**: Supprimer `funds_model`, puis produire et contrôler le schéma complet (P1, P8).
- **Relevant requirements**: FR-002, FR-016, FR-017, NFR-003
- **Affected surfaces**: `packages/ledger-sql/migrations/`, `schema_consolide.sql`, `scripts/check-schema.sh`, `.github/workflows/ledger-tests.yml`, `tools/ci/local.mjs`
- **Sequencing/depends-on**: IC-04, IC-05, IC-07, IC-08, IC-10
- **Risks**: Sortie de `pg_dump` différente entre versions 17.x : normaliser et prouver sur deux passages.

### IC-10 — Démonstration et activité simulée

- **Purpose**: Tout montrer dans le modèle unique, carte et virement PSP compris.
- **Relevant requirements**: FR-018
- **Affected surfaces**: `tools/demo-data/`, `tools/activite-simulee/`
- **Sequencing/depends-on**: IC-07
- **Risks**: Ne jamais toucher aux bases du porteur (ports 5434 et 5435) : base jetable seulement. Le porteur régénère la sienne.

### IC-11 — Documents

- **Purpose**: SPEC §3.4, §4.4, §5.2 à §5.4, §5.8, §11.3, §11.4, §12.1, §16, PRD, diagrammes, points ouverts.
- **Relevant requirements**: FR-019
- **Affected surfaces**: `docs/`, `PRD.md`, `PROMPTS-A-ENVOYER.md`
- **Sequencing/depends-on**: IC-01 à IC-10
- **Risks**: Les ADR passés restent tels quels ; seule la SPEC change.
