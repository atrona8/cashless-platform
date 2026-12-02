---
work_package_id: WP03
title: Connexion et session côté serveur (openid-client, cookie opaque, garde de production)
dependencies: [WP01]
requirement_refs:
- FR-001
- FR-004
- NFR-001
- C-003
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: e07b97ef6af258c720e1aa8d2f3399e3cab8434d
created_at: '2026-12-02T22:44:23.405730+00:00'
subtasks: [T011, T012, T013, T014, T015, T016]
phase: Phase 2 - Connexion, relais, coquille
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/
create_intent:
- apps/back-office/src/server/config.ts
- apps/back-office/src/instrumentation.ts
- apps/back-office/src/server/session/store.ts
- apps/back-office/src/server/session/cookie.ts
- apps/back-office/src/server/auth/oidc.ts
- apps/back-office/src/server/auth/pending-login.ts
- apps/back-office/src/server/auth/return-to.ts
- apps/back-office/src/server/auth/access-token.ts
- apps/back-office/src/server/auth/require-session.ts
- apps/back-office/src/app/[locale]/login/route.ts
- apps/back-office/src/app/auth/callback/route.ts
- apps/back-office/src/app/auth/logout/route.ts
- apps/back-office/.env.example
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/config.ts
- apps/back-office/src/instrumentation.ts
- apps/back-office/src/server/session/**
- apps/back-office/src/server/auth/**
- apps/back-office/src/app/[locale]/login/**
- apps/back-office/src/app/auth/**
- apps/back-office/.env.example
- apps/back-office/test/server/auth/**
- apps/back-office/test/server/session/**
- apps/back-office/test/server/config/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — Connexion et session côté serveur

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2 (fait foi : signatures, variables, routes) ;
- `<M>/contracts/session.md` en entier ; `<M>/research.md` R-03, R-04, R-08 ;
- `<M>/spec.md` : US1, FR-001, FR-004, NFR-001, C-003, cas limites « serveur d'identité injoignable » ;
- documentation de `openid-client` 6 dans `node_modules/openid-client/README.md` et ses types
  (`node_modules/openid-client/build/index.d.ts`) : `discovery`, `buildAuthorizationUrl`, `authorizationCodeGrant`,
  `refreshTokenGrant`, `buildEndSessionUrl`, `randomPKCECodeVerifier`, `calculatePKCECodeChallenge`, `randomState`,
  `randomNonce`, `allowInsecureRequests`.

## Objective

Le personnel se connecte par Keycloak (flux code + PKCE S256, client confidentiel), le serveur du back-office garde
les jetons, le navigateur ne reçoit qu'un cookie opaque `HttpOnly`. Déconnexion locale et Keycloak, rafraîchissement
transparent, expiration avec retour à l'écran visé. En configuration de production, une configuration de test fait
refuser le démarrage. **Lot de sécurité** : chaque contrôle a son test et sa mutation.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP01 :
  `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- Fichiers à faire relire par une personne (règle 4 de `CLAUDE.md`) : tout `src/server/auth/**` et
  `src/server/session/**`. Écris un en-tête de deux lignes dans chacun (« Sécurité : … ; à faire relire par une
  personne »).
- Aucun jeton ni secret ne quitte le serveur : ces modules commencent par `import 'server-only'` **si** le paquet est
  fourni par Next (`next/dist/...` ne le fournit pas toujours : vérifie ; sinon, n'ajoute pas de dépendance, garde-les
  hors de tout fichier `'use client'` et ajoute un test qui échoue si un fichier `'use client'` importe
  `@/server/` — `test/server/auth/no-client-import.test.ts`, parcours de `src/`).
- `allowInsecureRequests` (émetteur `http`) n'est **jamais** activé quand `env === 'production'` ; en production la
  garde de `config.ts` refuse déjà `http`. Les deux contrôles existent (défense en profondeur), chacun testé.
- Toute URL absolue construite pour OIDC (redirection, retour, fin de session) part de `publicUrl`, **jamais** de
  l'en-tête `Host` ni de `X-Forwarded-*`.
- Aucun journal ne contient de jeton, de code d'autorisation, de `state`, de `nonce` ni de vérificateur PKCE.
  Journaliser : connexion réussie (`sub`), échec (raison courte), déconnexion, rafraîchissement échoué.
- Écart de sécurité éventuel (ex. impossible de vérifier le `nonce` avec la bibliothèque) : ne le code pas, signale-le
  (règle 1).

## Subtask T011 — Configuration et garde de production

- `src/server/config.ts` exactement selon interfaces §2. `BO_ENV` absent ou hors liste → `ConfigError`.
  Toute variable obligatoire absente → `ConfigError` qui nomme la variable (jamais sa valeur).
- Règles `production` (R-08) : `publicUrl`, `apiBaseUrl`, `oidcIssuer` en `https:` ; hôte de l'émetteur et de l'API
  ni `localhost`, ni `127.0.0.1`, ni `::1`, ni terminant par `.test` ou `.local` ; aucune variable `BO_TEST_*` ;
  `oidcClientSecret` d'au moins 32 caractères et différent du secret de démo de `tools/keycloak/.env.example`
  (constante recopiée dans `config.ts` avec un commentaire qui pointe vers ce fichier).
- `src/instrumentation.ts` : `export async function register() { if (process.env.NEXT_RUNTIME === 'nodejs')
  loadBoConfig(); }` — une `ConfigError` arrête le serveur. Vérifie à la main qu'un `npm run start` avec
  `BO_ENV=production` et un émetteur `http://localhost:8180/...` **ne démarre pas** (preuve dans la note) ; arrête
  tout serveur lancé.
- `.env.example` : valeurs de démo (`BO_ENV=development`, `BO_PUBLIC_URL=http://localhost:3100`,
  `BO_API_BASE_URL=…/v1`, `BO_OIDC_ISSUER=http://localhost:8180/realms/cashless`, client et secret de démo, idle 30).
- Tests `test/server/config/config.test.ts` : un cas par règle (accepté en `development`, refusé en `production`),
  valeur absente, `BO_ENV` invalide, bornes de `BO_SESSION_IDLE_MINUTES` (4 et 241 refusés).

## Subtask T012 — Magasin de sessions et cookie

- `src/server/session/store.ts` (interfaces §2) : `Map` sur `globalThis.__boSessions` (survit au rechargement à chaud
  de Next en développement), identifiant `crypto.randomBytes(32).toString('base64url')`. `get` supprime et rend
  `undefined` une session inactive depuis plus de `sessionIdleMinutes`, et met à jour `lastSeenAt` sinon. Purge des
  sessions mortes à chaque `create` (simple parcours, la démo compte quelques sessions). Limite défensive : 10 000
  sessions ; au-delà, la plus ancienne est retirée (journal).
- `src/server/session/cookie.ts` (interfaces §2) : noms `__Host-` (exigent `Secure`, `Path=/`, pas de `Domain`).
  Remarque : Chrome et Firefox acceptent `Secure` sur `http://localhost` ; Safari non. La démonstration se fait sur
  Chrome : note-le dans `.env.example` (commentaire), ne baisse pas `Secure`.
- Tests `test/server/session/store.test.ts` : création, lecture, expiration par inactivité (horloge simulée
  `jest.useFakeTimers` ou injection d'horloge), suppression, unicité et longueur de l'identifiant ; `cookie.test.ts` :
  options exactes.

## Subtask T013 — Client OIDC et `safeReturnTo`

- `src/server/auth/oidc.ts` : `getOidcConfiguration()` mémorisé (promesse partagée, réinitialisée sur échec) via
  `discovery(new URL(oidcIssuer), clientId, clientSecret, undefined, env !== 'production' && issuer en http ?
  { execute: [allowInsecureRequests] } : undefined)`. Délai de découverte 5 s. Échec → erreur typée
  `IdpUnavailableError`.
- `src/server/auth/return-to.ts` (interfaces §2) : accepte seulement un chemin qui commence par `/` sans `//`, sans
  `/\`, sans caractère de contrôle, sans schéma ; longueur ≤ 512 ; sinon `/${locale}`. Le chemin `/auth/…` et
  `/api/…` sont refusés aussi (pas de boucle).
- `src/server/auth/pending-login.ts` : connexion en cours gardée côté serveur 10 min
  (`{ state, nonce, codeVerifier, returnTo, locale, createdAt }`), clé aléatoire 32 octets posée dans le cookie
  `__Host-bo_login` ; lecture **à usage unique** (supprimée à la première lecture).
- Tests `test/server/auth/return-to.test.ts` : au moins `//evil.com`, `/\evil.com`, `https://evil.com`,
  `javascript:alert(1)`, `/%2F%2Fevil.com` (accepté seulement s'il reste un chemin relatif du site), `/fr/events?x=1`
  (accepté), `/auth/callback` (refusé).

## Subtask T014 — Connexion et retour

- `src/app/[locale]/login/route.ts` (`GET`) : `locale` ∈ `fr|en` sinon 404 ; `returnTo` passé par `safeReturnTo` ;
  crée la connexion en cours (T013), pose `__Host-bo_login` (`HttpOnly`, `Secure`, `SameSite=Lax`, `Max-Age=600`),
  redirige (302) vers `buildAuthorizationUrl` avec `redirect_uri = ${publicUrl}/auth/callback`,
  `scope = 'openid profile email'`, `code_challenge` S256, `state`, `nonce`, `ui_locales = locale`.
  Keycloak injoignable → page HTML simple (texte FR et EN, statut 503, lien « réessayer » vers la même adresse), **sans
  redirection automatique** (pas de boucle, cas limite de la spec).
- `src/app/auth/callback/route.ts` (`GET`) : lit et consomme la connexion en cours (cookie absent, inconnu ou expiré
  → 400 avec lien vers `/fr/login`) ; reconstruit l'URL courante à partir de `publicUrl` + chemin + chaîne de requête
  reçue ; `authorizationCodeGrant(config, url, { pkceCodeVerifier, expectedState, expectedNonce, idTokenExpected: true })`
  (la bibliothèque vérifie `iss`, `aud`, `nonce`, signature de l'`id_token`) ; paramètre `error` de Keycloak → 400
  lisible sans détail technique. Succès : crée la session (`accessToken`, `expires_in`, `refresh_token`, `id_token`,
  `sub` des claims), efface `__Host-bo_login`, pose `__Host-bo_sid`, redirige vers `returnTo`. Une session
  préexistante dans le cookie est supprimée (pas de fixation de session).

## Subtask T015 — Déconnexion, jeton d'accès, `hasSession`

- `src/app/auth/logout/route.ts` (`POST` seulement ; `GET` → 405) : vérifie `Origin` = origine de `publicUrl` (sinon
  403) ; supprime la session, efface le cookie (`Max-Age=0`, mêmes attributs) ; redirige (303) vers
  `buildEndSessionUrl` avec `id_token_hint` et `post_logout_redirect_uri = ${publicUrl}/fr/login` (ou la langue en
  cours, passée en champ de formulaire `locale`, validée). Sans session : redirection vers `/fr/login`.
  Keycloak injoignable : la session locale est quand même supprimée, redirection vers `/fr/login`.
- `src/server/auth/access-token.ts` (interfaces §2) : rafraîchit si `accessTokenExpiresAt - now < 30 s` ; un seul
  rafraîchissement en vol par session (`Map<sessionId, Promise>`) ; échec (jeton de rafraîchissement refusé,
  session Keycloak close) → session supprimée, `{ ok: false, reason: 'EXPIRED' }` ; Keycloak injoignable pendant
  le rafraîchissement alors que le jeton est encore valide → garder le jeton actuel ; s'il est expiré → `EXPIRED`.
- `src/server/auth/require-session.ts` : `hasSession()` lit le cookie par `cookies()` de `next/headers` et
  `getSessionStore().get` ; ne rafraîchit pas.

## Subtask T016 — Tests des flux et mutations

- `test/server/auth/flow.test.ts` : `jest.mock('openid-client')` (fonctions simulées) ; appelle les gestionnaires
  `GET`/`POST` des routes avec des `Request`/`NextRequest` construits. Cas : connexion → cookie `__Host-bo_login`
  `HttpOnly` et redirection contenant `code_challenge_method=S256`, `state`, `nonce` ; retour réussi → `Set-Cookie`
  `__Host-bo_sid` `HttpOnly; Secure; SameSite=Lax; Path=/`, **corps et en-têtes sans aucun jeton** (recherche des
  valeurs simulées dans toute la réponse) ; `state` faux (la bibliothèque lève) → 400, aucune session ; connexion en
  cours rejouée → 400 ; `returnTo` hostile → redirection vers `/fr` ; déconnexion sans `Origin` → 403 ; déconnexion →
  cookie effacé et session absente du magasin ; rafraîchissement : deux appels simultanés → un seul
  `refreshTokenGrant` ; échec → `EXPIRED` et session supprimée.
- `test/server/auth/no-client-import.test.ts` (voir arbitrages).
- Mutations (note du lot, une ligne chacune) : retirer la vérification d'`Origin` du logout ; accepter `//` dans
  `safeReturnTo` ; retirer `HttpOnly` ; ne pas consommer la connexion en cours ; accepter `http` en production ;
  activer `allowInsecureRequests` en production. Chaque mutation fait échouer au moins un test.
- Essai réel (si WP02 est disponible sur le poste : Keycloak sur 8180) : `npm run dev`, ouvrir
  `http://localhost:3100/fr/login`, se connecter avec `orga.demo`, constater le cookie `__Host-bo_sid` `HttpOnly` dans
  les outils du navigateur, puis se déconnecter. Sinon, l'écrire dans la note (WP09 le fera).

## Definition of Done

- Tous les tests du lot passent ; mutations listées ; typecheck, eslint, prettier propres.
- Démarrage refusé en production avec une configuration de test (preuve manuelle + test).
- Aucun jeton dans une réponse, un cookie lisible ou un journal (test).

## Risks

- API de `openid-client` 6 (fonctions, pas de classes) : suis les types installés, pas la documentation de la v5.
- `cookies()` de Next 15 est asynchrone (`await cookies()`).

## Reviewer guidance

- Lis chaque fichier de `src/server/auth/` et `src/server/session/` en entier. Tente : fixation de session ; retour
  rejoué ; `state` absent ; `returnTo` hostile (liste de T013 et variantes encodées) ; URL de retour construite depuis
  `Host` ; jeton dans un journal ; `allowInsecureRequests` atteignable en production ; démarrage en production avec
  `BO_TEST_X=1` ; logout en `GET` ; un fichier `'use client'` qui importe `@/server/`.
