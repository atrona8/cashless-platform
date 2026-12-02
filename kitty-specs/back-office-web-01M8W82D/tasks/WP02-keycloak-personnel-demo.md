---
work_package_id: WP02
title: Keycloak et personnel de démonstration
dependencies: []
requirement_refs:
- FR-001
- NFR-005
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: cb77432bd1c2da27713754bc7a82a6f68d22a0ff
created_at: '2026-12-02T22:21:01.933878+00:00'
subtasks: [T007, T008, T009, T010]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: tools/keycloak/
create_intent:
- tools/keycloak/docker-compose.yml
- tools/keycloak/realm-cashless.json
- tools/keycloak/README.md
- tools/keycloak/.env.example
- tools/keycloak/verifier-jeton.sh
- tools/demo-data/seed-staff.ts
execution_mode: code_change
model: sonnet
owned_files:
- tools/keycloak/**
- tools/demo-data/seed-staff.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Keycloak et personnel de démonstration

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §6 (fait foi : identifiants, `sub`, rôles, chemins) ;
- `<M>/research.md` R-02, R-03 ; `<M>/quickstart.md` §1 et §2 ;
- `apps/api/src/config/config.ts` l. 224-270 (`OidcConfig`, `loadOidc`) et `apps/api/src/identity/oidc-verifier.ts`
  (vérification : `iss`, `aud`, algorithmes `RS256`/`ES256`, claims exigés) ;
- `apps/api/src/identity/authentication.guard.ts` (recherche de la personne par `issuer`, `subject`) ;
- `apps/api/test/support/fake-idp.ts` l. 140-170 (`createPerson` : tables `app_user`, `role_assignment`) ;
- `tools/demo-data/seed-demo.ts` l. 1-60 (`demoId`, imports, garde `require.main`) et l. 300-330 ;
- `exports/cashless-api/demarrer-local.sh` l. 60-120 (démarrage de l'API, pour la vérification seulement).

## Objective

Un Keycloak 26 auto-hébergé, lancé en une commande, émet pour quatre personnes de démonstration des jetons que l'API
accepte, et ces personnes existent dans la base de l'API avec les rôles d'interfaces §6. C'est ce qui rend la
démonstration du 04/12/2026 réelle (C-003 : aucun faux d'identité).

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **Aucune modification de l'API** (`apps/api`), du contrat, ni de `seed-demo.ts` (import seulement).
- **N'arrête et ne redémarre jamais l'API partagée** (`exports/cashless-api`, ngrok, `cashless-api-db-1`). La
  vérification se fait avec une API lancée depuis ta lane, sur un autre port, contre ta propre base `cashless_wp02`
  du serveur Docker `127.0.0.1:5433` ; arrêt par PID à la fin.
- Les secrets et mots de passe de démo sont des valeurs **de démonstration publiques** : `.env.example` et README les
  marquent comme tels ; le README dit qu'ils sont refusés en production (l'API refuse une JWKS `http` en production,
  et le back-office un émetteur `localhost`, WP03). Aucun autre secret ne s'écrit dans le dépôt.
- Keycloak en **mode développement** (`start-dev`, base H2 interne) : limite d'exploitation consignée par WP09, pas un
  écart de sécurité de l'API. Ne présente pas ce montage comme prêt pour la production.

## Subtask T007 — Keycloak en Docker

- `tools/keycloak/docker-compose.yml` : service `keycloak`, image `quay.io/keycloak/keycloak:<26.x exact>` (dernière
  26.x, tag exact, pas `latest` ; note le digest `sha256` dans le README), commande
  `start-dev --import-realm --http-port=8180`, ports `127.0.0.1:8180:8180` (écoute locale seulement), volume
  `./realm-cashless.json:/opt/keycloak/data/import/realm-cashless.json:ro`, variables
  `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD` lues d'un `.env` (exemple dans `.env.example`),
  `KC_HOSTNAME=http://localhost:8180` (émetteur identique pour le navigateur, le back-office et l'API, R-03),
  `KC_HEALTH_ENABLED=true`. Nom de projet compose `cashless-keycloak` (n'entre pas en collision avec les conteneurs
  existants).
- Contrôle : `docker compose -f tools/keycloak/docker-compose.yml up -d`, puis
  `curl -s http://localhost:8180/realms/cashless/.well-known/openid-configuration | jq .issuer` rend
  `http://localhost:8180/realms/cashless`.

## Subtask T008 — Royaume `cashless`

`tools/keycloak/realm-cashless.json` (import au démarrage) :
- royaume `cashless`, `enabled`, `sslRequired: "external"`, `accessTokenLifespan: 300`,
  `ssoSessionIdleTimeout: 1800`, `ssoSessionMaxLifespan: 28800`, `bruteForceProtected: true`, inscription fermée,
  thème par défaut, `defaultSignatureAlgorithm: "RS256"`, langues `fr` et `en` (`internationalizationEnabled`).
- client `cashless-back-office` : `publicClient: false`, `clientAuthenticatorType: client-secret`, secret de démo
  (le même que `.env.example`), `standardFlowEnabled: true`, `implicitFlowEnabled: false`,
  `directAccessGrantsEnabled: false`, `serviceAccountsEnabled: false`, attribut `pkce.code.challenge.method: S256`,
  `redirectUris: ["http://localhost:3100/auth/callback"]`, `webOrigins: []`,
  `attributes.post.logout.redirect.uris: "http://localhost:3100/*"`, `frontchannelLogout: false`.
- mappeur d'audience sur ce client : `oidc-audience-mapper`, `included.custom.audience: "cashless-api"`,
  `access.token.claim: true` (l'API exige `aud = cashless-api`, `OIDC_AUDIENCE`).
- **Pas** de mappeur de rôles ni de groupes : l'API ignore les rôles du jeton (R-02). Pas de claim `operator_id`
  (facultatif côté API ; s'il était présent et faux, la personne serait refusée).
- quatre utilisateurs d'interfaces §6, avec leur `id` **fixe** (c'est le `sub`), `username`, `email` en `@demo.local`,
  `emailVerified: true`, `firstName`/`lastName` lisibles, mot de passe de démo (`credentials`, `temporary: false`).
- Contrôle : se connecter une fois dans un navigateur sur la console de compte
  (`http://localhost:8180/realms/cashless/account`) avec `orga.demo` (ou par le flux de T010) ; le `sub` du jeton est
  bien l'`id` fixé.

## Subtask T009 — `tools/demo-data/seed-staff.ts`

- Interfaces §6. Script `tsx`, même style que `seed-demo.ts` (connexion propriétaire par `withOwner` de
  `apps/api/test/support/db`, ou par `DATABASE_URL_OWNER` comme `seed-demo.ts` : reprends exactement son mécanisme).
- `OIDC_ISSUER` obligatoire (sinon erreur claire). Pour chaque personne : `INSERT … ON CONFLICT (issuer, subject)
  DO UPDATE SET display_name, email` dans `app_user` (vérifie la contrainte unique réelle dans les migrations
  `0003`-`0006` avant d'écrire la clause ; `grep -n "app_user" packages/ledger-sql/migrations/0003*`), avec
  `operator_id = demoId('operator:A')` ; puis rôles : supprime les `role_assignment` actifs de la personne qui ne sont
  pas dans la liste attendue (révocation selon le mécanisme existant : colonne `revoked_at` ou équivalent, à vérifier ;
  jamais de `DELETE` si le schéma prévoit une révocation), ajoute ceux qui manquent. Portées : `ORGANIZER_ADMIN` →
  `scope_type 'ORGANIZER'`, `scope_id = demoId('organizer:A')` ; `OPERATOR_ADMIN` → `'OPERATOR'`, `demoId('operator:A')`
  ; `SUPERVISOR` → `'EVENT'`, `demoId('event:A')`. Vérifie les valeurs admises de `scope_type` dans le schéma.
- `set_config('app.operator_id', …)` si les politiques RLS l'exigent pour ces tables (comme `seed-demo.ts`).
- Idempotent : deux lancements de suite → même état, message « rien à changer » au second.
- Journal : identifiant de démo et rôles, jamais de mot de passe.

## Subtask T010 — Mode d'emploi et vérification de bout en bout

- `tools/keycloak/README.md` (français, court) : démarrer, arrêter, identifiants de démo (tableau : identifiant, mot de
  passe, rôle, profil montré), variables à poser sur l'API (`OIDC_ISSUER`, `OIDC_AUDIENCE=cashless-api`,
  `OIDC_JWKS_URI=…/protocol/openid-connect/certs`), lancement de `seed-staff.ts`, avertissement « démonstration
  seulement : mode développement, HTTP local, secrets publics ; refusé en production ».
- `tools/keycloak/verifier-jeton.sh` : pour vérifier sans navigateur, le flux standard n'étant pas scriptable
  simplement, le script : (1) active **temporairement** un client `cashless-verif` à mot de passe (flux direct) par
  l'API d'administration de Keycloak (`kcadm.sh` dans le conteneur), (2) obtient un jeton pour la personne passée en
  argument, (3) appelle `GET $API/v1/staff/me` et affiche `display_name` et les rôles, (4) **supprime** le client
  `cashless-verif` (même en cas d'échec, `trap`). Le royaume importé ne contient jamais ce client (pas de flux direct
  permanent). Ajoute ce client au mappeur d'audience pendant sa vie (sinon `aud` manque).
- Vérification à faire dans le lot (preuve dans la note) : base `cashless_wp02` (`reset-db.sh`, migrations,
  `seed-demo.ts`, puis `seed-staff.ts`), API de la lane lancée sur le port 3999 avec `OIDC_*` vers Keycloak et
  `DATABASE_URL_*` vers `cashless_wp02` (`source tools/dev-db/env.sh` puis surcharge ; contrôle `env | grep
  DATABASE_URL`), puis `verifier-jeton.sh orga.demo` → `ORGANIZER_ADMIN` ; `sansrole.demo` → `200` avec
  `assignments` vide ; un jeton altéré → `401`.
- **Constat des données de démo** (analyse C1), sur la même base après `seed-demo.ts`, pour l'événement A, par SQL
  en lecture : nombre de ventes, d'anomalies classables ouvertes (`anomaly_classifiable`), de sessions de caisse
  (ouvertes, closes), de droits à versement et de versements, de terminaux et de demandes `PENDING`. Écris le tableau
  dans la note du lot et `tools/keycloak/README.md` (section « Ce que montrent les données de démo »). Ne complète
  pas les données : l'orchestrateur décide avec le porteur ce qui manque pour le parcours. Arrête l'API par son PID ; laisse Keycloak tourner ou arrête-le
  (`docker compose … down`), dis lequel.

## Definition of Done

- Keycloak démarre en une commande ; `.well-known` rend l'émetteur attendu ; les quatre personnes se connectent.
- `seed-staff.ts` idempotent ; l'API locale reconnaît `orga.demo`, `presta.demo`, `superviseur.demo` avec leurs rôles,
  et `sansrole.demo` sans rôle.
- README à jour ; aucun secret autre que les valeurs de démonstration ; API partagée non touchée.

## Risks

- `iss` : le jeton porte l'émetteur vu par Keycloak (`KC_HOSTNAME`). Toute différence avec `OIDC_ISSUER` de l'API ou
  `BO_OIDC_ISSUER` du back-office fait refuser le jeton. Le README le dit en une phrase.
- La démonstration depuis un autre poste exigerait un émetteur public (tunnel) : hors lot, à signaler seulement.

## Reviewer guidance

- Tente : un flux implicite ou direct accepté par le client `cashless-back-office` ; une redirection hors
  `localhost:3100` acceptée ; un client `cashless-verif` resté dans le royaume après le script ; un jeton sans
  `aud = cashless-api` accepté par l'API ; un mot de passe de démo écrit ailleurs que dans le README et
  `.env.example` ; `seed-staff.ts` qui écrase des rôles d'autres personnes ; un port Keycloak ouvert hors
  `127.0.0.1`.
