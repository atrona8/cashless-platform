# Work Packages: Back-office, cycle de l'événement de l'organisateur

**Mission**: `back-office-cycle-evenement-01M96NC3` (mission 14e)
**Inputs**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/bff-operations.md`, `quickstart.md`,
**`interfaces.md`** (fait foi entre les lots).
**Branche** : planification et fusion sur `feat/back-office-evenement` ; worktrees par lane (`lanes.json`).

Ordre : relais (WP01), puis libellé et résolveur (WP02) ; reprise des libellés (WP03, WP04) et écrans de l'organisateur
(WP05 à WP08) en parallèle ; navigation, captures et consignation (WP09) en dernier.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | 14 opérations ajoutées au relais serveur | WP01 | |
| T002 | Méthodes amont `PATCH`/`PUT` (`upstream`), `step` validé contre `ClosingStep` | WP01 | |
| T003 | Liste navigateur `BffOperationId` alignée | WP01 | [P] |
| T004 | Tests : bornes 87, liste en dur, correspondance au contrat par script, méthode amont | WP01 | |
| T005 | Types d'objets et table `NAME_SOURCES` | WP02 | |
| T006 | Hook `useObjectName` (garde `can`, cache, personnes) | WP02 | |
| T007 | Composant `ObjectLabel` et garde `OrganizerOnly` | WP02 | |
| T008 | Textes `common.{fr,en}.json` | WP02 | [P] |
| T009 | Tests NFR-003, NFR-004, NFR-007 | WP02 | |
| T010 | Inventaire des identifiants bruts, groupe A | WP03 | |
| T011 | Remplacement par `ObjectLabel`, groupe A | WP03 | |
| T012 | Tests adaptés au sélecteur, groupe A | WP03 | |
| T013 | Un test de libellé par feature, groupe A | WP03 | |
| T014 | Inventaire des identifiants bruts, groupe B | WP04 | |
| T015 | Remplacement par `ObjectLabel`, groupe B | WP04 | |
| T016 | Tests adaptés au sélecteur, groupe B | WP04 | |
| T017 | Un test de libellé par feature, groupe B | WP04 | |
| T018 | ORG-01 Mes événements et action de création | WP05 | |
| T019 | ORG-02 assistant de création | WP05 | |
| T020 | ORG-03 vue d'ensemble | WP05 | |
| T021 | Textes des événements | WP05 | [P] |
| T022 | Libellés et tests des événements | WP05 | |
| T023 | ORG-04 onglets et valeurs de départ | WP06 | |
| T024 | Seules les valeurs changées | WP06 | |
| T025 | Issues 200, 202, 409, 422 | WP06 | |
| T026 | Textes et tests des réglages | WP06 | |
| T027 | ORG-05 politique de l'événement | WP07 | |
| T028 | Politique d'un terminal, héritage | WP07 | |
| T029 | Refus et conflits | WP07 | |
| T030 | Textes et tests de la politique hors ligne | WP07 | |
| T031 | ORG-17 piste des étapes | WP08 | |
| T032 | Aperçu obligatoire | WP08 | |
| T033 | Exécution confirmée, réauthentification | WP08 | |
| T034 | Transitions d'état | WP08 | |
| T035 | Textes et tests de la clôture | WP08 | |
| T036 | Carte des écrans et barre reclassées | WP09 | |
| T037 | Captures de `orga.demo` (écrites, pas lancées) | WP09 | |
| T038 | Consignation : ADR-320, points ouverts | WP09 | |
| T039 | Borne du test de consignation | WP09 | |

## WP01 — Relais étendu de 14 opérations
**Prompt** : `tasks/WP01-relais.md` · **Priorité** : P1 · **Dépend de** : aucun
T001 14 opérations au relais (WP01)
T002 Méthodes amont, `step` énuméré (WP01)
T003 Liste navigateur alignée (WP01)
T004 Tests du relais (WP01)
**Risques** : opération en trop ; écriture sans garde ; route `PATCH`/`PUT` exposée. À faire relire par une personne.

## WP02 — Libellé d'objet et résolveur de noms
**Prompt** : `tasks/WP02-libelle-resolveur.md` · **Priorité** : P1 · **Dépend de** : WP01
T005 Types et table des sources (WP02)
T006 `useObjectName` (WP02)
T007 `ObjectLabel`, `OrganizerOnly` (WP02)
T008 Textes communs (WP02)
T009 Tests NFR-003, NFR-004, NFR-007 (WP02)
**Risques** : lecture de nom refusée au rôle ; donnée personnelle en trop. À faire relire par une personne.

## WP03 — Libellés dans les écrans existants, groupe A
**Prompt** : `tasks/WP03-libelles-groupe-a.md` · **Priorité** : P2 · **Dépend de** : WP02
T010 Inventaire (WP03)
T011 Remplacement (WP03)
T012 Tests adaptés (WP03)
T013 Test de libellé par feature (WP03)

## WP04 — Libellés dans les écrans existants, groupe B
**Prompt** : `tasks/WP04-libelles-groupe-b.md` · **Priorité** : P2 · **Dépend de** : WP02
T014 Inventaire (WP04)
T015 Remplacement (WP04)
T016 Tests adaptés (WP04)
T017 Test de libellé par feature (WP04)

## WP05 — Mes événements, assistant de création, vue d'ensemble
**Prompt** : `tasks/WP05-evenements-creation-vue.md` · **Priorité** : P1 · **Dépend de** : WP02
T018 Mes événements (WP05)
T019 Assistant de création (WP05)
T020 Vue d'ensemble (WP05)
T021 Textes (WP05)
T022 Libellés et tests (WP05)

## WP06 — Réglages par onglets et app festivalier
**Prompt** : `tasks/WP06-reglages-onglets.md` · **Priorité** : P1 · **Dépend de** : WP02
T023 Onglets (WP06)
T024 Valeurs changées (WP06)
T025 Issues 200/202/409/422 (WP06)
T026 Textes et tests (WP06)

## WP07 — Politique hors ligne
**Prompt** : `tasks/WP07-politique-hors-ligne.md` · **Priorité** : P2 · **Dépend de** : WP02
T027 Événement (WP07)
T028 Terminal (WP07)
T029 Refus (WP07)
T030 Textes et tests (WP07)

## WP08 — Clôture et transitions
**Prompt** : `tasks/WP08-cloture-transitions.md` · **Priorité** : P1 · **Dépend de** : WP02
T031 Piste (WP08)
T032 Aperçu obligatoire (WP08)
T033 Exécution confirmée (WP08)
T034 Transitions (WP08)
T035 Textes et tests (WP08)
**Risques** : exécution sans aperçu ; étape marquée faite après `202`. À faire relire par une personne.

## WP09 — Barre, carte, captures, consignation
**Prompt** : `tasks/WP09-navigation-consignation.md` · **Priorité** : P1 · **Dépend de** : WP03, WP04, WP05, WP06, WP07, WP08
T036 Carte et barre (WP09)
T037 Captures (WP09)
T038 Consignation (WP09)
T039 Borne de consignation (WP09)

## Parallélisme
WP01 seul au départ ; puis WP02 ; puis WP03 à WP08 en parallèle (fichiers disjoints) ; WP09 en dernier. Trois sessions
au plus en même temps.
