# Work Packages: Conversion en UV sur un compte de la plateforme (mission J de la refonte SPEC 2.0)

**Inputs**: `kitty-specs/conversion-uv-01M8VE70/` — spec.md, plan.md, research.md, data-model.md,
contracts/database-changes.md, contracts/api-changes.md, quickstart.md, **interfaces.md (fait foi entre lots)**.
**Branche** : planification et fusion sur `feat/conversion-uv`.
**Fiche commune** : `docs/passation-J/fiche-implementation.md` (règles, base de test, commandes, relecture).

**Tests** : mode accéléré (décision du porteur du 02/12/2026) : chaque lot lance seulement ses tests ciblés ; une
batterie complète unique, par l'orchestrateur, avant la PR. Chaque règle nouvelle entre par un test qui échoue avant
le code ; le modèle `LEGACY` ne change pas (tests existants verts sans changement d'attente).

**Ordre** : base en chaîne (WP01 → WP02 → WP03) en parallèle du contrat (WP04) ; serveur : WP05 après WP02 et WP04,
puis WP06 et WP07 (après WP03) en parallèle, puis WP08 ; démo (WP09) puis documents (WP10).

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | `0106` : colonne `ledger.funds_model` (`LEGACY` par défaut) | WP01 | |
| T002 | `0106` : `open_event_ledger` en `PLATFORM` (émetteur et titulaire plateforme, `C-CONVERSION`, `A-TRANSIT` au détenteur du guichet) | WP01 | |
| T003 | `0106` : `ledger_desk_holder` et `open_cash_session` (caisse au détenteur du guichet) | WP01 | |
| T004 | pgTAP : `tests_platform_ledger.sql`, suites existantes inchangées | WP01 | |
| T005 | `0107` : garde de conversion dans `post_transaction` | WP02 | |
| T006 | `0107` : type `DESK_DEBT_TO_OPERATOR` (liste, `BACKOFFICE`, modèle, délai) | WP02 | |
| T007 | `0107` : action `DESK_DEBT_WRITEOFF`, anomalie `ISSUANCE_COVERAGE_GAP` | WP02 | |
| T008 | `0107` : condition `DESK_DEBT_OPEN` vers `SETTLING` | WP02 | |
| T009 | `0107` : réglage du délai et `desk_debt_writeoff_open_at` | WP02 | |
| T010 | pgTAP : `tests_conversion_guard.sql` | WP02 | |
| T011 | `0108` : vues `platform_cash_position`, `desk_debt`, `issuance_coverage`, `operator_payout_justification` | WP03 | |
| T012 | `0108` : `check_issuance_coverage` | WP03 | |
| T013 | `0108` : `create_payout_batch` en `PLATFORM` (versement unique au prestataire) | WP03 | |
| T014 | `post-roles.sql` : droits des fonctions et vues nouvelles | WP03 | |
| T015 | pgTAP : `tests_platform_views_payout.sql` (scénario `PLATFORM`, bornes P3 et P4), suites de droits | WP03 | |
| T016 | Contrat : routes, valeurs d'`enum`, `funds_model` | WP04 | [P] |
| T017 | Contrat : retrait d'`issuer`, description de `FundsHolder` | WP04 | [P] |
| T018 | Baseline de stabilité, rôles des routes | WP04 | |
| T019 | Types générés (TypeScript, Dart) et contrôles du contrat | WP04 | |
| T020 | Moteur : `fundsModel` dans le contexte | WP05 | |
| T021 | `buildTopup`, `buildTopupCash` par `C-CONVERSION` | WP05 | |
| T022 | Type `DESK_DEBT_TO_OPERATOR` : constructeur, registre, matrice, correspondances | WP05 | |
| T023 | Tests unitaires des constructeurs | WP05 | |
| T024 | Intégration : achats PSP et espèces, annulation, idempotence | WP05 | |
| T025 | Condition `DESK_DEBT_OPEN` et contrôle de couverture avant `SETTLING` | WP06 | |
| T026 | Lecture de la dette d'un guichet (`getDeskDebt`) | WP06 | |
| T027 | Action `DESK_DEBT_WRITEOFF` (demande, garde, exécution) | WP06 | |
| T028 | Tests de la dette du guichet | WP06 | |
| T029 | Droits : un droit unique du prestataire en `PLATFORM` | WP07 | |
| T030 | Demande et exécution du versement en `PLATFORM` | WP07 | |
| T031 | Constructeur `PAYOUT_INITIATED` : une ligne par droit soldé | WP07 | |
| T032 | Justificatif du versement (`getOperatorPayoutJustification`) | WP07 | |
| T033 | Tests du versement unique | WP07 | |
| T034 | Création d'événement sans `issuer` ; catalogue de réglages | WP08 | |
| T035 | Configurations PSP au titulaire plateforme (renforcement E5) | WP08 | |
| T036 | Lectures de la plateforme : position et couverture | WP08 | |
| T037 | Anomalie `ISSUANCE_COVERAGE_GAP` côté API ; export comptable vérifié | WP08 | |
| T038 | Tests du lot | WP08 | |
| T039 | Données de démo : événement `PLATFORM` et parcours | WP09 | |
| T040 | Notice de la démo | WP09 | |
| T041 | `SPECIFICATION.md` et SPEC 2.0 cible | WP10 | |
| T042 | ADR-313, OP-N236, renforcement E5, écarts E1 à E6 | WP10 | |
| T043 | Note aux équipes | WP10 | |
| T044 | `PRD.md`, `PROMPTS-A-ENVOYER.md` (C, F, H héritent) | WP10 | |

## Phase 1 — Base de données

### WP01 — Base : modèle plateforme (`0106`)

**Prompt** : `tasks/WP01-base-modele-plateforme.md` · **Priorité** : P1 · **Dépend de** : aucun.
Grand livre `PLATFORM` à l'ouverture : plateforme émettrice et titulaire, `C-CONVERSION`, caisse et transit au
détenteur du guichet ; `LEGACY` inchangé. **Test indépendant** : ouvrir un événement, lire comptes et titulaires.

T001 Colonne `ledger.funds_model` (WP01)
T002 `open_event_ledger` en `PLATFORM` (WP01)
T003 `ledger_desk_holder` et `open_cash_session` (WP01)
T004 pgTAP `tests_platform_ledger.sql` (WP01)

Risque : un grand livre existant modifié ; un titulaire de caisse faux. Parallèle : WP04.

### WP02 — Base : garde de conversion, dette, passage en créance (`0107`)

**Prompt** : `tasks/WP02-base-garde-conversion.md` · **Priorité** : P1 · **Dépend de** : WP01.
Aucune UV d'achat sans conversion ; type et action du passage en créance ; condition `DESK_DEBT_OPEN` ; réglage du
délai ; anomalie de couverture. **Test indépendant** : écritures refusées et acceptées en pgTAP.

T005 Garde de conversion (WP02)
T006 Type `DESK_DEBT_TO_OPERATOR` (WP02)
T007 Action et anomalie (WP02)
T008 Condition `DESK_DEBT_OPEN` (WP02)
T009 Réglage et `desk_debt_writeoff_open_at` (WP02)
T010 pgTAP `tests_conversion_guard.sql` (WP02)

Risque : garde contournable (type, source), `LEGACY` touché, liste fermée réécrite avec une valeur perdue.

### WP03 — Base : vues, versement unique, droits (`0108`)

**Prompt** : `tasks/WP03-base-vues-versement.md` · **Priorité** : P1 · **Dépend de** : WP02.
Vues de lecture de la plateforme, contrôle de couverture, `create_payout_batch` en `PLATFORM`, droits.
**Test indépendant** : scénario `PLATFORM` complet en pgTAP, écart nul, un versement au prestataire.

T011 Vues (WP03)
T012 `check_issuance_coverage` (WP03)
T013 `create_payout_batch` en `PLATFORM` (WP03)
T014 `post-roles.sql` (WP03)
T015 pgTAP `tests_platform_views_payout.sql` et suites de droits (WP03)

Risque : vue lisible d'un prestataire à l'autre ; versement qui ne solde pas exactement les droits.

## Phase 2 — Contrat

### WP04 — Contrat : ajouts, retrait d'`issuer`, baseline

**Prompt** : `tasks/WP04-contrat.md` · **Priorité** : P1 · **Dépend de** : aucun.
Routes et valeurs de `interfaces.md` §2.2 ; retrait d'`issuer` (ADR-307, ADR-313) ; types générés.
**Test indépendant** : `check.mjs`, garde des rôles, génération des types.

T016 Routes, `enum`, `funds_model` (WP04)
T017 Retrait d'`issuer` (WP04)
T018 Baseline et rôles (WP04)
T019 Types générés et contrôles (WP04)

## Phase 3 — Serveur

### WP05 — Serveur : moteur et achats d'UV

**Prompt** : `tasks/WP05-api-achats-uv.md` · **Priorité** : P1 · **Dépend de** : WP02, WP04.
Les achats d'UV d'un grand livre `PLATFORM` passent par `C-CONVERSION`. **Test indépendant** : achat Wave et achat en
espèces, relevé à deux temps, annulation, 100 rejeux.

T020 `fundsModel` dans le contexte (WP05)
T021 Constructeurs de recharge (WP05)
T022 Type `DESK_DEBT_TO_OPERATOR` côté serveur (WP05)
T023 Tests unitaires (WP05)
T024 Tests d'intégration (WP05)

### WP06 — Serveur : dette du guichet

**Prompt** : `tasks/WP06-api-dette-guichet.md` · **Priorité** : P1 · **Dépend de** : WP03, WP05.
Refus du règlement, lecture de la dette, passage en créance à deux `PLATFORM_ADMIN`. **Test indépendant** : règlement
refusé, dépôt, règlement accepté ; passage en créance refusé avant le délai.

T025 Condition et couverture avant `SETTLING` (WP06)
T026 `getDeskDebt` (WP06)
T027 Action `DESK_DEBT_WRITEOFF` (WP06)
T028 Tests (WP06)

### WP07 — Serveur : versement unique au prestataire

**Prompt** : `tasks/WP07-api-versement-unique.md` · **Priorité** : P2 · **Dépend de** : WP03, WP05.
**Test indépendant** : un événement réglé donne un versement au prestataire, justifié ligne par ligne.

T029 Droit unique (WP07)
T030 Demande et exécution (WP07)
T031 Constructeur `PAYOUT_INITIATED` (WP07)
T032 Justificatif (WP07)
T033 Tests (WP07)

### WP08 — Serveur : événement, PSP, lectures de la plateforme

**Prompt** : `tasks/WP08-api-evenement-psp-plateforme.md` · **Priorité** : P2 · **Dépend de** : WP03, WP05.
**Test indépendant** : événement créé sans `issuer` ; configuration PSP plateforme ; position et couverture lues.

T034 Événement et catalogue (WP08)
T035 Configurations PSP (WP08)
T036 Lectures de la plateforme (WP08)
T037 Anomalie et export (WP08)
T038 Tests (WP08)

## Phase 4 — Démo et documents

### WP09 — Données de démo

**Prompt** : `tasks/WP09-demo-plateforme.md` · **Priorité** : P2 · **Dépend de** : WP06, WP07, WP08.

T039 Événement `PLATFORM` et parcours (WP09)
T040 Notice (WP09)

### WP10 — Documents et consignation

**Prompt** : `tasks/WP10-documents.md` · **Priorité** : P2 · **Dépend de** : WP09.

T041 SPECIFICATION et cible (WP10)
T042 ADR et points ouverts (WP10)
T043 Note aux équipes (WP10)
T044 PRD et PROMPTS (WP10)

## MVP

WP01 + WP02 + WP04 + WP05 : un achat d'UV converti, visible sur le relevé (démontrable vendredi). WP06 ferme la
boucle de la dette ; WP07 le versement.
