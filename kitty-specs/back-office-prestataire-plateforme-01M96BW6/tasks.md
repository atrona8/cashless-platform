# Work Packages: Back-office, écrans du prestataire et de la plateforme

**Mission**: `back-office-prestataire-plateforme-01M96BW6` (mission 14d)
**Inputs**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/bff-operations.md`, `quickstart.md`,
**`interfaces.md`** (fait foi entre les lots).
**Branche** : planification et fusion sur `feat/back-office-prestataire` ; worktrees par lane (`lanes.json`).

Ordre : relais (WP01), puis contrats partagés (WP02) ; écrans par famille (WP03 à WP06) en parallèle ; navigation,
captures et consignation (WP07) en dernier.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | 22 opérations ajoutées au relais serveur | WP01 | |
| T002 | Paramètre entier strict `intParams` (`key_index`) | WP01 | |
| T003 | Liste navigateur `BffOperationId` alignée | WP01 | [P] |
| T004 | Tests : bornes 73, liste en dur, garde d'écriture, entier strict | WP01 | |
| T005 | `ContractsPanel` : liste des versions | WP02 | |
| T006 | Premier contrat (création directe) | WP02 | |
| T007 | Nouvelle version préremplie, réponse 202 lisible | WP02 | |
| T008 | Tests des contrats | WP02 | |
| T009 | PLT-01 position de trésorerie | WP03 | [P] |
| T010 | PLT-02 liste et création des prestataires | WP03 | |
| T011 | PLT-03 fiche d'un prestataire, organisateurs en lecture, contrats | WP03 | |
| T012 | Tests plateforme et prestataires | WP03 | |
| T013 | PLT-05 liste et détail des profils | WP04 | |
| T014 | PLT-06 nouvelle version (201 ou 202), `rules` en lecture | WP04 | |
| T015 | Profil d'un nouveau pays | WP04 | |
| T016 | Tests des profils | WP04 | |
| T017 | OPE-02 et OPE-03 liste et création des organisateurs | WP05 | |
| T018 | OPE-04 fiche d'un organisateur et contrats | WP05 | |
| T019 | Tests des organisateurs | WP05 | |
| T020 | OPE-08 liste et détail des clés, travaux | WP06 | |
| T021 | Demandes : nouvelle clé, rotation, retrait (avertissement) | WP06 | |
| T022 | Tests des clés (aucun secret, 202) | WP06 | |
| T023 | Carte des écrans et barre reclassées | WP07 | |
| T024 | Captures des nouveaux écrans (`plateforme.demo`, `presta.demo`) | WP07 | |
| T025 | Consignation : ADR, points ouverts, borne du test de consignation | WP07 | |

## WP01 — Relais étendu et borné
**Prompt** : `tasks/WP01-relais.md` · **Priorité** : P1 · **Dépend de** : aucun
T001 22 opérations au relais (WP01)
T002 Entier strict pour `key_index` (WP01)
T003 Liste navigateur alignée (WP01)
T004 Tests du relais (WP01)
**Risques** : opération en trop ; écriture sans garde ; entier mal validé. À faire relire par une personne.

## WP02 — Contrats partagés
**Prompt** : `tasks/WP02-contrats.md` · **Priorité** : P1 · **Dépend de** : WP01
T005 Liste des versions (WP02)
T006 Premier contrat (WP02)
T007 Nouvelle version, 202 (WP02)
T008 Tests (WP02)

## WP03 — Plateforme : trésorerie et prestataires
**Prompt** : `tasks/WP03-plateforme-prestataires.md` · **Priorité** : P1 · **Dépend de** : WP01, WP02
T009 Trésorerie (WP03)
T010 Prestataires (WP03)
T011 Fiche d'un prestataire (WP03)
T012 Tests (WP03)

## WP04 — Profils de législation
**Prompt** : `tasks/WP04-profils-legislation.md` · **Priorité** : P2 · **Dépend de** : WP01
T013 Liste et détail (WP04)
T014 Nouvelle version (WP04)
T015 Nouveau pays (WP04)
T016 Tests (WP04)

## WP05 — Organisateurs du prestataire
**Prompt** : `tasks/WP05-organisateurs.md` · **Priorité** : P1 · **Dépend de** : WP01, WP02
T017 Liste et création (WP05)
T018 Fiche et contrats (WP05)
T019 Tests (WP05)

## WP06 — Clés des bracelets
**Prompt** : `tasks/WP06-cles-bracelets.md` · **Priorité** : P2 · **Dépend de** : WP01
T020 Liste, détail, travaux (WP06)
T021 Demandes à deux (WP06)
T022 Tests (WP06)
**Risques** : secret affiché ; retrait sans avertissement. À faire relire par une personne.

## WP07 — Navigation, captures, consignation
**Prompt** : `tasks/WP07-navigation-consignation.md` · **Priorité** : P1 · **Dépend de** : WP03, WP04, WP05, WP06
T023 Carte et barre (WP07)
T024 Captures (WP07)
T025 Consignation (WP07)

## Parallélisme
WP01 seul au départ ; puis WP02, WP04, WP06 ; puis WP03, WP05 ; WP07 en dernier. Trois sessions au plus en même temps.
