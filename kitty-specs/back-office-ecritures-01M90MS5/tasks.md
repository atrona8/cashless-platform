# Work Packages: Back-office web, second lot : écritures à deux personnes

**Mission**: `back-office-ecritures-01M90MS5` (mission 14b)
**Inputs**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, **`interfaces.md`**
(fait foi entre les lots : noms, signatures, répartition des fichiers).
**Branche** : planification et fusion sur `feat/back-office-ecritures` ; worktrees par lane (`lanes.json`).

Ordre (décision du porteur `01M90MSTYX2CGBGG298G9KVPPZ`) : socle de sécurité (WP01 à WP04), puis approbations (WP05),
terminaux et bracelets (WP06, WP07), identification (WP08), configuration et PSP (WP09, WP10), relevé (WP11), puis
textes, démonstration et consignation (WP12, WP13). Tests : ciblés par lot ; batterie complète une fois avant la PR.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Configuration : variables de sessions, clés, refus en production | WP01 | |
| T002 | Migrations `db/` et scripts `db:create`, `db:migrate` | WP01 | [P] |
| T003 | Chiffrement des jetons et hachage des identifiants (`crypto.ts`) | WP01 | [P] |
| T004 | Magasin en mémoire (12 h) et magasin PostgreSQL | WP01 | |
| T005 | Appelants rendus asynchrones | WP01 | |
| T006 | Dépendance `pg` 8.23.1 et variable de test en CI | WP01 | |
| T007 | Tests du magasin, du chiffrement et de la configuration | WP01 | |
| T008 | Adresse du client (`client-ip.ts`) | WP02 | [P] |
| T009 | Connexions en cours en base ou en mémoire, plafond 20 par adresse | WP02 | |
| T010 | Route `/auth/reauth` et page `/auth/reauth/done` | WP02 | |
| T011 | Retour de Keycloak : `auth_time`, même `sub`, mise à jour de la session | WP02 | |
| T012 | Tests de la connexion et de la réauthentification | WP02 | |
| T013 | Constructeur de CSP pur | WP03 | [P] |
| T014 | Middleware à nonce, retrait de la CSP statique | WP03 | |
| T015 | Nonce dans la mise en page | WP03 | |
| T016 | Tests de la CSP | WP03 | |
| T017 | Liste fermée étendue à 51 opérations, corps CSV | WP04 | |
| T018 | Garde de réauthentification récente dans le relais | WP04 | |
| T019 | Client : types, `bffPost` CSV, `useWrite`, fenêtre de réauthentification | WP04 | |
| T020 | Composants `WriteDialog` et `ReauthPrompt`, messages communs | WP04 | |
| T021 | Classement d'anomalie passé à `useWrite` | WP04 | |
| T022 | Tests du relais et du client d'écriture | WP04 | |
| T023 | Panneau de décision (approuver, refuser + note) | WP05 | |
| T024 | Jamais à l'auteur ; demande décidée ailleurs ou expirée | WP05 | |
| T025 | Messages et tests des décisions | WP05 | |
| T026 | Actions sur un terminal (suspendre, réactiver, révoquer) | WP06 | |
| T027 | Messages et tests des terminaux | WP06 | |
| T028 | Liste et fiche des bracelets | WP07 | |
| T029 | Actions sur un bracelet (liste noire, perte, récupération, réintégration) | WP07 | |
| T030 | Messages et tests des bracelets | WP07 | |
| T031 | Identification d'un festivalier depuis la vue portefeuille | WP08 | |
| T032 | Révocation d'une identification | WP08 | |
| T033 | Messages et tests de l'identification | WP08 | |
| T034 | Lecture de la version en vigueur par niveau | WP09 | |
| T035 | Table modifiable et aperçu des différences | WP09 | |
| T036 | Publication, refus par clé, conflit | WP09 | |
| T037 | Messages et tests de la configuration | WP09 | |
| T038 | Liste et fiche des configurations PSP | WP10 | |
| T039 | Création d'un brouillon et demande de changement | WP10 | |
| T040 | Messages et tests des PSP | WP10 | |
| T041 | Import d'un relevé CSV | WP11 | |
| T042 | Lignes du relevé et rattachement | WP11 | |
| T043 | Messages et tests du rapprochement | WP11 | |
| T044 | Menus des nouveaux écrans | WP12 | |
| T045 | Parcours Playwright des cinq familles et de la réauthentification | WP12 | |
| T046 | Vérification de Keycloak (`auth_time`) et données de démo | WP12 | |
| T047 | Fiche de passation et note aux équipes | WP12 | |
| T048 | ADR-317, levée d'ADR-310 et ADR-312 | WP13 | [P] |
| T049 | Points ouverts (OP-N230, OP-N232) | WP13 | [P] |
| T050 | Pile logicielle : `pg` au back-office | WP13 | [P] |

## Phase 1 — Socle de sécurité

### WP01 — Sessions en base PostgreSQL, chiffrées, à durée absolue (`tasks/WP01-sessions-postgresql.md`)

- **Goal**: sessions partagées entre instances et durables (ADR-310), jetons chiffrés, durée absolue 12 h (ADR-312 point 1).
- **Priority**: P1 · **Independent test**: redémarrer le serveur, la session reste valide ; une session de 12 h est fermée.
- Subtasks: T001, T002, T003, T004, T005, T006, T007
- **Dependencies**: none
- **Risks**: passage synchrone → asynchrone ; clé absente en production (refus de démarrage).

### WP02 — Connexion : plafond par adresse et réauthentification (`tasks/WP02-connexion-reauthentification.md`)

- **Goal**: 20 connexions en cours par adresse (ADR-312 point 2) ; route de réauthentification et contrôle de `auth_time`.
- **Priority**: P1 · **Independent test**: la 21e connexion d'une adresse rend 429 ; une réauthentification met à jour `authTime`.
- Subtasks: T008, T009, T010, T011, T012
- **Dependencies**: WP01
- **Risks**: `X-Forwarded-For` falsifiable (défaut : ignoré) ; `auth_time` absent (refus).

### WP03 — CSP stricte à nonce (`tasks/WP03-csp-nonce.md`)

- **Goal**: aucun script étranger exécuté (FR-015).
- **Priority**: P1 · **Independent test**: en-tête CSP présent avec un nonce différent à chaque requête, sans `unsafe-eval` en production.
- Subtasks: T013, T014, T015, T016
- **Dependencies**: none
- **Risks**: pages devenues dynamiques ; Next en développement.

### WP04 — Relais des écritures et client d'écriture (`tasks/WP04-relais-ecritures.md`)

- **Goal**: liste fermée de 51 opérations, garde de réauthentification, clé d'idempotence obligatoire, `useWrite`.
- **Priority**: P1 · **Independent test**: une écriture avec une authentification ancienne rend 401 `REAUTH_REQUIRED` sans appel API ; après réauthentification, même clé, une seule écriture.
- Subtasks: T017, T018, T019, T020, T021, T022
- **Dependencies**: WP01, WP02
- **Risks**: élargir la liste au-delà du besoin (test d'égalité).

## Phase 2 — Familles d'écritures

### WP05 — Décision des demandes à deux personnes (`tasks/WP05-decision-demandes.md`)

- Subtasks: T023, T024, T025 · **Dependencies**: WP04 · **Priority**: P1
- **Independent test**: B approuve la demande de A ; A ne voit aucune action.

### WP06 — Terminaux (`tasks/WP06-terminaux.md`)

- Subtasks: T026, T027 · **Dependencies**: WP04 · **Priority**: P1
- **Independent test**: suspendre, réactiver, révoquer un terminal avec motif.

### WP07 — Bracelets (`tasks/WP07-bracelets.md`)

- Subtasks: T028, T029, T030 · **Dependencies**: WP04 · **Priority**: P1
- **Independent test**: déclarer un bracelet perdu puis le récupérer ; demander une réintégration.

### WP08 — Identification d'un festivalier (`tasks/WP08-identification.md`)

- Subtasks: T031, T032, T033 · **Dependencies**: WP04 · **Priority**: P2
- **Independent test**: identifier puis révoquer avec motif.

### WP09 — Versions de configuration (`tasks/WP09-configuration.md`)

- Subtasks: T034, T035, T036, T037 · **Dependencies**: WP04 · **Priority**: P2
- **Independent test**: modifier un réglage, voir l'aperçu, publier ; valeur hors bornes refusée en face de la clé.

### WP10 — Configurations PSP (`tasks/WP10-psp.md`)

- Subtasks: T038, T039, T040 · **Dependencies**: WP04 · **Priority**: P2
- **Independent test**: créer un brouillon, demander son activation (demande à deux).

### WP11 — Relevé et rapprochement (`tasks/WP11-releve-rapprochement.md`)

- Subtasks: T041, T042, T043 · **Dependencies**: WP04 · **Priority**: P3
- **Independent test**: importer un CSV, rattacher une ligne à une transaction.

## Phase 3 — Démonstration et consignation

### WP12 — Menus, parcours de démonstration, passation (`tasks/WP12-demonstration-passation.md`)

- Subtasks: T044, T045, T046, T047 · **Dependencies**: WP05, WP06, WP07, WP08, WP09, WP10, WP11, WP03 · **Priority**: P2
- **Independent test**: le parcours Playwright joue les cinq familles et la réauthentification sur Keycloak et l'API réels.

### WP13 — Consignation de la sécurité (`tasks/WP13-consignation-securite.md`)

- Subtasks: T048, T049, T050 · **Dependencies**: WP01, WP02, WP03, WP04 · **Priority**: P2
- **Independent test**: ADR-317 écrit ; ADR-310 et ADR-312 marqués levés ou resserrés avec les tests qui les épinglent.

## Parallélisme

- WP01 et WP03 en parallèle ; WP02 après WP01 ; WP04 après WP02.
- WP05 à WP11 en parallèle après WP04 (fichiers disjoints, `interfaces.md` §6) ; 2 ou 3 sessions à la fois.
- WP13 dès que WP01 à WP04 sont approuvés ; WP12 en dernier.

## MVP

WP01 à WP05 : socle de sécurité et décision des demandes à deux personnes.
