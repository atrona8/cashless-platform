# Work Packages: Back-office, mise en place, argent et écrans du prestataire

**Mission**: `back-office-mise-en-place-argent-01M984P6` (mission 14f)
**Inputs**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api-additions.md`,
`contracts/bff-operations.md`, `quickstart.md`, **`interfaces.md`** (fait foi entre les lots).
**Branche** : planification et fusion sur `feat/back-office-mise-en-place` ; worktrees par lane (`lanes.json`).
**Fiche commune** : `docs/passation-bo14f/fiche-implementation.md`.

Ordre : contrat (WP01) et réglage du mode (WP02) ; chaîne API WP03 → WP04 → WP05 (base partagée, tests en série,
enregistrements de modules) ; relais (WP06) après WP01 ; écrans WP07 à WP12 en parallèle après WP06 ; navigation,
captures et consignation (WP13) en dernier.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Cinq opérations et schémas au contrat | WP01 | |
| T002 | `roles.json` et `x-roles` appliqués | WP01 | |
| T003 | Base de stabilité et décision du porteur | WP01 | |
| T004 | Types générés (TS, Dart) et rôles du back-office | WP01 | |
| T005 | Cas de la matrice `x-roles` | WP01 | |
| T006 | Clé `customer_app_mode` au catalogue | WP02 | |
| T007 | Plafond du pays et valeur effective | WP02 | |
| T008 | Refus d'une valeur autre que `NONE` en production | WP02 | |
| T009 | Tests du mode de l'app | WP02 | |
| T010 | Module `operator-console` et enregistrement | WP03 | |
| T011 | Tableau de bord : requêtes et service | WP03 | |
| T012 | Grand livre de l'app partiel | WP03 | |
| T013 | Balayage d'isolement des opérations du prestataire | WP03 | |
| T014 | Tests de valeurs, fuseau et temps de réponse | WP03 | |
| T015 | Migration `0111` et droits | WP04 | |
| T016 | Coffre `SMTP_KEYRING` et configuration | WP04 | |
| T017 | Lecture et enregistrement du compte d'envoi | WP04 | |
| T018 | Audit et journaux sans secret | WP04 | |
| T019 | Tests du compte d'envoi | WP04 | |
| T020 | Dépendance `nodemailer` et contrôles DIRECTIVE_051 | WP05 | |
| T021 | Port d'envoi, adaptateur réel et faux | WP05 | |
| T022 | Garde anti-SSRF | WP05 | |
| T023 | Essai : service, contrôleur, limite de débit | WP05 | |
| T024 | Service externe `mail.smtp` et refus en production | WP05 | |
| T025 | Tests de l'essai et matrice verte | WP05 | |
| T026 | 26 opérations existantes au relais | WP06 | |
| T027 | 5 opérations nouvelles, `upstream: 'PUT'` | WP06 | |
| T028 | Journal du relais sans corps | WP06 | |
| T029 | Tests du relais, borne 119 | WP06 | |
| T030 | ORG-06 commerçants de l'événement | WP07 | |
| T031 | ORG-07 ajout d'un commerçant et de sa participation | WP07 | |
| T032 | ORG-08 points de vente | WP07 | |
| T033 | ORG-08 catalogue : catégories et articles | WP07 | |
| T034 | Textes et tests de la mise en place commerciale | WP07 | |
| T035 | ORG-10 création d'un code d'enrôlement | WP08 | |
| T036 | ORG-09 liste des codes et action | WP08 | |
| T037 | ORG-11 personnel et rôles | WP08 | |
| T038 | ORG-12 nouveau membre du personnel | WP08 | |
| T039 | Textes et tests, secrets à affichage unique | WP08 | |
| T040 | ORG-13 lots de bracelets | WP09 | |
| T041 | ORG-13 statut et inventaire d'un lot | WP09 | |
| T042 | MCH-04 vendeurs : liste et création | WP09 | |
| T043 | MCH-05 statut et PIN d'un vendeur | WP09 | |
| T044 | Textes et tests des lots et des vendeurs | WP09 | |
| T045 | ORG-16 détail d'une anomalie et classement | WP10 | |
| T046 | ORG-18 actions sur les versements | WP10 | |
| T047 | OPE-09 versements du prestataire | WP10 | |
| T048 | ORG-19 relevés et export comptable | WP10 | |
| T049 | SUP-09 fermeture d'une session de caisse | WP10 | |
| T050 | Textes et tests de l'argent | WP10 | |
| T051 | COM-04 onglets et filtres des demandes | WP11 | |
| T052 | COM-05 talon à deux signatures | WP11 | |
| T053 | OPE-07 réglages des événements par le prestataire | WP11 | |
| T054 | OPE-06 mode de l'app festivalier | WP11 | |
| T055 | Textes et tests | WP11 | |
| T056 | OPE-01 tableau de bord | WP12 | |
| T057 | OPE-11 compte d'envoi des e-mails | WP12 | |
| T058 | OPE-11 e-mail d'essai | WP12 | |
| T059 | OPE-12 grand livre de l'app | WP12 | |
| T060 | Textes et tests des écrans du prestataire | WP12 | |
| T061 | Barre et carte des écrans | WP13 | |
| T062 | Textes communs demandés par les lots | WP13 | |
| T063 | Captures (écrites ; lancées sur accord) | WP13 | |
| T064 | Consignation : ADR-321 à 325, points ouverts | WP13 | |
| T065 | Contrôles de fin : contrat, matrice, consignation | WP13 | |

## WP01 — Contrat : cinq opérations du prestataire
**Prompt** : `tasks/WP01-contrat.md` · **Priorité** : P1 · **Dépend de** : aucun
T001 Opérations et schémas (WP01)
T002 `x-roles` (WP01)
T003 Base de stabilité (WP01)
T004 Types générés (WP01)
T005 Cas `x-roles` (WP01)
**Risques** : ajout non rétrocompatible ; mot de passe lisible dans un schéma de réponse. À faire relire par une personne.

## WP02 — Réglage `customer_app_mode`
**Prompt** : `tasks/WP02-mode-app.md` · **Priorité** : P2 · **Dépend de** : aucun
T006 Clé au catalogue (WP02)
T007 Plafond et valeur effective (WP02)
T008 Refus en production (WP02)
T009 Tests (WP02)
**Risques** : un mode autre que `NONE` accepté en production (OP-B3).

## WP03 — API : tableau de bord et grand livre de l'app
**Prompt** : `tasks/WP03-lectures-prestataire.md` · **Priorité** : P1 · **Dépend de** : WP01, WP02
T010 Module (WP03)
T011 Tableau de bord (WP03)
T012 Grand livre (WP03)
T013 Isolement (WP03)
T014 Tests (WP03)
**Risques** : fuite entre prestataires ; somme fausse au changement de jour.

## WP04 — API : compte d'envoi des e-mails
**Prompt** : `tasks/WP04-compte-envoi.md` · **Priorité** : P1 · **Dépend de** : WP03
T015 Migration (WP04)
T016 Coffre (WP04)
T017 GET/PUT (WP04)
T018 Audit (WP04)
T019 Tests (WP04)
**Risques** : mot de passe relu ou journalisé. À faire relire par une personne (coffre, migration, droits).

## WP05 — API : e-mail d'essai
**Prompt** : `tasks/WP05-essai-smtp.md` · **Priorité** : P1 · **Dépend de** : WP04
T020 Dépendance (WP05)
T021 Port et adaptateurs (WP05)
T022 Garde anti-SSRF (WP05)
T023 Service et contrôleur (WP05)
T024 Refus en production (WP05)
T025 Tests (WP05)
**Risques** : SSRF ; relais de pourriel ; fuite du dialogue SMTP. À faire relire par une personne.

## WP06 — Relais étendu de 31 opérations
**Prompt** : `tasks/WP06-relais.md` · **Priorité** : P1 · **Dépend de** : WP01
T026 Opérations existantes (WP06)
T027 Opérations nouvelles (WP06)
T028 Journal sans corps (WP06)
T029 Tests (WP06)
**Risques** : opération en trop ; secret journalisé. À faire relire par une personne.

## WP07 — Commerçants, points de vente, catalogue
**Prompt** : `tasks/WP07-commercants-points-de-vente.md` · **Priorité** : P1 · **Dépend de** : WP06
T030 ORG-06 (WP07)
T031 ORG-07 (WP07)
T032 Points de vente (WP07)
T033 Catalogue (WP07)
T034 Textes et tests (WP07)

## WP08 — Enrôlement des terminaux et personnel
**Prompt** : `tasks/WP08-enrolement-personnel.md` · **Priorité** : P1 · **Dépend de** : WP06
T035 Code d'enrôlement (WP08)
T036 Liste des codes (WP08)
T037 Personnel (WP08)
T038 Nouveau membre (WP08)
T039 Textes et tests (WP08)
**Risques** : code d'enrôlement conservé ou rejoué.

## WP09 — Lots de bracelets et vendeurs
**Prompt** : `tasks/WP09-lots-vendeurs.md` · **Priorité** : P2 · **Dépend de** : WP06
T040 Lots (WP09)
T041 Statut et inventaire (WP09)
T042 Vendeurs (WP09)
T043 Statut et PIN (WP09)
T044 Textes et tests (WP09)
**Risques** : PIN conservé ou réaffiché.

## WP10 — Argent : anomalie, versements, relevés, caisse
**Prompt** : `tasks/WP10-argent.md` · **Priorité** : P1 · **Dépend de** : WP06
T045 Anomalie (WP10)
T046 Versements de l'organisateur (WP10)
T047 Versements du prestataire (WP10)
T048 Relevés et export (WP10)
T049 Fermeture de caisse (WP10)
T050 Textes et tests (WP10)
**Risques** : `202` présenté comme un succès ; montant recalculé.

## WP11 — Demandes et réglages du prestataire
**Prompt** : `tasks/WP11-demandes-reglages-prestataire.md` · **Priorité** : P2 · **Dépend de** : WP06
T051 Onglets des demandes (WP11)
T052 Talon (WP11)
T053 OPE-07 (WP11)
T054 OPE-06 (WP11)
T055 Textes et tests (WP11)
**Risques** : envoi de clés de deux rôles ; contenu du niveau perdu à l'envoi du mode.

## WP12 — Écrans nouveaux du prestataire
**Prompt** : `tasks/WP12-ecrans-prestataire.md` · **Priorité** : P1 · **Dépend de** : WP06
T056 Tableau de bord (WP12)
T057 Compte d'envoi (WP12)
T058 Essai (WP12)
T059 Grand livre (WP12)
T060 Textes et tests (WP12)
**Risques** : mot de passe gardé dans le navigateur.

## WP13 — Navigation, captures, consignation
**Prompt** : `tasks/WP13-navigation-consignation.md` · **Priorité** : P1 · **Dépend de** : WP05, WP07, WP08, WP09, WP10, WP11, WP12
T061 Barre et carte (WP13)
T062 Textes communs (WP13)
T063 Captures (WP13)
T064 Consignation (WP13)
T065 Contrôles de fin (WP13)

## Parallélisme

WP01 et WP02 au départ ; puis la chaîne API (WP03 → WP04 → WP05) et WP06 ; après WP06, WP07 à WP12 en parallèle
(fichiers disjoints) ; WP13 en dernier. Trois sessions au plus en même temps ; tests de l'API lancés en série.
MVP : WP01, WP06, WP07, WP08 (mise en place d'un événement, SC-001).
