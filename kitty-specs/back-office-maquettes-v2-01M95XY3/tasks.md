# Work Packages: Back-office, refonte visuelle selon les maquettes PC v2

**Mission**: `back-office-maquettes-v2-01M95XY3` (mission 14c)
**Inputs**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, **`interfaces.md`**
(fait foi entre les lots : noms, signatures, répartition des fichiers, règles communes §0).
**Branche** : planification et fusion sur `feat/back-office-maquettes-v2` ; worktrees par lane (`lanes.json`).

Ordre : socle visuel (WP01) et carte des écrans (WP03) en parallèle, puis composants (WP02), puis coque (WP04) et les
écrans par famille (WP05 à WP09) en parallèle ; thème Keycloak (WP10) indépendant ; captures et consignation (WP11) en
dernier. Tests : ciblés par lot ; batterie complète, `build` et captures Playwright une fois à la fin (WP11, orchestrateur).

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Jetons `@theme`, fond et police du corps, retrait des anciennes variables | WP01 | |
| T002 | Polices Public Sans et Outfit par `next/font/local`, licence OFL | WP01 | [P] |
| T003 | Icônes Lucide recopiées, composant `Icon`, licence ISC, test | WP01 | [P] |
| T004 | Formats : FCFA, signe −, dates courtes et longues ; `Money`, `DateTime`, `Uv` | WP01 | [P] |
| T005 | Tests de format et retouches des attentes de format des tests de finance | WP01 | |
| T006 | `Button`, `Badge` (état en mot coloré), `Banner` (bandeaux) | WP02 | |
| T007 | `Card`, `Table`, `Input`, `Textarea`, `Label`, `Spinner` | WP02 | [P] |
| T008 | `PageHeader`, `DataTable`, `EmptyState`, `ErrorBanner`, `LoadMore`, `NotFound`, `AccessDenied`, `DownloadLink`, `RequireOperation` | WP02 | [P] |
| T009 | `WriteDialog` et `ReauthPrompt` : fenêtre et fond assombri, classes seulement | WP02 | |
| T010 | Composants nouveaux : `KeyFigures`, `Tabs`, `KeyValueList`, `ListRow` | WP02 | [P] |
| T011 | Tests des composants restylés et nouveaux | WP02 | |
| T012 | Carte : 62 écrans de `screens.json` classés face au contrat et au back-office | WP03 | |
| T013 | Entrées `BO-xx` hors maquette, groupes et ordre de la barre par profil | WP03 | |
| T014 | `screen-map.ts` : types, `SCREEN_MAP`, `findByRoute` | WP03 | [P] |
| T015 | Script `gen:screen-map` et `carte-ecrans.md` | WP03 | [P] |
| T016 | Tests : 62 identifiants, schéma, routes existantes, manques non vides | WP03 | |
| T017 | Profil et espaces (`profile.ts`) | WP04 | [P] |
| T018 | Modèle de la barre (`nav-model.ts`), `index.ts`, retrait de `lib/nav.ts` | WP04 | |
| T019 | Barre latérale noire, sélecteur d'espace, personne et déconnexion | WP04 | |
| T020 | Barre du haut : fil d'Ariane, sélecteur d'événement et étape, langue | WP04 | |
| T021 | Tableau de bord, page « accès refusé », textes communs fr et en | WP04 | |
| T022 | Tests : coque, entrées grisées, non-régression des entrées d'avant, espaces | WP04 | |
| T023 | Composant `TwoSignatureStub` et son bloc CSS | WP05 | |
| T024 | Détail d'une demande : talon, en-tête, état en mot coloré | WP05 | |
| T025 | Liste des demandes : onglets, tableau, états | WP05 | [P] |
| T026 | Tests des approbations restylées (décision inchangée) | WP05 | |
| T027 | Composant `EventTrack` et `stepStates` | WP06 | |
| T028 | Liste et détail d'un événement : piste, chiffres clés, liste clé-valeur | WP06 | |
| T029 | Liste et détail d'une vente | WP06 | [P] |
| T030 | Tests événements et ventes | WP06 | |
| T031 | Page des finances : en-tête, onglets, chiffres clés | WP07 | |
| T032 | Onglets relevé, rapprochement, versements, caisse, export et session de caisse | WP07 | |
| T033 | Tests des finances | WP07 | |
| T034 | Terminaux : liste, fiche, actions | WP08 | [P] |
| T035 | Bracelets : liste, fiche, actions | WP08 | [P] |
| T036 | Anomalies et modèles de téléphone | WP08 | [P] |
| T037 | Tests terminaux, bracelets, anomalies | WP08 | |
| T038 | Recherche et identification | WP09 | [P] |
| T039 | Configuration à trois niveaux | WP09 | [P] |
| T040 | Configurations PSP | WP09 | [P] |
| T041 | Tests recherche, identification, configuration, PSP | WP09 | |
| T042 | Squelette du thème `cashless` : `theme.properties`, messages fr et en | WP10 | |
| T043 | `template.ftl` en deux panneaux, formulaires du parent inchangés | WP10 | |
| T044 | CSS du thème et polices locales | WP10 | [P] |
| T045 | Montage du thème, `loginTheme` du royaume, procédure du README | WP10 | |
| T046 | `verifier-theme.sh` et essai sur un Keycloak jetable | WP10 | |
| T047 | Parcours Playwright des captures | WP11 | |
| T048 | Dossier de relecture `captures-14c/` (capture et PNG côte à côte) | WP11 | |
| T049 | Contrôles de fin : couleurs en dur, `build`, batterie complète, CSP | WP11 | |
| T050 | Consignation : ADR de la mission, points ouverts, fichiers à faire relire | WP11 | |

## Phase 1 — Socle (en parallèle)

### WP01 — Socle visuel : jetons, polices, icônes, formats
**Prompt** : `tasks/WP01-socle-visuel.md` · **Priorité** : P1 · **Dépend de** : aucun
**But** : poser une fois les valeurs des maquettes (FR-001, FR-009, FR-013). **Test indépendant** : `format.test.ts`,
`icon.test.tsx`, test de la CSP inchangé et vert.
T001 Jetons `@theme`, fond et police du corps, retrait des anciennes variables (WP01)
T002 Polices par `next/font/local`, licence OFL (WP01)
T003 Icônes Lucide recopiées, `Icon`, licence ISC, test (WP01)
T004 Formats FCFA, signe −, dates ; `Money`, `DateTime`, `Uv` (WP01)
T005 Tests de format et retouches des attentes de format des tests de finance (WP01)
**Risques** : attribut `style` interdit par la CSP ; espaces insécables (U+202F, U+00A0) ; tests de finance (retouche
permise, `interfaces.md` §8).

### WP03 — Carte des 62 écrans
**Prompt** : `tasks/WP03-carte-ecrans.md` · **Priorité** : P1 · **Dépend de** : aucun
**But** : classer les 62 écrans et nourrir la barre (FR-016, FR-017). **Test indépendant** : `screen-map.test.ts`.
T012 Carte : 62 écrans classés (WP03)
T013 Entrées hors maquette, groupes et ordre (WP03)
T014 `screen-map.ts` (WP03)
T015 Script et `carte-ecrans.md` (WP03)
T016 Tests (WP03)
**Risques** : classer « servi » un écran partiel ; route ou opération inventée (C-001).

### WP10 — Thème Keycloak
**Prompt** : `tasks/WP10-theme-keycloak.md` · **Priorité** : P2 · **Dépend de** : aucun
**But** : connexion et activation dans l'apparence de COM-01 et COM-02, sans toucher aux flux (FR-014, FR-015).
T042 Squelette du thème (WP10)
T043 `template.ftl` (WP10)
T044 CSS et polices (WP10)
T045 Montage, royaume, procédure (WP10)
T046 Script de vérification et essai jetable (WP10)
**Risques** : gabarit qui perd un message ou un champ ; ressource externe ; instance partagée touchée (interdit).

## Phase 2 — Composants

### WP02 — Composants communs restylés et nouveaux
**Prompt** : `tasks/WP02-composants.md` · **Priorité** : P1 · **Dépend de** : WP01
**But** : tous les écrans prennent l'apparence des maquettes sans être modifiés (FR-007, FR-008, FR-010).
T006 `Button`, `Badge`, `Banner` (WP02)
T007 `Card`, `Table`, champs, `Spinner` (WP02)
T008 En-tête de page et composants d'état (WP02)
T009 `WriteDialog`, `ReauthPrompt` (WP02)
T010 `KeyFigures`, `Tabs`, `KeyValueList`, `ListRow` (WP02)
T011 Tests (WP02)
**Risques** : API d'un composant changée (casse les écrans) ; logique de `WriteDialog` touchée (FR-019).

## Phase 3 — Coque et écrans (en parallèle)

### WP04 — Coque par profil
**Prompt** : `tasks/WP04-coque-profil.md` · **Priorité** : P1 · **Dépend de** : WP01, WP02, WP03
T017 Profil et espaces (WP04)
T018 Modèle de la barre, retrait de `lib/nav.ts` (WP04)
T019 Barre latérale et sélecteur d'espace (WP04)
T020 Barre du haut (WP04)
T021 Tableau de bord, accès refusé, textes communs (WP04)
T022 Tests (WP04)
**Risques** : écran perdu (FR-004) ; griser pris pour un contrôle (C-005) ; appel API ajouté (interdit).

### WP05 — Approbations et talon à deux signatures
**Prompt** : `tasks/WP05-approbations-talon.md` · **Priorité** : P1 · **Dépend de** : WP02
T023 `TwoSignatureStub` (WP05)
T024 Détail d'une demande (WP05)
T025 Liste des demandes (WP05)
T026 Tests (WP05)

### WP06 — Événements, piste des étapes, ventes
**Prompt** : `tasks/WP06-evenements-ventes.md` · **Priorité** : P1 · **Dépend de** : WP02
T027 `EventTrack` (WP06)
T028 Liste et détail d'un événement (WP06)
T029 Ventes (WP06)
T030 Tests (WP06)

### WP07 — Finances
**Prompt** : `tasks/WP07-finances.md` · **Priorité** : P2 · **Dépend de** : WP02
T031 Page des finances (WP07)
T032 Onglets et session de caisse (WP07)
T033 Tests (WP07)

### WP08 — Terminaux, bracelets, anomalies, modèles de téléphone
**Prompt** : `tasks/WP08-terminaux-bracelets-anomalies.md` · **Priorité** : P2 · **Dépend de** : WP02
T034 Terminaux (WP08)
T035 Bracelets (WP08)
T036 Anomalies et modèles de téléphone (WP08)
T037 Tests (WP08)

### WP09 — Recherche, identification, configuration, PSP
**Prompt** : `tasks/WP09-recherche-config-psp.md` · **Priorité** : P2 · **Dépend de** : WP02
T038 Recherche et identification (WP09)
T039 Configuration (WP09)
T040 PSP (WP09)
T041 Tests (WP09)

## Phase 4 — Preuves et consignation

### WP11 — Captures, contrôles de fin, consignation
**Prompt** : `tasks/WP11-captures-consignation.md` · **Priorité** : P1 · **Dépend de** : WP04 à WP10
T047 Parcours des captures (WP11)
T048 Dossier de relecture (WP11)
T049 Contrôles de fin (WP11)
T050 Consignation (WP11)
**Risques** : exige l'API partagée et Keycloak (orchestrateur) ; ne jamais arrêter l'instance partagée.

## Parallélisme

WP01, WP03, WP10 démarrent ensemble ; WP02 suit WP01 ; WP04 à WP09 démarrent dès WP02 (et WP03 pour WP04) ; WP11 en
dernier. Pas plus de 3 sessions d'implémentation simultanées (consigne du porteur). MVP démontrable : WP01, WP02, WP03,
WP04, WP05, WP06.
