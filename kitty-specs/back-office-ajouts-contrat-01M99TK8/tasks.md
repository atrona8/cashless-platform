# Tasks: Back-office, lectures et droits pour les écrans manquants (14h)

**Mission** : `back-office-ajouts-contrat-01M99TK8` · **Branche** : `feat/back-office-ajouts-contrat` → fusion dans
`feat/back-office-ajouts-contrat` (PR vers `main`) · **Entrées** : `spec.md`, `plan.md` (IC-01 à IC-09),
`research.md` (R1 à R6), `data-model.md`, `contracts/api-additions.md`, **`contracts/interfaces-lots.md`** (noms,
formes, fichiers et règles communs à tous les lots) · **Fiche des agents** : `docs/passation-bo14h/fiche-implementation.md`.

Quatre lectures nouvelles au contrat, un seul `x-roles` élargi (`SUPERVISOR` sur `listDevices`/`getDevice`, lecture
bornée à l'événement). Aucune écriture, aucune migration, aucun droit de base modifié (C-001 à C-003).

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | Contrat : 4 chemins, 8 schémas, `x-roles` + `SUPERVISOR` sur `listDevices`/`getDevice` | WP01 | |
| T002 | Base de stabilité (`admitted_additions`), `apply.mjs`, ADR-326/327 et OP-N286 à N289 | WP01 | |
| T003 | Types générés (contrats, Dart) et `operation-roles.ts` du back-office | WP01 | |
| T004 | Aide `mission-14h-strip.ts` et tests de contrat figés mis à jour | WP01 | |
| T005 | Relais du back-office : 4 opérations, compte 119 → 123, test du relais | WP01 | [P] |
| T006 | `listMerchantEvents` : contrôleur, service, portée `MERCHANT`, curseur | WP02 | |
| T007 | Tests d'intégration des événements du commerçant (liste, 404, vide, pages) | WP02 | |
| T008 | Ventes et relevé du commerçant : bornes vérifiées par test (hors participation → 404/403) | WP02 | |
| T009 | Cas `x-roles` et cas d'isolement de `listMerchantEvents` | WP02 | |
| T010 | `deviceScope` : portée `EVENT` du superviseur en lecture, jamais en transition | WP03 | |
| T011 | Tests des terminaux du superviseur (liste, détail, hors événement 404, écritures refusées) | WP03 | |
| T012 | `listEventBlockedVendors` : `vendor_public`, commerçants participants, heure du blocage | WP03 | |
| T013 | Tests des vendeurs bloqués (périmètre, aucun secret, lecture seule) | WP03 | |
| T014 | Cas `x-roles` (`terminals.cases.ts`, `blocked-vendors.cases.ts`) et cas d'isolement | WP03 | |
| T015 | `listAuditEvents` : lecteur prestataire/plateforme, filtres, curseur, colonnes fermées | WP04 | |
| T016 | Tests du journal d'audit (isolement A/B, plateforme, filtres, 422, aucune colonne de chaîne) | WP04 | |
| T017 | `getPlatformIdentitySettings` : liste fermée depuis la configuration chargée | WP04 | [P] |
| T018 | Tests des réglages d'identité (aucun secret, 403 hors plateforme) | WP04 | [P] |
| T019 | Cas `x-roles` et d'isolement de l'audit et des réglages | WP04 | |
| T020 | « Mes événements » du commerçant (liste paginée, état vide) | WP05 | |
| T021 | Tableau de bord MCH-01 (montant, nombre, annulées, par point de vente ; plafond) | WP05 | |
| T022 | Accès aux ventes MCH-02 depuis la liste ; repli du sélecteur d'événement sans `getEvent` | WP05 | |
| T023 | Relevé du commerçant MCH-07 (`getPartyStatement`, `MERCHANT`) | WP05 | |
| T024 | Textes et tests de l'espace commerçant | WP05 | |
| T025 | Poste de supervision SUP-01 (terminaux, vendeurs bloqués, bracelets) | WP06 | |
| T026 | Terminaux SUP-03 et détail SUP-04 en lecture pour le superviseur (aucun bouton d'écriture) | WP06 | |
| T027 | Personnel bloqué SUP-07 (lecture seule, consigne d'appeler le commerçant) | WP06 | |
| T028 | Textes et tests de la supervision | WP06 | |
| T029 | Journal d'audit COM-06 : liste par pages, filtres transmis à l'API | WP07 | |
| T030 | Détail d'une ligne (avant, après, valideur, origine) ; « exploitation » sans acteur | WP07 | |
| T031 | Export CSV des lignes chargées, plafond signalé | WP07 | |
| T032 | Textes et tests du journal | WP07 | |
| T033 | Mon compte COM-07 : profil, rôles et périmètres, liens vers la console de compte | WP08 | |
| T034 | Identité et SMS PLT-09 : lecture des réglages, manque du compte SMS nommé | WP08 | |
| T035 | Textes et tests de Mon compte et de PLT-09 | WP08 | |
| T036 | Carte des écrans : 10 écrans reclassés, routes et navigation, carte publiée régénérée | WP09 | |
| T037 | Matrice `x-roles` et balayages d'isolement rejoués ; listes d'exclusion à jour | WP09 | |
| T038 | Vérification d'ensemble : lint, typecheck, contrat, jest API ciblé, jest du back-office | WP09 | |

## Phase 1 — Fondation

### WP01 — Contrat, inscriptions, relais et consignation

**Prompt** : `tasks/WP01-contrat-inscriptions.md` · **Priorité** : P1 · **Dépendances** : aucune

**Objectif** : le contrat porte les 4 lectures et les 2 `x-roles` élargis, inscrits avec la décision du porteur ;
types et rôles régénérés ; relais à 123 ; tests de contrat figés réparés par une aide de retrait exacte ; ADR et
points ouverts écrits. **Test indépendant** : les trois étapes de `tools/contract-stability`, les tests de
`apps/api/test/unit/contracts`, `apps/back-office/test/server/bff`.

T001 Contrat : 4 chemins, 8 schémas, `x-roles` élargis (WP01)
T002 Base de stabilité, ADR-326/327, OP-N286 à N289 (WP01)
T003 Types générés et `operation-roles.ts` (WP01)
T004 Aide `mission-14h-strip.ts` et tests figés (WP01)
T005 Relais du back-office (WP01)

**Risques** : un `x-roles` élargi par erreur (garde : `check.mjs` + aide de retrait) ; ordre des clés (`apply.mjs`).

## Phase 2 — API (parallélisables après WP01)

### WP02 — Événements du commerçant

**Prompt** : `tasks/WP02-api-commercant.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : `listMerchantEvents` borné aux participations du commerçant rattaché ; preuve que ventes et relevé
restent bornés au commerçant. **Test indépendant** : `apps/api/test/integration/events/merchant-events.spec.ts`.

T006 `listMerchantEvents` (WP02)
T007 Tests d'intégration (WP02)
T008 Bornes des ventes et du relevé du commerçant (WP02)
T009 Cas `x-roles` et d'isolement (WP02)

**Risques** : `merchant_id` d'un autre commerçant (404) ; commerçant de plusieurs prestataires (RLS).

### WP03 — Terminaux et vendeurs bloqués du superviseur

**Prompt** : `tasks/WP03-api-superviseur.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : le superviseur lit les terminaux et les vendeurs bloqués de son événement seulement, sans aucune
écriture. **Test indépendant** : `apps/api/test/integration/devices/device-admin-supervisor.spec.ts`,
`apps/api/test/integration/vendors/blocked-vendors.spec.ts`.

T010 `deviceScope` en lecture et en écriture (WP03)
T011 Tests des terminaux du superviseur (WP03)
T012 `listEventBlockedVendors` (WP03)
T013 Tests des vendeurs bloqués (WP03)
T014 Cas `x-roles` et d'isolement (WP03)

**Risques** : fuite d'un terminal d'un autre événement ; transition ouverte au superviseur par la portée partagée
(défense en profondeur : `mode: 'write'`). Fichiers à faire relire par une personne (OP-N289).

### WP04 — Journal d'audit et réglages d'identité

**Prompt** : `tasks/WP04-api-audit-identite.md` · **Priorité** : P2 · **Dépendances** : WP01

**Objectif** : `listAuditEvents` (prestataire par RLS, plateforme par ses lignes) et `getPlatformIdentitySettings`
(liste fermée, aucun secret). **Test indépendant** : `apps/api/test/integration/audit/audit-read.spec.ts`,
`apps/api/test/integration/platform/identity-settings.spec.ts`.

T015 `listAuditEvents` (WP04)
T016 Tests du journal (WP04)
T017 `getPlatformIdentitySettings` (WP04)
T018 Tests des réglages (WP04)
T019 Cas `x-roles` et d'isolement (WP04)

**Risques** : choix du rôle de base selon la personne (à relire) ; un secret de configuration dans la réponse.

## Phase 3 — Back-office (parallélisables après WP01 ; essai de bout en bout après la phase 2)

### WP05 — Espace commerçant (MCH-01, MCH-02, MCH-07)

**Prompt** : `tasks/WP05-bo-commercant.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : le commerçant atteint ses ventes en deux gestes (SC-001), voit son tableau de bord et son relevé.
**Test indépendant** : `cd apps/back-office && npx jest test/ui/merchant-space`.

T020 Mes événements (WP05)
T021 Tableau de bord MCH-01 (WP05)
T022 Ventes MCH-02 et sélecteur d'événement (WP05)
T023 Relevé MCH-07 (WP05)
T024 Textes et tests (WP05)

### WP06 — Supervision (SUP-01, SUP-03, SUP-04, SUP-07)

**Prompt** : `tasks/WP06-bo-superviseur.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : poste de supervision, terminaux en lecture, personnel bloqué sans déblocage.
**Test indépendant** : `npx jest test/ui/supervision test/ui/devices`.

T025 Poste SUP-01 (WP06)
T026 Terminaux SUP-03 / SUP-04 en lecture (WP06)
T027 Personnel bloqué SUP-07 (WP06)
T028 Textes et tests (WP06)

### WP07 — Journal d'audit (COM-06)

**Prompt** : `tasks/WP07-bo-audit.md` · **Priorité** : P2 · **Dépendances** : WP01

**Objectif** : lecture paginée et filtrée par l'API, détail, export CSV plafonné. **Test indépendant** :
`npx jest test/ui/audit`.

T029 Liste et filtres (WP07)
T030 Détail d'une ligne (WP07)
T031 Export CSV (WP07)
T032 Textes et tests (WP07)

### WP08 — Mon compte (COM-07) et Identité et SMS (PLT-09)

**Prompt** : `tasks/WP08-bo-compte-identite.md` · **Priorité** : P3 · **Dépendances** : WP01

**Objectif** : page Mon compte pour tous ; lecture des réglages d'identité pour la plateforme.
**Test indépendant** : `npx jest test/ui/account test/ui/platform-identity`.

T033 Mon compte (WP08)
T034 Identité et SMS (WP08)
T035 Textes et tests (WP08)

## Phase 4 — Clôture

### WP09 — Carte des écrans et vérification d'ensemble

**Prompt** : `tasks/WP09-carte-verification.md` · **Priorité** : P2 · **Dépendances** : WP02, WP03, WP04, WP05,
WP06, WP07, WP08

**Objectif** : 10 écrans reclassés et reliés à la navigation, carte publiée régénérée, matrice `x-roles` et balayages
verts, suites ciblées vertes. **Test indépendant** : `npx jest test/ui/nav` ; `npm run gen:screen-map` sans diff ;
`x-roles-matrix.spec.ts`.

T036 Carte des écrans (WP09)
T037 Matrice et balayages (WP09)
T038 Vérification d'ensemble (WP09)

**Risques** : conflits de la carte avec d'autres branches ; balayages qui énumèrent le contrat (consigne de `CLAUDE.md`).

## Parallélisme

Après WP01 : WP02, WP03, WP04 (API, dossiers disjoints, modules hôtes distincts) et WP05 à WP08 (back-office,
dossiers disjoints) peuvent avancer ensemble. Les tests de l'API tournent chacun sur la base de son lot ; la matrice
et les balayages complets sont rejoués une fois, en série, par WP09.

## MVP

WP01 + WP02 + WP05 (le commerçant atteint ses ventes, SC-001), puis WP03 + WP06 (superviseur).
