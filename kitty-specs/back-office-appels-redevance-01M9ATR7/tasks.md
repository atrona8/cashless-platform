# Tasks: Back-office 14i : appels des stands, redevance, jours fermés

**Mission** : `back-office-appels-redevance-01M9ATR7` · **Branche** : `feat/back-office-appels-redevance` → fusion dans `feat/back-office-appels-redevance`
(PR vers `main` après la PR #48) · **Entrées** : `spec.md`, `plan.md` (IC-01 à IC-09), `research.md` (R-01 à R-11),
`data-model.md`, `contracts/api-additions.md`, **`contracts/interfaces-lots.md`** · **Fiche des agents** :
`docs/passation-bo14i/fiche-implementation.md`.

19 opérations validées par le porteur le 08/12/2026 (ADR-328), 3 migrations, `post-roles.sql` § 20. Écarts de sécurité
acceptés avant le code : écriture du superviseur sur les appels de son événement, nom au terminal, droit plateforme sur
le délai de contestation, redevance sans écriture (rapprochement en F).

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Contrat | WP01 | |
| T002 | Types générés | WP01 | |
| T003 | Relais du back-office | WP01 | |
| T004 | API : actions d’audit | WP01 | |
| T005 | Balayages | WP01 | |
| T006 | Consignation | WP01 | |
| T007 | `0112_stand_calls.sql` | WP02 | |
| T008 | `0113_royalty_lines.sql` | WP02 | |
| T009 | `0114_closed_days.sql` | WP02 | |
| T010 | Droits (`post-roles.sql` § 20) | WP02 | |
| T011 | pgTAP | WP02 | |
| T012 | Exécution | WP02 | |
| T013 | Terminal | WP03 | |
| T014 | Lectures du personnel | WP03 | |
| T015 | Prendre et clore | WP03 | |
| T016 | Tests d'intégration | WP03 | |
| T017 | Cas d'isolement | WP03 | |
| T018 | Lectures | WP04 | |
| T019 | Transitions | WP04 | |
| T020 | Délai | WP04 | |
| T021 | Tests d'intégration | WP04 | |
| T022 | Cas d'isolement | WP04 | |
| T023 | `listClosedDays` | WP05 | |
| T024 | `addClosedDay`, `removeClosedDay` | WP05 | |
| T025 | Tests | WP05 | |
| T026 | Cas d'isolement | WP05 | |
| T027 | Carte des appels sur SUP-01 | WP06 | |
| T028 | SUP-02 `supervision/calls/[callId]` | WP06 | |
| T029 | Textes | WP06 | |
| T030 | Tests | WP06 | |
| T031 | PLT-07 (plateforme) | WP07 | |
| T032 | Actions plateforme | WP07 | |
| T033 | Délai par prestataire | WP07 | |
| T034 | Vue prestataire `/royalty` | WP07 | |
| T035 | Textes et tests | WP07 | |
| T036 | Écran | WP08 | |
| T037 | Ajouter et retirer | WP08 | |
| T038 | Textes et tests | WP08 | |
| T039 | Données de démonstration | WP09 | |
| T040 | Carte des écrans | WP09 | |
| T041 | Matrices et balayages | WP09 | |
| T042 | Vérification d'ensemble | WP09 | |

## Work Packages

### WP01 — Contrat, inscriptions, relais, audit, consignation

**Prompt** : `tasks/WP01-contrat-inscriptions.md` · **Phase** : Phase 1 - Fondation · **Dépendances** : aucune

Tout ce qui est partagé, en un seul lot : le contrat et ses inscriptions, les types, le relais du back-office, les
les actions d’audit, les listes d'exclusion des balayages et la consignation (ADR-328, points
ouverts, report). Les autres lots n'ont ensuite qu'à remplir leur dossier.

T001 Contrat (WP01)
T002 Types générés (WP01)
T003 Relais du back-office (WP01)
T004 API : actions d’audit (WP01)
T005 Balayages (WP01)
T006 Consignation (WP01)

### WP02 — Base : appels, redevance, délai, jours fermés, droits

**Prompt** : `tasks/WP02-base-tables-droits.md` · **Phase** : Phase 1 - Fondation · **Dépendances** : aucune

Les quatre tables, leurs invariants et leurs droits, prouvés par pgTAP. **Fichiers à faire relire par une personne**
(en-têtes « A FAIRE RELIRE PAR UNE PERSONNE »). Ne jamais modifier les `.sql` générés (`schema_grand_livre_cashless.sql`, …).

T007 `0112_stand_calls.sql` (WP02)
T008 `0113_royalty_lines.sql` (WP02)
T009 `0114_closed_days.sql` (WP02)
T010 Droits (`post-roles.sql` § 20) (WP02)
T011 pgTAP (WP02)
T012 Exécution (WP02)

### WP03 — API : appels des stands (terminal et superviseur)

**Prompt** : `tasks/WP03-api-appels.md` · **Phase** : Phase 2 - API · **Dépendances** : WP01, WP02

Les 7 opérations des appels, bornées : le terminal à son propre appel, le superviseur aux appels de son événement.

T013 Terminal (WP03)
T014 Lectures du personnel (WP03)
T015 Prendre et clore (WP03)
T016 Tests d'intégration (WP03)
T017 Cas d'isolement (WP03)

### WP04 — API : redevance (lignes, transitions, délai)

**Prompt** : `tasks/WP04-api-redevance.md` · **Phase** : Phase 2 - API · **Dépendances** : WP01, WP02

Les 9 opérations de la redevance, sans aucune écriture au grand livre.

T018 Lectures (WP04)
T019 Transitions (WP04)
T020 Délai (WP04)
T021 Tests d'intégration (WP04)
T022 Cas d'isolement (WP04)

### WP05 — API : jours fermés

**Prompt** : `tasks/WP05-api-jours-fermes.md` · **Phase** : Phase 2 - API · **Dépendances** : WP01, WP02

Les 3 opérations du calendrier des jours fermés, plateforme seule.

T023 `listClosedDays` (WP05)
T024 `addClosedDay`, `removeClosedDay` (WP05)
T025 Tests (WP05)
T026 Cas d'isolement (WP05)

### WP06 — Back-office : appels au poste de supervision (SUP-01, SUP-02)

**Prompt** : `tasks/WP06-bo-supervision-appels.md` · **Phase** : Phase 3 - Back-office · **Dépendances** : WP01

Le superviseur voit les appels en tête de son poste, ouvre un appel, le prend en charge et le clôt.

T027 Carte des appels sur SUP-01 (WP06)
T028 SUP-02 `supervision/calls/[callId]` (WP06)
T029 Textes (WP06)
T030 Tests (WP06)

### WP07 — Back-office : redevance (PLT-07) et vue du prestataire

**Prompt** : `tasks/WP07-bo-redevance.md` · **Phase** : Phase 3 - Back-office · **Dépendances** : WP01

La plateforme suit et décide la redevance ; le prestataire voit ses lignes, confirme son paiement ou conteste.

T031 PLT-07 (plateforme) (WP07)
T032 Actions plateforme (WP07)
T033 Délai par prestataire (WP07)
T034 Vue prestataire `/royalty` (WP07)
T035 Textes et tests (WP07)

### WP08 — Back-office : jours fermés (PLT-08)

**Prompt** : `tasks/WP08-bo-jours-fermes.md` · **Phase** : Phase 3 - Back-office · **Dépendances** : WP01

La plateforme tient le calendrier des jours fermés de chaque pays.

T036 Écran (WP08)
T037 Ajouter et retirer (WP08)
T038 Textes et tests (WP08)

### WP09 — Démonstration, carte des écrans, matrices et vérification d’ensemble

**Prompt** : `tasks/WP09-demo-carte-verification.md` · **Phase** : Phase 4 - Clôture · **Dépendances** : WP02, WP03, WP04, WP05, WP06, WP07, WP08

Rendre la mission démontrable et vérifier l'ensemble.

T039 Données de démonstration (WP09)
T040 Carte des écrans (WP09)
T041 Matrices et balayages (WP09)
T042 Vérification d'ensemble (WP09)

## Parallélisme

Phase 1 : WP01 et WP02 en parallèle. Phase 2 : WP03, WP04, WP05 en parallèle (après WP01 et WP02). Phase 3 : WP06,
WP07, WP08 en parallèle dès WP01 (relais simulé). Phase 4 : WP09. MVP : WP01 + WP02 + WP03 + WP06 (appels des stands).
