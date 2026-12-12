# Work Packages: Profil de l'utilisateur (mission K)

**Inputs**: `kitty-specs/profil-utilisateur-01M9MNK0/` — `spec.md`, `plan.md`, `research.md`, `data-model.md`,
`contracts/contract-delta.md`, `quickstart.md`, **`interfaces.md` (fait foi entre lots)**.
**Fiche commune** : `docs/passation-K/fiche-implementation.md` (à lire par chaque implémenteur et relecteur).
**Branche** : planification et fusion sur `feat/profil-utilisateur`.

**Tests** : exigés par la spec (règle du projet : chaque règle entre par un test qui échoue). Mode accéléré : tests
ciblés par lot, batterie complète par l'orchestrateur avant la PR.

**Organisation** : documents (WP01) et base (WP02, WP03) d'abord ; contrat (WP04) et coffre (WP05) en parallèle ;
serveur (WP06, WP07, WP08) ; purge et balayages (WP09) ; back-office (WP10).

## Subtask Index

| ID | Description | WP | Parallel |
|----|-------------|----|----------|
| T001 | ADR-353 (amende §13.5), ADR-354 (photo), ADR-355 (lecture nominative, statistiques) | WP01 | [P] |
| T002 | OP-N326, OP-N327, OP-N328 et leurs lignes d'index | WP01 | [P] |
| T003 | SPECIFICATION §13.5 : renvoi à ADR-353 | WP01 | |
| T004 | Reports dans PRD et PROMPTS (hébergement, KA, mission K) | WP01 | |
| T005 | Tables `customer_profile`, `staff_profile`, RLS, CHECK | WP02 | |
| T006 | Gardes CL083, CL085 (déclencheurs) | WP02 | |
| T007 | `profile_photo`, `staff_phone_challenge` | WP02 | |
| T008 | `app_user.phone_verified_at` et son déclencheur ; `otp_challenge` usage `PHONE_CHANGE` | WP02 | |
| T009 | pgTAP `tests_user_profile.sql` | WP02 | |
| T010 | Fonctions `staff_profile_*`, `staff_photo_*` | WP03 | |
| T011 | Fonctions `staff_phone_challenge_create`, `_check` | WP03 | |
| T012 | `event_audience_stats` | WP03 | [P] |
| T013 | `purge_expired_profiles` | WP03 | [P] |
| T014 | Droits de la mission dans `post-roles.sql` | WP03 | |
| T015 | pgTAP `tests_user_profile_functions.sql` | WP03 | |
| T016 | Chemins du festivalier et du personnel dans `openapi.yaml` | WP04 | |
| T017 | Chemins du support et des statistiques | WP04 | |
| T018 | Schémas, `ProblemCode`, messages fr et en | WP04 | |
| T019 | Base de stabilité, génération, types du back-office | WP04 | |
| T020 | Contrôle « aucune donnée personnelle en chemin ou en requête » | WP04 | |
| T021 | `profile-photo-format.ts` | WP05 | [P] |
| T022 | `profile-photo-vault.ts` | WP05 | |
| T023 | `PROFILE_KEYRING` dans `config.ts`, refus en production | WP05 | |
| T024 | Module global et tests unitaires | WP05 | |
| T025 | `/me/profile` (lecture, écriture, `complete`) | WP06 | |
| T026 | `/me/profile/photo` (dépôt, lecture, suppression) | WP06 | |
| T027 | `/staff/me/profile` par fonctions, personne de la plateforme comprise | WP06 | |
| T028 | `/staff/me/profile/photo` | WP06 | |
| T029 | `sqlstate-map.ts` (CL083 à CL085) | WP06 | |
| T030 | Tests d'intégration du profil par soi-même | WP06 | |
| T031 | Usage `PHONE_CHANGE` dans `customer-auth.service.ts` | WP07 | |
| T032 | `/me/phone-change` et `/confirm` | WP07 | |
| T033 | `/staff/me/phone-verification` et `/confirm` | WP07 | |
| T034 | Tests : code faux, rejoué, autre usage, limites, numéro pris | WP07 | |
| T035 | Lecture du support : `OPERATOR_ADMIN` | WP08 | |
| T036 | Lecture du support : `PLATFORM_ADMIN` sous `/operators/{operator_id}` | WP08 | |
| T037 | Audit `PROFILE_VIEWED`, `PROFILE_PHOTO_VIEWED` | WP08 | |
| T038 | `GET /events/{event_id}/audience-stats` | WP08 | [P] |
| T039 | Tests de borne (rôles exclus, autre prestataire, personne de la plateforme) | WP08 | |
| T040 | Travailleur `profile-purge` du processus `maintenance` | WP09 | |
| T041 | Test d'intégration de la purge | WP09 | |
| T042 | Cas `x-roles` et cas d'isolement des 23 opérations | WP09 | |
| T043 | Test transverse : aucune donnée du profil dans les journaux | WP09 | |
| T044 | Relais : 23 opérations dans `operations.ts` | WP10 | |
| T045 | « Mon profil » et vérification du numéro | WP10 | |
| T046 | Invitation non bloquante dans la coque | WP10 | |
| T047 | Fiche du support (festivalier, personnel) | WP10 | |
| T048 | Statistiques de l'événement | WP10 | |
| T049 | Cinq langues, codes d'audit, tests de l'interface | WP10 | |

## Phase 1 - Documents

### WP01 — Documents : ADR, points ouverts, SPEC §13.5 (Priorité : P0)

**Prompt** : `tasks/WP01-documents.md` · **Dépend de** : aucun
**Objectif** : la minimisation de §13.5 est amendée et chaque écart est consigné avant le code (C-001, C-002, C-004).
**Test indépendant** : les ADR et OP existent, sont indexés et cités par PRD et PROMPTS.

T001 ADR-353, ADR-354, ADR-355 (WP01)
T002 OP-N326, OP-N327, OP-N328 (WP01)
T003 SPECIFICATION §13.5 (WP01)
T004 PRD et PROMPTS (WP01)

## Phase 2 - Base

### WP02 — Base : tables du profil, photo, défis, gardes (Priorité : P1)

**Prompt** : `tasks/WP02-base-tables.md` · **Dépend de** : aucun
**Objectif** : `M/0126_user_profile.sql` (`interfaces.md` §1.1, §1.2), prouvé par pgTAP.

T005 Tables du profil (WP02)
T006 Gardes CL083, CL085 (WP02)
T007 Photo et défis du personnel (WP02)
T008 `app_user`, `otp_challenge` (WP02)
T009 pgTAP (WP02)

### WP03 — Base : fonctions, statistiques, purge, droits (Priorité : P1)

**Prompt** : `tasks/WP03-base-fonctions-droits.md` · **Dépend de** : WP02
**Objectif** : `M/0127_user_profile_functions.sql` et la section « Mission K » de `post-roles.sql` (§1.3).

T010 Profil et photo du personnel (WP03)
T011 Défis du numéro du personnel (WP03)
T012 Statistiques (WP03)
T013 Purge (WP03)
T014 Droits (WP03)
T015 pgTAP (WP03)

## Phase 3 - Contrat et coffre

### WP04 — Contrat : 23 opérations (Priorité : P1)

**Prompt** : `tasks/WP04-contrat.md` · **Dépend de** : aucun
**Objectif** : `openapi.yaml` et ce qui en dépend (§2), ajouts seulement.

T016 Chemins de soi-même (WP04)
T017 Chemins du support et des statistiques (WP04)
T018 Schémas et codes (WP04)
T019 Stabilité, génération, types (WP04)
T020 Contrôle des paramètres (WP04)

### WP05 — Coffre de la photo du profil (Priorité : P1)

**Prompt** : `tasks/WP05-coffre-photo.md` · **Dépend de** : aucun
**Objectif** : format, chiffrement, anneau `PROFILE_KEYRING`, refus de démarrage en production (§3.1, C-005).

T021 Format (WP05)
T022 Coffre (WP05)
T023 Configuration (WP05)
T024 Module et tests (WP05)

## Phase 4 - Serveur

### WP06 — Profil par soi-même : festivalier et personnel (Priorité : P1) MVP

**Prompt** : `tasks/WP06-api-profil-soi-meme.md` · **Dépend de** : WP03, WP04, WP05
**Objectif** : récits 1 et 2 (FR-001 à FR-004, FR-006).

T025 `/me/profile` (WP06)
T026 `/me/profile/photo` (WP06)
T027 `/staff/me/profile` (WP06)
T028 `/staff/me/profile/photo` (WP06)
T029 `sqlstate-map.ts` (WP06)
T030 Tests (WP06)

### WP07 — Téléphone vérifié par code (Priorité : P2)

**Prompt** : `tasks/WP07-api-telephone.md` · **Dépend de** : WP03, WP04
**Objectif** : récit 3 et vérification du numéro du personnel (FR-005, NFR-004).

T031 Usage `PHONE_CHANGE` (WP07)
T032 Changement du festivalier (WP07)
T033 Vérification du personnel (WP07)
T034 Tests (WP07)

### WP08 — Lecture du support et statistiques (Priorité : P2)

**Prompt** : `tasks/WP08-api-support-statistiques.md` · **Dépend de** : WP03, WP04, WP05, WP06
**Objectif** : récits 4 et 5 (FR-007 à FR-012).

T035 Lecture `OPERATOR_ADMIN` (WP08)
T036 Lecture `PLATFORM_ADMIN` (WP08)
T037 Audit (WP08)
T038 Statistiques (WP08)
T039 Tests de borne (WP08)

## Phase 5 - Transverse et interface

### WP09 — Purge et balayages transverses (Priorité : P2)

**Prompt** : `tasks/WP09-purge-balayages.md` · **Dépend de** : WP06, WP07, WP08
**Objectif** : FR-013, NFR-001, NFR-003 ; matrice `x-roles` et isolement des 23 opérations.

T040 Travailleur (WP09)
T041 Test de la purge (WP09)
T042 Cas `x-roles` et d'isolement (WP09)
T043 Aucune donnée dans les journaux (WP09)

### WP10 — Back-office : mon profil, fiche du support, statistiques (Priorité : P3)

**Prompt** : `tasks/WP10-back-office.md` · **Dépend de** : WP04, WP08
**Objectif** : FR-004, FR-015, NFR-006.

T044 Relais (WP10)
T045 Mon profil (WP10)
T046 Invitation (WP10)
T047 Fiche du support (WP10)
T048 Statistiques (WP10)
T049 Langues et tests (WP10)

## Dependencies & Execution Order

- WP01, WP02, WP04, WP05 démarrent ensemble.
- WP03 après WP02. WP06 après WP03, WP04, WP05 ; WP07 après WP03, WP04 ; WP08 après WP06 (fixtures).
- WP09 après WP06, WP07, WP08. WP10 après WP04 et WP08 (codes d'audit régénérés).
- MVP : WP02 → WP03 → WP04 → WP05 → WP06 (récits 1 et 2).
