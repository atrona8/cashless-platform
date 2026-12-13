# Implementation Plan: Profil de l'utilisateur (festivaliers et personnel, mission K)

**Branch**: `feat/profil-utilisateur` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)
**Input**: Mission specification from `kitty-specs/profil-utilisateur-01M9MNK0/spec.md`

**Contrat de branche** : départ `feat/profil-utilisateur`, base de planification `feat/profil-utilisateur`, cible de
fusion `feat/profil-utilisateur` (`branch_matches_target` vrai) ; PR ensuite vers `main` sur accord du porteur. La
branche part de `b05003608` (fusion de `feat/guichet-deux-detenteurs`, mission C en cours d'implémentation).

**Décisions du plan (porteur, 12/12/2026)** :
- `DM-01M9MPZJM0RFW5HTE0KDBZK0SD` : photo **chiffrée en base** par l'API (AES-256-GCM, anneau `PROFILE_KEYRING`,
  modèle ADR-352 et `apps/api/src/common/iban-vault.ts`), 2 Mio, JPEG ou PNG. **Écart de sécurité accepté** (clé dans
  la configuration du processus public) : OP-N326, ADR-354, levée par le KMS à la mission d'hébergement.
- `DM-01M9MPZT07QR9XWVFEMEX54T5V` : `PLATFORM_ADMIN` lit par des routes sous `/operators/{operator_id}` (modèle
  ADR-350) ; seuls des identifiants opaques (UUID) dans l'URL, jamais une donnée personnelle (test) ; aucune dépendance
  à la mission P.
- `DM-01M9MQ01C2AS41P6YB0189THWA` : anonymisation à l'échéance **construite dans K** (fonction de maintenance).
- `DM-01M9MQ08S21VQCBJQ9D0NP6RSR` : opérations ajoutées au contrat validées ([contracts/contract-delta.md](contracts/contract-delta.md)).

**Renforcements constatés au plan (sans question, règle 1)** :
- Le profil d'une personne de la **plateforme** (`app_user.operator_id` NULL) n'est lu que par elle-même (aucun
  prestataire à désigner) ; l'accès passe par des fonctions `SECURITY DEFINER` liées à l'identifiant authentifié,
  comme `identify_person`.
- Les **statistiques** ne publient que la grille tranche d'âge × sexe, **sans total ni marge** : aucune case masquée ne
  se déduit par différence (spec, cas limites).
- Le **journal** d'une lecture nominative (`audit_log`) ne contient que des identifiants (lecteur, profil,
  prestataire), jamais de valeur du profil (`before`/`after` NULL).
- La purge du profil efface aussi les **demandes de code** du numéro concerné.

**Écart à la spec, signalé** : la spec range le téléphone dans le profil (FR-013 : « profil anonymisé »). Le numéro
est aussi l'identité du compte festivalier (`customer_identity`, mission 10a) : l'effacer à l'échéance ferme le compte.
K anonymise les champs du profil (date de naissance, sexe, ville, quartier, photo) ; l'anonymisation du **compte**
(numéro, historique nominatif) est une lacune **antérieure** à K, non créée par elle : consignée OP-N328 sans
affaiblir l'existant. À soumettre au porteur à la revue du plan si ce partage ne lui convient pas.

## Summary

Un profil (date de naissance, sexe, ville, quartier, photo chiffrée) s'ajoute au compte festivalier et à la personne
du personnel, dans deux tables cloisonnées par prestataire. Le festivalier le lit et le modifie sous `/me/profile`, le
personnel sous `/staff/me/profile` ; un code à usage unique (chaîne `OtpProvider` existante) vérifie le numéro du
personnel et change celui du festivalier. `OPERATOR_ADMIN` lit les profils de son prestataire, `PLATFORM_ADMIN` sous
`/operators/{operator_id}/…` ; chaque lecture par un tiers ajoute une ligne à `audit_log`. L'organisateur lit une
grille d'âge × sexe par événement, cases de moins de 5 masquées. Le processus de maintenance efface les profils échus
selon `rules.retention_days` du profil de législation. Le back-office gagne « Mon profil » et la fiche lue par le
support, en cinq langues.

```mermaid
flowchart LR
  subgraph API publique
    ME["/me/profile, /me/phone-change"]
    SM["/staff/me/profile, /staff/me/phone-verification"]
    OA["/customers/{id}/profile, /users/{id}/profile<br/>(OPERATOR_ADMIN)"]
    PA["/operators/{op}/customers|users/{id}/profile<br/>(PLATFORM_ADMIN)"]
    ST["/events/{id}/audience-stats"]
  end
  V[(Coffre photo<br/>PROFILE_KEYRING)]
  DB[(customer_profile<br/>staff_profile<br/>profile_photo<br/>staff_phone_challenge)]
  AL[(audit_log)]
  MT[Processus maintenance<br/>purge_expired_profiles]
  ME & SM --> DB
  ME & SM --> V
  OA & PA --> DB
  OA & PA --> AL
  ST --> DB
  MT --> DB
```

## Technical Context

**Language/Version**: TypeScript 5 sur Node.js 22 (API NestJS, back-office Next.js) ; SQL PostgreSQL 17 (migrations
`packages/ledger-sql/migrations`), selon `docs/08-pile-logicielle.md` (ADR-78)
**Primary Dependencies**: existantes seulement : NestJS, `pg`, `node:crypto` (AES-256-GCM), Next.js, openapi-typescript,
chaîne `OtpProvider` (`apps/api/src/customer-auth/otp-chain.ts`) ; **aucune dépendance ajoutée** (contrôles de chaîne
d'approvisionnement, DIRECTIVE_051 : sans objet ; aucune passe adverse de dépendance requise)
**Storage**: PostgreSQL 17 : migrations `0126_user_profile.sql` et `0127_user_profile_functions.sql` (la mission C prend `0123` à
`0125` ; `interfaces.md` E1) ; photo chiffrée en `bytea`
**Testing**: pgTAP (RLS, gardes, purge), Jest d'intégration de l'API sur base recréée (`apps/api/test/support/db.ts`),
balayage de cloisonnement et matrice `x-roles`, Jest du back-office (5 langues, `i18n-translations.test.ts`),
contrôle de stabilité du contrat (`tools/contract-stability/contract-baseline.json`)
**Target Platform**: serveur Linux (API, processus `maintenance`), navigateurs du back-office ; l'app festivalier est
hors dépôt (elle consomme le contrat)
**Project Type**: web (monorepo : `apps/api`, `apps/back-office`, `packages/*`)
**Performance Goals**: lecture et écriture du profil < 1 s au 95e centile (NFR-005) ; statistiques d'un événement de
50 000 utilisateurs < 3 s (index sur les rattachements, agrégat SQL unique)
**Constraints**: photo ≤ 2 Mio décodée, JPEG ou PNG vérifiés par signature d'octets, corps de la route ≤ 3 Mio ; aucune
donnée du profil dans les journaux ni dans l'URL ; code ≤ 10 min, 5 essais, 5 demandes par heure et par compte ;
`.sql` générés intouchés ; aucun faux en production
**Scale/Scope**: 15 FR, 2 migrations, 23 opérations nouvelles, 0 opération existante modifiée, 3 écrans du
back-office, 1 travail de maintenance

## Charter Check

Sauté : aucune charte (`.kittify/charter/charter.yaml` absent). Les règles du projet tiennent lieu de charte :
`CLAUDE.md` (écarts de sécurité du 13/10/2026, priorité des sources §0.3, `.sql` générés), contrat partagé stable
(ajouts soumis avant : faits par `DM-01M9MQ08S21VQCBJQ9D0NP6RSR`).

| Règle | État |
|---|---|
| Écart de sécurité soumis avant le code | Fait : clé de la photo (DM photo) ; droit nouveau de lecture nominative (DM du specify `DM-01M9MPRBKQES2GSCRQF989SAHF`) |
| Aucun faux en production | Aucun faux nouveau ; `PROFILE_KEYRING` obligatoire en production (démarrage refusé), test ; envoi du code par les fournisseurs existants (gardes existantes) |
| Dette nommée | OP-N326 (clé photo), OP-N327 (avis du juriste, mineurs, bloquant la production), OP-N328 (anonymisation du compte, antérieure) ; ADR-353 (amende §13.5), ADR-354 (photo), ADR-355 (lecture nominative) ; report dans PROMPTS et PRD (hébergement, KA) |
| SPEC 2.0 §13.5 | Amendée par ADR-353 avant tout code (C-001) |
| Contrat | Ajouts seulement, déclarés dans `contract-baseline.json` ; aucune opération existante modifiée |

## Project Structure

### Documentation (this mission)

```
kitty-specs/profil-utilisateur-01M9MNK0/
├── spec.md
├── plan.md               # ce fichier
├── research.md           # décisions et alternatives
├── data-model.md         # tables, gardes, purge, statistiques
├── quickstart.md         # essai de bout en bout
├── contracts/
│   └── contract-delta.md # 23 opérations ajoutées
├── decisions/            # 13 décisions (specify et plan)
└── tasks/                # /spec-kitty.tasks
```

### Source Code (repository root)

```
packages/ledger-sql/
├── migrations/0126_user_profile.sql        # tables, RLS, gardes
├── migrations/0127_user_profile_functions.sql # fonctions DEFINER, purge, statistiques
├── post-roles.sql                          # droits au plus juste (section K)
└── tests/                                  # pgTAP : RLS, purge, masquage
packages/contracts/openapi.yaml             # 23 opérations, schémas UserProfile, AudienceStats
apps/api/src/
├── profile/                                # nouveau module : contrôleurs /me, /staff/me, lecture support, statistiques
│   ├── profile-photo-vault.ts              # modèle iban-vault.ts, AAD CASHLESS/PROFILE-PHOTO/v1|<op>|<owner>
│   ├── staff-phone-verification.service.ts # réutilise OtpProvider
│   └── profile-purge.worker.ts             # processus maintenance
├── config/config.ts                        # PROFILE_KEYRING, PROFILE_ACTIVE_KID
├── audit/audit.service.ts                  # actions PROFILE_READ, PROFILE_PHOTO_READ
└── http/language.ts                        # messages fr/en des codes nouveaux
apps/api/test/integration/profile/          # suites
apps/back-office/
├── src/app/[locale]/account/profile/       # « Mon profil » du personnel
├── src/app/[locale]/…/people/[id]/profile/ # fiche lue par le support
├── src/app/[locale]/events/[id]/audience/  # statistiques
└── messages/{fr,en,es,it,pt}.json
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Deux tables de profil (festivalier, personnel) | Deux identités distinctes (`customer_identity`, `app_user`), cloisonnements différents (personne de la plateforme sans prestataire) | Une table polymorphe exigerait une clé étrangère conditionnelle et une RLS à deux régimes |
| Fonctions `SECURITY DEFINER` pour la personne de la plateforme | Elle est invisible sous RLS (0003) | Élargir la politique RLS aux lignes `operator_id IS NULL` ouvrirait ces lignes à tout le rôle applicatif |

## Implementation Concern Map

### IC-01 — Base : tables du profil, RLS, gardes

- **Purpose**: stocker le profil, la photo chiffrée et les demandes de code du personnel, cloisonnés par prestataire.
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-006, FR-014, NFR-003, C-007
- **Affected surfaces**: `0126_user_profile.sql` et `0127_user_profile_functions.sql` (`customer_profile`, `staff_profile`, `profile_photo`,
  `staff_phone_challenge`, `app_user.phone_verified_at`, fonctions DEFINER de la plateforme), `post-roles.sql`,
  pgTAP, `sqlstate-map.ts` (CL083 à CL085)
- **Sequencing/depends-on**: none
- **Risks**: droits de la base : fichier à faire relire par une personne ; aucun lien entre profil et bracelet anonyme
  (FR-014 : la table n'a pas de colonne de média).

### IC-02 — Coffre de la photo

- **Purpose**: chiffrer, limiter, vérifier le format et effacer la photo.
- **Relevant requirements**: FR-006, NFR-002, NFR-001, C-005
- **Affected surfaces**: `apps/api/src/profile/profile-photo-vault.ts`, `config.ts` (refus de démarrage en production
  sans anneau), limite de corps propre à la route
- **Sequencing/depends-on**: IC-01
- **Risks**: écart OP-N326 ; cryptographie : fichier à faire relire par une personne ; ne pas factoriser avec le coffre
  du reçu de la mission C pendant que C est ouverte (rapprochement après les deux fusions, noté OP).

### IC-03 — Profil par soi-même : festivalier et personnel

- **Purpose**: lire et modifier son profil, déposer, lire et supprimer sa photo, indication `complete`.
- **Relevant requirements**: FR-001, FR-002, FR-003, FR-004, FR-006, NFR-005, NFR-006
- **Affected surfaces**: `apps/api/src/profile/*` (`/me/profile`, `/staff/me/profile`), `openapi.yaml`, code généré,
  matrice `x-roles`, `contract-baseline.json`
- **Sequencing/depends-on**: IC-01, IC-02
- **Risks**: jeton festivalier refusé sur `/staff/me/*` et inversement ; idempotence des PUT.

### IC-04 — Téléphone vérifié par code

- **Purpose**: vérifier le numéro du personnel et changer celui du festivalier par un code à usage unique.
- **Relevant requirements**: FR-005, NFR-004
- **Affected surfaces**: `staff-phone-verification.service.ts`, `customer-auth` (changement de numéro du festivalier
  sur `otp_challenge` existant), `OtpProvider`
- **Sequencing/depends-on**: IC-01
- **Risks**: numéro déjà pris : refus sans révéler le titulaire ; personne de la plateforme sans prestataire (défi par
  DEFINER) ; limite par compte en plus de la limite par adresse existante.

### IC-05 — Lecture nominative par le support, journal

- **Purpose**: `OPERATOR_ADMIN` et `PLATFORM_ADMIN` lisent un profil et sa photo ; chaque lecture est journalisée.
- **Relevant requirements**: FR-007, FR-008, FR-009, FR-010, NFR-001, NFR-003, C-004
- **Affected surfaces**: contrôleurs de lecture, `audit.service.ts` (`PROFILE_READ`, `PROFILE_PHOTO_READ`), balayage
  de cloisonnement, tests de borne (rôles exclus, autre prestataire : 404, aucune donnée dans l'URL)
- **Sequencing/depends-on**: IC-03
- **Risks**: droit nouveau sur données sensibles : ADR-355, test qui échoue si la liste des rôles s'élargit.

### IC-06 — Statistiques anonymisées par événement

- **Purpose**: grille tranche d'âge × sexe pour un événement, cases de moins de 5 masquées, sans total.
- **Relevant requirements**: FR-011, FR-012, NFR-005
- **Affected surfaces**: fonction SQL `event_audience_stats`, `GET /events/{event_id}/audience-stats`, écran du
  back-office
- **Sequencing/depends-on**: IC-01
- **Risks**: déduction par différence (aucun total) ; âge calculé à la date de début de l'événement.

### IC-07 — Anonymisation à l'échéance

- **Purpose**: effacer les profils échus selon `rules.retention_days`.
- **Relevant requirements**: FR-013
- **Affected surfaces**: `purge_expired_profiles()` (rôle de maintenance), `profile-purge.worker.ts`,
  `maintenance.module.ts`
- **Sequencing/depends-on**: IC-01
- **Risks**: dernière activité mal définie (voir data-model) ; valeur par défaut 395 jours (OP-N12) en l'absence de la
  clé dans `rules`.

### IC-08 — Back-office

- **Purpose**: « Mon profil » du personnel (avec vérification du numéro), fiche du support, statistiques, invitation
  non bloquante.
- **Relevant requirements**: FR-004, FR-015, NFR-006
- **Affected surfaces**: `apps/back-office` (écrans, relais, `src/lib/api/types.ts`, messages en cinq langues)
- **Sequencing/depends-on**: IC-03, IC-05, IC-06
- **Risks**: les opérations nouvelles s'ajoutent à `types.ts` par le lot du contrat (leçon de la 14h).

### IC-09 — Documents, ADR et dettes

- **Purpose**: amender §13.5 et consigner les écarts avant le code.
- **Relevant requirements**: C-001, C-002, C-004, C-006
- **Affected surfaces**: `docs/DECISIONS_ADR.md` (ADR-353 à 355), `docs/POINTS_OUVERTS.md` (OP-N326 à 328),
  `docs/SPECIFICATION.md` §13.5 (renvoi à ADR-353), `PRD.md`, `PROMPTS-A-ENVOYER.md`
- **Sequencing/depends-on**: none (en premier)
- **Risks**: numéros d'ADR et d'OP à vérifier à la consolidation (mission C ouverte en parallèle).
