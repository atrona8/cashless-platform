---
work_package_id: WP01
title: Sessions en base PostgreSQL, chiffrées, à durée absolue de 12 h
dependencies: []
requirement_refs:
- FR-012
- FR-014
- NFR-001
- NFR-006
- C-002
- C-003
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: 646721c77808fbc692481c572a5bf4aabc3bdb41
created_at: '2026-12-04T15:06:08.621735+00:00'
subtasks: [T001, T002, T003, T004, T005, T006, T007]
phase: Phase 1 - Socle de sécurité
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/session/
create_intent:
- apps/back-office/test/setup-env.cjs
- apps/back-office/src/server/session/memory-store.ts
- apps/back-office/src/server/session/pg-store.ts
- apps/back-office/src/server/session/crypto.ts
- apps/back-office/src/server/session/pool.ts
- apps/back-office/db/migrations/001_sessions.sql
- apps/back-office/db/grants.sql
- apps/back-office/scripts/db-create.mjs
- apps/back-office/scripts/db-migrate.mjs
- apps/back-office/test/server/session/crypto.test.ts
- apps/back-office/test/server/session/memory-store.test.ts
- apps/back-office/test/server/session/pg-store.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/jest.config.cjs
- apps/back-office/test/setup-env.cjs
- apps/back-office/src/server/session/**
- apps/back-office/db/**
- apps/back-office/scripts/db-*.mjs
- apps/back-office/src/server/config.ts
- apps/back-office/src/server/auth/access-token.ts
- apps/back-office/src/server/auth/require-session.ts
- apps/back-office/src/app/auth/logout/**
- apps/back-office/package.json
- package-lock.json
- apps/back-office/test/server/session/**
- apps/back-office/test/server/config/**
- .github/workflows/ledger-tests.yml
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Sessions en base PostgreSQL

`<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-ecritures-01M90MS5`, `<R>` = racine du dépôt.

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1 (fait foi : variables, interface `SessionStore`, fichiers, appelants) et §6 (ligne WP01) ;
- `<M>/data-model.md` en entier (tables, index, droits) ; `<M>/research.md` R-01, R-02, R-03, R-09 ;
- `<M>/contracts/session.md` (§ Session) ; `<M>/spec.md` : FR-012, FR-014, NFR-006, C-003 ;
- le code à étendre : `<A>/src/server/session/store.ts`, `<A>/src/server/config.ts`, `<A>/src/server/auth/access-token.ts`,
  `<A>/src/server/auth/require-session.ts`, `<A>/src/app/auth/logout/route.ts`, `<A>/test/server/session/store.test.ts`.

## Objective

Les sessions du personnel vivent dans la base `cashless_bo` (partagées entre instances, durables au redémarrage),
leurs jetons sont chiffrés au repos (AES-256-GCM, identifiant de session en données associées), l'identifiant du
cookie n'est jamais stocké (SHA-256), la durée absolue est de 12 h. La production refuse de démarrer sans base ni clé
valides et refuse le magasin en mémoire. Lot de sécurité : chaque contrôle a son test et sa mutation. Lève ADR-310 et
ADR-312 point 1 (consignés par WP13, pas ici).

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Aucune dépendance :
  WP01 s'exécute en parallèle de WP03.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-ecritures-01M90MS5`.
- Dans la lane : `npm ci --prefer-offline`.

## Subtask T001 — Configuration : variables de sessions, clés, refus en production

- **But** : étendre `BoConfig` selon `interfaces.md` §1 (tableau de configuration, y compris `trustedProxyHops` que WP02
  lira, `SESSION_ABSOLUTE_HOURS = 12` exporté, type `SessionKey`).
- **Fichier** : `<A>/src/server/config.ts`.
- **Points précis** :
  - `BO_SESSION_KEYS` : `k1:<base64>[,k2:…]` ; chaque clé doit décoder en exactement 32 octets ; identifiants uniques et
    non vides ; format invalide ou clé de longueur fausse → `ConfigError` sans afficher la valeur de la clé.
  - En production : `BO_SESSION_STORE=memory` refusé ; `BO_SESSION_DATABASE_URL` absente ou non `postgres://` refusée ;
    `BO_SESSION_KEYS` absente refusée ; clé d'identifiant `k0` (démo) refusée. Hors production, `k0` est admise.
  - `BO_TRUSTED_PROXY_HOPS` : entier 0 à 5, défaut 0 ; autre valeur → `ConfigError`.
  - Les messages d'erreur ne contiennent jamais d'URL avec mot de passe ni de clé.
- **Validation** : `test/server/config/config.test.ts` étendu (T007).

## Subtask T002 — Migrations `db/` et scripts `db:create`, `db:migrate` [P]

- **But** : créer le schéma de `<M>/data-model.md` et les scripts d'exploitation locale.
- **Fichiers** : `<A>/db/migrations/001_sessions.sql`, `<A>/db/grants.sql`, `<A>/scripts/db-create.mjs`,
  `<A>/scripts/db-migrate.mjs` ; scripts `db:create` et `db:migrate` dans `<A>/package.json`.
- **Points précis** :
  - **Aucune migration ne nomme de rôle** : les droits sont dans `grants.sql`, rejoué après les migrations
    (`GRANT CONNECT … TO cashless_bo_app`, `GRANT SELECT, INSERT, UPDATE, DELETE` sur les deux tables seulement,
    `REVOKE ALL … FROM PUBLIC`). Le rôle n'a ni `CREATE` ni droit sur une autre base.
  - `db-migrate.mjs` : URL `BO_SESSION_DATABASE_OWNER_URL` (jamais celle de l'application), table de suivi
    `bo_schema_migrations`, chaque migration dans une transaction, rejouable sans erreur.
  - `db-create.mjs` : crée `cashless_bo` et `cashless_bo_app` (mot de passe `BO_SESSION_DB_PASSWORD`, défaut local
    `cashless_bo_app_local`) ; **refuse si `BO_ENV=production`** ; idempotent.
- **Validation** : exécution locale deux fois de suite sans erreur ; `\dp` montre les droits attendus (voir « Tests »).

## Subtask T003 — Chiffrement des jetons et hachage des identifiants [P]

- **But** : `crypto.ts` selon `interfaces.md` §1 : `sealTokens`, `openTokens`, `hashId` (format `iv | tag | chiffré`,
  IV de 12 octets aléatoire **par écriture**, `node:crypto` seulement, sans dépendance).
- **Fichier** : `<A>/src/server/session/crypto.ts`.
- **Points précis** : l'AAD est l'identifiant de session haché (R-02) : un blob recollé sur une autre session échoue ;
  `openTokens` choisit la clé par `keyId` (rotation : la première chiffre, toutes déchiffrent) ; clé inconnue, blob
  tronqué, tag altéré → exception interne rattrapée par le magasin (session supprimée, jamais d'exception vers
  l'appelant, jamais de jeton ni de clé dans un message).
- **Validation** : `test/server/session/crypto.test.ts` (T007).

## Subtask T004 — Magasin en mémoire (12 h) et magasin PostgreSQL

- **But** : `memory-store.ts` (`createMemorySessionStore`, ex-`createSessionStore`, mêmes règles + 12 h), `pg-store.ts`
  (`createPgSessionStore({ pool, keys, idleMinutes, now? })`), `pool.ts`, `store.ts` (interface asynchrone,
  `getSessionStore()`, `isSessionAlive`) — tout selon `interfaces.md` §1.
- **Fichiers** : `<A>/src/server/session/{store,memory-store,pg-store,pool}.ts`.
- **Points précis** :
  - `isSessionAlive` : morte si `now − createdAt ≥ 12 h` **ou** `now − lastSeenAt ≥ idle` ; la réauthentification ne
    change jamais `createdAt` (`update` n'accepte pas `createdAt` ni `subject`).
  - `get` PostgreSQL : un seul `UPDATE … SET last_seen_at = now() WHERE id_hash = $1 RETURNING …`, puis contrôle de
    vie ; une session morte est supprimée **dans le même appel**. Mettre la contrainte de 12 h dans la requête ou la
    revérifier en code, mais la tester sur une horloge injectée (`now`).
  - `create` : id de 32 octets aléatoires (`randomBytes`), stocke `hashId(id)`, purge bornée à 500 lignes mortes.
  - Requêtes **toutes paramétrées** ; aucun SQL construit par concaténation.
  - `getSessionStore()` : singleton par processus selon `sessionStore` ; `pool` créé paresseusement.
  - Aucun journal ne contient identifiant de session, jeton ni clé.
- **Validation** : `memory-store.test.ts` et `pg-store.test.ts` (T007).

## Subtask T005 — Appelants rendus asynchrones

- **But** : ajouter `await` (et `async` là où il manque) aux appelants listés en `interfaces.md` §1 : `access-token.ts`,
  `require-session.ts`, `app/auth/logout/route.ts`, et — **permis par §1, modifications minimales, à consigner dans
  la note du lot** — `app/auth/callback/route.ts` (WP02 en possède le reste) et `app/api/bff/[operation]/route.ts`
  (WP04 en possède le reste).
- **Points précis** : seulement les `await` et ce qui les rend compilables. `StaffSession.authTime` devient obligatoire
  à `create` : dans `callback/route.ts`, passer provisoirement `authTime: Date.now()` (WP02 le remplace par le
  `auth_time` du jeton) ; le signaler dans la note. Les tests existants de `test/server/auth/**` et
  `test/server/bff/route.test.ts` appellent `getSessionStore()` de façon synchrone : ajouter seulement les `await` /
  `BO_SESSION_STORE=memory` nécessaires pour qu'ils restent verts, et le consigner (ces dossiers sont à WP02 et WP04).
- **Validation** : `npm run typecheck -w @cashless/back-office` propre ; suites `auth` et `bff` vertes.

## Subtask T006 — Dépendance `pg` 8.23.1 et variable de test en CI

- **But** : `npm install -w @cashless/back-office --save-exact pg@8.23.1` et `-D @types/pg@8.23.1` (versions déjà
  dans `package-lock.json` pour `apps/api` : le lockfile ne doit gagner qu'une entrée de dépendance pour le
  workspace, aucun nouveau paquet téléchargé). Vérifier `npm ci` à la fin (R-09) et lancer `npm audit` sur le
  workspace, résultat dans la note.
- **CI** : dans `.github/workflows/ledger-tests.yml`, **vérifier d'abord** comment le job lance les tests du
  back-office (étape « Tests Jest sur base recréée », `npm test` à la racine = `--workspaces`). Y ajouter
  `BO_SESSION_TEST_DATABASE_URL` (URL du rôle propriétaire du service postgres du job) et la création de la base de
  test jetable `cashless_bo_test` (et du rôle `cashless_bo_app`) avant cette étape ; modifier **uniquement** ce qui sert
  à cette variable. Ne pas toucher aux autres étapes.
- **Validation** : YAML valide (`python3 -c "import yaml,sys;yaml.safe_load(open(sys.argv[1]))" <fichier>`) ; la
  variable n'est posée que dans ce job.

## Subtask T007 — Tests du magasin, du chiffrement et de la configuration

- **Fichiers** : `test/server/session/{crypto,memory-store,pg-store}.test.ts`, `store.test.ts` adapté (async),
  `test/server/config/config.test.ts` étendu.
- **Points précis** :
  - Jest pose `BO_SESSION_STORE=memory` ; `pg-store.test.ts` est **sauté** sans `BO_SESSION_TEST_DATABASE_URL`
    (`describe.skip` conditionnel, message clair), sinon il applique `db/migrations` et `grants.sql` sur la base jetable
    et nettoie ses lignes.
  - `pg-store.test.ts` (rôle `cashless_bo_app`, pas le propriétaire) : session créée puis relue par un **second**
    magasin sur le même pool (redémarrage simulé, NFR-006) ; session de 12 h + 1 s fermée même active ; inactivité ;
    jetons absents en clair dans `tokens` (lecture brute de la colonne) ; identifiant absent en clair (lecture de
    `id_hash`) ; blob recollé sur une autre ligne → `get` rend `undefined` et supprime ; clé de rotation (`k1` chiffre,
    `k2` ajoutée en tête, ancienne session relisible) ; le rôle ne peut ni `CREATE TABLE` ni lire une autre base.
  - `config.test.ts` : chaque refus de T001 (production + mémoire, + sans URL, + sans clé, + clé `k0`, + clé de 31
    octets, + hops 6), défauts, et test que `BO_REAUTH_MAX_AGE_SECONDS` n'est pas lue.
- **Validation** : voir « Tests ciblés ».

## Points de sécurité

- **Règle 1** : tout écart au plan ou à `interfaces.md` qui affaiblit la sécurité (déchiffrement toléré sans AAD,
  clé par défaut, durée de 12 h rendue configurable, droit de rôle plus large, journal contenant un jeton) est
  soumis au porteur **avant d'être codé** (risque et options) ; arrêter ce point, continuer le reste. Un écart qui
  renforce la sécurité se fait, puis se consigne dans la note.
- **Règle 2** : la clé `k0`, le magasin `memory` et toute URL de base absente font refuser le démarrage en
  production ; `config.test.ts` le prouve (une ligne de test par refus).
- **Règle 3** : aucun écart n'est attendu ; si un écart est accepté par le porteur, il est consigné par WP13 (ADR et
  points ouverts) et épinglé par un test qui échoue si la limite s'élargit.
- **Règle 4 — à faire relire par une personne** : `src/server/session/crypto.ts`, `pg-store.ts`, `pool.ts`,
  `db/**`, `scripts/db-*.mjs`, `src/server/config.ts` (cryptographie, droits de base, secrets). L'agent qui a écrit le
  code ne vaut pas relecture indépendante : l'écrire en tête de la note.

## Tests ciblés

```
cd apps/back-office
npx jest --selectProjects server test/server/session test/server/config
npx jest --selectProjects server test/server/auth test/server/bff     # les appelants restent verts
BO_SESSION_TEST_DATABASE_URL=postgres://… npx jest --selectProjects server test/server/session/pg-store
npm run typecheck -w @cashless/back-office ; cd <R> && npm ci --prefer-offline
```

Pas de batterie complète : elle est lancée une fois avant la PR par l'orchestrateur.

## Definition of Done

- [ ] T001 à T007 faits ; `interfaces.md` §1 respecté nom pour nom (toute divergence signalée dans la note).
- [ ] Redémarrage simulé : la session reste valide ; session de 12 h fermée ; jetons et identifiant illisibles en base.
- [ ] Production refusée dans les cinq cas de T001, testés.
- [ ] `pg`/`@types/pg` 8.23.1 exacts, `npm ci` et `npm audit` consignés ; CI : variable de test ajoutée à ce seul job.
- [ ] Note du lot : modifications de `callback/route.ts`, `api/bff/[operation]/route.ts` et des tests `auth`/`bff`
  (await seulement), fichiers à relire, aucun écart non soumis.

## Ce que le relecteur doit casser

- Rejouer un cookie après 12 h 00 s avec activité continue : la session doit être morte et supprimée.
- Recoller le `tokens` chiffré d'une ligne sur une autre ligne (autre `id_hash`) : `get` doit rendre `undefined`,
  pas des jetons.
- Démarrer avec `BO_ENV=production` et : mémoire, sans clés, clé `k0:`, clé de 16 octets, URL en `http://` : refus à
  chaque fois, sans fuite de la clé dans le message.
- Lire la base brute (`SELECT * FROM staff_session`) : ni cookie ni jeton en clair. Chercher un jeton dans les
  journaux de test.
- Se connecter avec le rôle `cashless_bo_app` et tenter `CREATE TABLE`, `SELECT` sur la base de l'API, `DROP` : refusé.
- Retirer l'AAD dans `crypto.ts` : un test doit échouer (mutation). Retirer la borne de 12 h : un test doit échouer.
- Chercher une concaténation SQL dans `pg-store.ts` ; vérifier qu'aucune migration ne contient `CREATE ROLE`/`GRANT`.
- `npm ci` sur un clone propre : le lockfile reste cohérent, rien d'autre que `pg` n'est ajouté au workspace.
