# Work Packages: Back-office web, premier lot

**Inputs**: `kitty-specs/back-office-web-01M8W82D/` — spec.md, plan.md, research.md, data-model.md,
contracts/bff-operations.md, contracts/session.md, quickstart.md, **interfaces.md (fait foi entre lots)**.
**Branche** : planification et fusion sur `feat/back-office-web`.
**Fiche commune** : `docs/passation-bo/fiche-implementation.md` (règles, commandes, tests, relecture).

**Tests** : mode accéléré : chaque lot lance ses tests ciblés (Jest du back-office) ; le parcours Playwright (WP09)
tourne contre Keycloak et l'API réels ; une batterie complète unique par l'orchestrateur avant la PR.

**Ordre** : WP01 et WP02 en parallèle ; WP03 après WP01 ; puis WP04 et WP05 en parallèle (après WP03 ; WP05
importe `require-session`, analyse F1) ; WP06, WP07, WP08 en parallèle après WP05 ; WP09 en dernier. Hors lots : le redéploiement de l'API partagée reliée à Keycloak est
fait par l'orchestrateur avec l'accord du porteur.

## Subtask Index

| ID | Description | WP | Parallel |
|---|---|---|---|
| T001 | Paquet `@cashless/back-office`, workspace, dépendances exactes, contrôle de la chaîne d'approvisionnement | WP01 | |
| T002 | Next.js, TypeScript, Tailwind, en-têtes de sécurité, pages racine | WP01 | |
| T003 | Jest (serveur et écrans) et Playwright configurés, tests témoins | WP01 | |
| T004 | `cn()` et composants `ui/` sans Radix | WP01 | [P] |
| T005 | Générateur de la carte `x-roles` et test de fraîcheur | WP01 | [P] |
| T006 | ESLint et Prettier étendus à l'application | WP01 | |
| T007 | Keycloak 26 en Docker (port 8180) | WP02 | [P] |
| T008 | Royaume `cashless` : client confidentiel, audience, personnes de démo | WP02 | |
| T009 | `seed-staff.ts` : personnes liées à `app_user` et rôles | WP02 | |
| T010 | Mode d'emploi et vérification de bout en bout du jeton contre l'API locale | WP02 | |
| T011 | `config.ts`, garde de production, `instrumentation.ts`, tests | WP03 | |
| T012 | Magasin de sessions et cookie, tests | WP03 | [P] |
| T013 | Client OIDC (`openid-client`) et `safeReturnTo` | WP03 | |
| T014 | Route de connexion (PKCE, `state`, `nonce`) et retour (`/auth/callback`) | WP03 | |
| T015 | Déconnexion, `getAccessToken` (rafraîchissement), `hasSession` | WP03 | |
| T016 | Tests des flux de session (OIDC simulé) et mutations | WP03 | |
| T017 | Registre des 24 opérations et test de cohérence avec le contrat | WP04 | |
| T018 | `callApi` : appel `/v1` avec jeton, délais, en-têtes | WP04 | |
| T019 | Route `/api/bff/[operation]` : liste fermée, validation des paramètres, relais des réponses | WP04 | |
| T020 | Protections des écritures (`Origin`, `X-Requested-With`), journal sans données personnelles | WP04 | |
| T021 | Tests du relais et mutations | WP04 | |
| T022 | Client du relais `bff-client.ts`, `ApiFailure`, types de réponse | WP05 | |
| T023 | Langues : fournisseur, `useT`, textes communs et d'erreurs, test des clés | WP05 | |
| T024 | Formats (UV, FCFA, dates dans le fuseau) et messages d'erreur | WP05 | [P] |
| T025 | Profil du personnel, `canCall`, menus | WP05 | |
| T026 | Gabarits, `middleware.ts`, tableau de bord, « aucun accès » | WP05 | |
| T027 | Composants communs et `useCursorList` | WP05 | |
| T028 | Aide de test des écrans et tests de la coquille | WP05 | |
| T029 | Liste des événements | WP06 | |
| T030 | Fiche d'un événement, configuration en vigueur, liens | WP06 | |
| T031 | Liste des ventes (pages successives, filtres) | WP06 | |
| T032 | Détail d'une vente | WP06 | |
| T033 | Anomalies : liste, filtres, classement | WP06 | |
| T034 | Tests des écrans de WP06 | WP06 | |
| T035 | Recherche : bracelet, portefeuille, client par numéro | WP07 | |
| T036 | Terminaux : liste et fiche, niveau NFC | WP07 | [P] |
| T037 | Modèles de téléphone | WP07 | [P] |
| T038 | Demandes à deux personnes : liste et fiche | WP07 | [P] |
| T039 | Tests des écrans de WP07 | WP07 | |
| T040 | Page finances : onglets selon les rôles | WP08 | |
| T041 | Relevé par partie et téléchargement CSV | WP08 | |
| T042 | Soldes restants et sessions de caisse | WP08 | |
| T043 | Droits à versement, versements, rapprochement | WP08 | |
| T044 | Export comptable | WP08 | |
| T045 | Tests des écrans de WP08 | WP08 | |
| T046 | Parcours Playwright : organisatrice (FR), prestataire (EN), sans rôle, déconnexion | WP09 | |
| T047 | Preuves NFR-001 et NFR-003 dans le parcours | WP09 | |
| T048 | Points ouverts, pile logicielle, note aux équipes | WP09 | [P] |
| T049 | Répétition de la démonstration et compte rendu | WP09 | |

## Phase 1 — Fondations

### WP01 — Socle de l'application (`tasks/WP01-socle-application.md`)

- **Goal** : `apps/back-office` démarre (`npm run dev`), se teste (Jest, Playwright configurés), avec ses composants de
  base et la carte des rôles générée.
- **Priority** : P1, bloquant. **Independent test** : `npm run build -w @cashless/back-office` et
  `npx jest` du paquet passent ; `gen:roles --check` passe.
- **Included subtasks** :
  T001 Paquet, workspace, dépendances (WP01)
  T002 Next, TypeScript, Tailwind, pages racine (WP01)
  T003 Jest et Playwright (WP01)
  T004 `cn()` et composants `ui/` (WP01)
  T005 Carte `x-roles` (WP01)
  T006 ESLint et Prettier (WP01)
- **Dependencies** : none. **Risks** : chaîne d'approvisionnement (R-09) ; versions de Next 15 / React 19 / Tailwind 4.

### WP02 — Keycloak et personnel de démonstration (`tasks/WP02-keycloak-personnel-demo.md`)

- **Goal** : un Keycloak local émet des jetons que l'API accepte pour quatre personnes de démo aux rôles connus.
- **Priority** : P1. **Independent test** : un jeton de `orga.demo` obtenu de Keycloak appelle `GET /v1/staff/me` sur
  une API locale reliée à Keycloak et rend le rôle `ORGANIZER_ADMIN`.
- **Included subtasks** :
  T007 Keycloak en Docker (WP02)
  T008 Royaume et personnes (WP02)
  T009 `seed-staff.ts` (WP02)
  T010 Mode d'emploi et vérification (WP02)
- **Dependencies** : none. **Risks** : `iss` identique partout ; audience `cashless-api`.

## Phase 2 — Connexion, relais, coquille

### WP03 — Connexion et session côté serveur (`tasks/WP03-connexion-session.md`)

- **Goal** : connexion, retour, déconnexion et rafraîchissement par `openid-client`, jetons gardés côté serveur, cookie
  opaque ; démarrage refusé en production avec une configuration de test.
- **Priority** : P1, sécurité. **Independent test** : tests Jest de session, de flux (OIDC simulé) et de garde.
- **Included subtasks** :
  T011 Configuration et garde (WP03)
  T012 Magasin et cookie (WP03)
  T013 Client OIDC et `safeReturnTo` (WP03)
  T014 Connexion et retour (WP03)
  T015 Déconnexion, jeton d'accès, `hasSession` (WP03)
  T016 Tests et mutations (WP03)
- **Dependencies** : WP01. **Risks** : fichiers à faire relire par une personne.

### WP04 — Relais vers l'API (`tasks/WP04-relais-api.md`)

- **Goal** : `/api/bff/[operation]` relaie les 24 opérations, et seulement elles, avec le jeton de la session.
- **Priority** : P1, sécurité. **Independent test** : tests Jest du relais (API simulée par `fetch` mocké).
- **Included subtasks** :
  T017 Registre et cohérence avec le contrat (WP04)
  T018 `callApi` (WP04)
  T019 Route du relais (WP04)
  T020 Protections des écritures et journal (WP04)
  T021 Tests et mutations (WP04)
- **Dependencies** : WP03. **Risks** : fichiers à faire relire par une personne.

### WP05 — Coquille : profil, menus, langues, erreurs, formats (`tasks/WP05-coquille.md`)

- **Goal** : la coquille du personnel (menus selon les rôles, deux langues, erreurs lisibles, formats) et les briques
  communes des écrans.
- **Priority** : P1. **Independent test** : tests Jest de la coquille (profils simulés) et test des clés FR/EN.
- **Included subtasks** :
  T022 Client du relais (WP05)
  T023 Langues (WP05)
  T024 Formats et messages d'erreur (WP05)
  T025 Profil, droits, menus (WP05)
  T026 Gabarits, `middleware`, tableau de bord, « aucun accès » (WP05)
  T027 Composants communs, `useCursorList` (WP05)
  T028 Aide de test et tests de la coquille (WP05)
- **Dependencies** : WP01, WP03. **Risks** : clés de textes ; forme des erreurs `problem+json`.

## Phase 3 — Écrans

### WP06 — Événements, ventes, anomalies (`tasks/WP06-evenements-ventes-anomalies.md`)

- **Goal** : US2, US3, US4. **Priority** : P1. **Independent test** : tests Jest des écrans (relais simulé).
- **Included subtasks** :
  T029 Liste des événements (WP06)
  T030 Fiche d'un événement (WP06)
  T031 Liste des ventes (WP06)
  T032 Détail d'une vente (WP06)
  T033 Anomalies et classement (WP06)
  T034 Tests (WP06)
- **Dependencies** : WP05.

### WP07 — Recherche, terminaux, modèles, demandes (`tasks/WP07-recherche-terminaux-demandes.md`)

- **Goal** : US5, US6, US7. **Priority** : P2. **Independent test** : tests Jest des écrans (relais simulé).
- **Included subtasks** :
  T035 Recherche (WP07)
  T036 Terminaux (WP07)
  T037 Modèles de téléphone (WP07)
  T038 Demandes à deux personnes (WP07)
  T039 Tests (WP07)
- **Dependencies** : WP05.

### WP08 — Comptabilité et finances de l'événement (`tasks/WP08-finances-evenement.md`)

- **Goal** : US8 (besoin du directeur), lecture seule. **Priority** : P1. **Independent test** : tests Jest des écrans.
- **Included subtasks** :
  T040 Page et onglets (WP08)
  T041 Relevé par partie (WP08)
  T042 Soldes restants et caisses (WP08)
  T043 Versements et rapprochement (WP08)
  T044 Export comptable (WP08)
  T045 Tests (WP08)
- **Dependencies** : WP05.

## Phase 4 — Démonstration

### WP09 — Parcours de démonstration et documents (`tasks/WP09-parcours-demonstration.md`)

- **Goal** : le parcours du 04/12/2026 passe de bout en bout (Playwright, deux langues) contre Keycloak et l'API ;
  dettes consignées ; note aux équipes.
- **Priority** : P1. **Independent test** : `npm run e2e -w @cashless/back-office` vert sur l'environnement de démo.
- **Included subtasks** :
  T046 Parcours Playwright (WP09)
  T047 Preuves NFR-001 et NFR-003 (WP09)
  T048 Documents (WP09)
  T049 Répétition et compte rendu (WP09)
- **Dependencies** : WP02, WP04, WP06, WP07, WP08.
