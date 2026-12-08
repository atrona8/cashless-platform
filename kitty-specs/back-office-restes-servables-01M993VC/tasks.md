# Tasks: Back-office, restes servables sur l'existant (14g)

**Mission** : `back-office-restes-servables-01M993VC` · **Branche** : `feat/back-office-restes` → fusion dans
`feat/back-office-restes` · **Entrées** : `spec.md`, `plan.md` (IC-01 à IC-05), `research.md` (R1 à R5),
`data-model.md`.

Back-office seul (`apps/back-office`). Contrat, `x-roles`, relais (119 opérations) et API inchangés (C-001 à C-003).
Toutes les lectures utilisées sont déjà au relais (`src/server/bff/operations.ts`) et déjà permises au rôle
(`src/generated/operation-roles.ts`) : `listEventSales`, `getSale`, `listParticipations`, `listPointsOfSale`,
`listVendors`, `listEvents`, `getEventStatusConditions`, `listAnomalies`, `getApprovalRequest`. `getVendor` n'est
**pas** au relais : le nom du vendeur se lit par `listVendors` (borné), sans toucher au relais.

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | `boundedCount` : comptage par pages de 50, plafond 500 | WP01 | |
| T002 | `toCsv` / `downloadCsv` : RFC 4180, BOM, anti-injection de formules | WP01 | [P] |
| T003 | `hourlyBuckets` : regroupement horaire dans le fuseau de l'événement | WP01 | [P] |
| T004 | `HourlyBars` : barres SVG accessibles et tableau de repli, textes communs | WP01 | |
| T005 | Tests des aides (`test/ui/shared/`) | WP01 | |
| T006 | Filtre par point de vente (participations → points de vente, bornés) | WP02 | |
| T007 | Filtre par vendeur, seulement si `can('listVendors')` | WP02 | |
| T008 | Export CSV des ventes chargées (colonnes affichées, sans festivalier ni paiement) | WP02 | |
| T009 | Nom du vendeur dans le détail d'une vente | WP02 | [P] |
| T010 | Textes (5 langues) et tests des ventes | WP02 | |
| T011 | Graphique des ventes par heure dans la vue d'ensemble | WP03 | |
| T012 | Carte « À traiter » | WP03 | |
| T013 | Chiffres clés par statut en tête de la liste des événements | WP03 | [P] |
| T014 | Étape suivante et conditions manquantes par ligne | WP03 | |
| T015 | Textes (5 langues) et tests des événements | WP03 | |
| T016 | Chiffres clés des anomalies (ouvertes, résolues) | WP04 | [P] |
| T017 | Textes « ce qui se passera » par `ApprovalAction` et repli générique | WP04 | |
| T018 | Blocs « conditions au moment de la demande » et « ce qui se passera » avant la décision | WP04 | |
| T019 | Textes (5 langues) et tests des anomalies et des demandes | WP04 | |
| T020 | Classement des six écrans dans `screen-map.json` | WP05 | |
| T021 | Carte publiée régénérée (`gen:screen-map`) et test de la carte | WP05 | |
| T022 | Vérification d'ensemble : lint, typecheck, jest du back-office, relais inchangé | WP05 | |

## Phase 1 — Fondations

### WP01 — Aides communes : comptage borné, CSV, barres horaires

**Prompt** : `tasks/WP01-aides-communes.md` · **Priorité** : P1 · **Dépendances** : aucune

**Objectif** : les trois briques pures et le composant de graphique, testés seuls, réutilisés par WP02 à WP04.
**Test indépendant** : `npx jest test/ui/shared` vert ; `boundedCount` s'arrête à 10 pages et rend `capped: true`.

T001 `boundedCount` : comptage par pages de 50, plafond 500 (WP01)
T002 `toCsv` / `downloadCsv` : RFC 4180, BOM, anti-injection de formules (WP01)
T003 `hourlyBuckets` : regroupement horaire dans le fuseau de l'événement (WP01)
T004 `HourlyBars` : barres SVG accessibles et tableau de repli, textes communs (WP01)
T005 Tests des aides (WP01)

**Risques** : injection de formules (OWASP) ; fuseau absent (repli UTC, signalé) ; attribut `style` interdit (CSP).

## Phase 2 — Écrans (parallélisables entre eux après WP01)

### WP02 — Ventes : filtres, export, vendeur nommé (MCH-02, MCH-03)

**Prompt** : `tasks/WP02-ventes.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : filtrer les ventes par point de vente et par vendeur (filtres transmis à l'API), exporter la liste
chargée en CSV, nommer le vendeur dans le détail. **Test indépendant** : `npx jest test/ui/sales`.

T006 Filtre par point de vente (WP02)
T007 Filtre par vendeur, seulement si `can('listVendors')` (WP02)
T008 Export CSV des ventes chargées (WP02)
T009 Nom du vendeur dans le détail d'une vente (WP02)
T010 Textes et tests des ventes (WP02)

**Risques** : lectures en cascade (participations → points de vente) plafonnées ; export limité aux colonnes affichées.

### WP03 — Événement : vue d'ensemble et liste (ORG-03, ORG-01)

**Prompt** : `tasks/WP03-evenement.md` · **Priorité** : P1 · **Dépendances** : WP01

**Objectif** : graphique des ventes par heure et carte « À traiter » dans la vue d'ensemble ; chiffres clés par statut
et étape suivante dans la liste des événements. **Test indépendant** : `npx jest test/ui/events`.

T011 Graphique des ventes par heure (WP03)
T012 Carte « À traiter » (WP03)
T013 Chiffres clés par statut (WP03)
T014 Étape suivante et conditions manquantes (WP03)
T015 Textes et tests des événements (WP03)

**Risques** : une lecture de conditions par ligne affichée seulement ; chaque carte garde son erreur.

### WP04 — Anomalies et demandes à deux (ORG-15, COM-05)

**Prompt** : `tasks/WP04-anomalies-demandes.md` · **Priorité** : P2 · **Dépendances** : WP01

**Objectif** : chiffres clés des anomalies ; contexte d'une demande à deux avant la décision.
**Test indépendant** : `npx jest test/ui/anomalies test/ui/approvals`.

T016 Chiffres clés des anomalies (WP04)
T017 Textes « ce qui se passera » par action (WP04)
T018 Blocs de contexte avant la décision (WP04)
T019 Textes et tests (WP04)

**Risques** : 29 valeurs d'`ApprovalAction` ; repli générique pour une valeur inconnue ; aucun secret dans `payload`.

## Phase 3 — Clôture

### WP05 — Carte des écrans et vérification d'ensemble

**Prompt** : `tasks/WP05-carte-ecrans.md` · **Priorité** : P2 · **Dépendances** : WP02, WP03, WP04

**Objectif** : les six écrans classés (servi ou manque restant nommé), carte publiée régénérée, suites vertes.
**Test indépendant** : `npx jest test/ui/nav` ; `npm run gen:screen-map` sans diff.

T020 Classement des six écrans (WP05)
T021 Carte publiée régénérée et test de la carte (WP05)
T022 Vérification d'ensemble (WP05)

**Risques** : conflits de la carte avec d'autres branches (déjà vus avec la #45).

## Parallélisme

WP02, WP03 et WP04 touchent des dossiers disjoints et partent tous de WP01 : ils peuvent avancer en parallèle (lanes
distinctes). Les tests de l'interface tournent en série par l'agent principal (mémoire du projet).

## MVP

WP01 + WP02 (ventes filtrées et exportées, SC-002).
