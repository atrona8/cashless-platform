---
work_package_id: WP02
title: Connexion, plafond par adresse et réauthentification
dependencies: [WP01]
requirement_refs:
- FR-011
- FR-013
- NFR-003
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: d332a00fdc6c594b7d9e0f84442709072af49d5f
created_at: '2026-12-04T15:17:29.635553+00:00'
subtasks: [T008, T009, T010, T011, T012]
phase: Phase 1 - Socle de sécurité
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/auth/
create_intent:
- apps/back-office/src/server/auth/client-ip.ts
- apps/back-office/src/server/auth/reauth.ts
- apps/back-office/src/app/auth/reauth/route.ts
- apps/back-office/src/app/auth/reauth/done/route.ts
- apps/back-office/test/server/auth/client-ip.test.ts
- apps/back-office/test/server/auth/reauth.test.ts
- apps/back-office/test/server/auth/reauth-flow.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/auth/pending-login.ts
- apps/back-office/src/server/auth/client-ip.ts
- apps/back-office/src/server/auth/reauth.ts
- apps/back-office/src/server/auth/oidc.ts
- apps/back-office/src/app/auth/callback/**
- apps/back-office/src/app/auth/reauth/**
- apps/back-office/src/app/[locale]/login/**
- apps/back-office/test/server/auth/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP02 — Connexion, plafond par adresse, réauthentification

`<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-ecritures-01M90MS5`, `<R>` = racine du dépôt.

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §1 (interface `SessionStore`, `StaffSession.authTime`, `trustedProxyHops`) et §2 (fait foi) ;
- `<M>/contracts/session.md` (§ Connexions en cours, § Authentification récente) ; `<M>/research.md` R-04, R-05 ;
- `<M>/data-model.md` (table `pending_login`) ; `<M>/spec.md` : FR-011, FR-013, NFR-003 ;
- le code à étendre : `<A>/src/server/auth/pending-login.ts`, `oidc.ts`, `<A>/src/app/auth/callback/route.ts`,
  `<A>/src/app/[locale]/login/route.ts`, `<A>/src/server/auth/pages.ts`, `<A>/test/server/auth/flow.test.ts`,
  `<A>/test/server/auth/pending-login.test.ts`, et l'API de `<A>/src/server/session/store.ts` livrée par WP01.

## Objective

Limiter à 20 les connexions en cours par adresse (la 21e rend `429`, sans évincer les autres), et fournir la
réauthentification : `/auth/reauth` redemande le mot de passe à Keycloak (`prompt=login`, `max_age=300`), le retour
vérifie un `auth_time` **présent et récent** et le même `sub`, puis met la session à jour sans changer `createdAt`.
Lot de sécurité : chaque contrôle a son test et sa mutation. Lève ADR-312 point 2 et fournit NFR-003 (consigné par WP13).

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Dépend de WP01 :
  fusionner la branche de WP01 dans la lane (script de la fiche commune) puis `npm ci --prefer-offline`.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP02 --agent claude --mission back-office-ecritures-01M90MS5`.

## Subtask T008 — Adresse du client (`client-ip.ts`) [P]

- **But** : `clientIp(request, hops)` selon `interfaces.md` §2.
- **Fichier** : `<A>/src/server/auth/client-ip.ts` (pur, sans accès à la configuration).
- **Points précis** :
  - `hops = 0` : `X-Forwarded-For` **ignoré, quel que soit son contenu** ; l'adresse vient du socket / de l'en-tête de
    la plateforme déjà lu par Next (`x-real-ip`).
  - `hops = n > 0` : le `n`-ième élément en partant de la droite de `X-Forwarded-For` ; liste plus courte que `n` →
    repli sur le socket (jamais sur l'élément de gauche, falsifiable).
  - Valeur illisible (ni IPv4 ni IPv6 valide, vide, trop longue) → `'unknown'`, qui compte comme une adresse
    (donc plafonnée). Normaliser IPv6 et IPv4-mappée pour qu'une même adresse ait une seule forme.
- **Validation** : `test/server/auth/client-ip.test.ts`.

## Subtask T009 — Connexions en cours en base ou en mémoire, plafond 20 par adresse

- **But** : `PendingLoginStore` asynchrone selon `interfaces.md` §2 (`put(p, ip)` → `'ok' | 'limit'`, `take(state)`
  à usage unique, 10 min, `PENDING_PER_IP = 20`, `PENDING_TTL_MS = 600_000`).
- **Fichiers** : `<A>/src/server/auth/pending-login.ts`, `<A>/src/app/[locale]/login/route.ts`.
- **Points précis** :
  - Base : table `pending_login` de `<M>/data-model.md` (`state_hash` SHA-256, `payload` chiffré avec la première clé
    de `sessionKeys` via `sealTokens` de WP01, AAD = `state_hash`) ; mémoire : même contrat. Choix selon
    `sessionStore`.
  - Compter les lignes **vivantes** (moins de 10 min) de l'adresse et insérer dans **une seule instruction**
    atomique (pas de lecture puis écriture : deux requêtes concurrentes ne doivent pas dépasser 20 ; par exemple
    verrou consultatif par adresse ou `INSERT … SELECT … WHERE count < 20` sous verrou).
  - **Aucune éviction** : à 20, `'limit'` et rien d'autre ne change ; les autres adresses ne sont pas touchées.
    Plafond global de sécurité 10 000 (R-05) : au-delà, `'limit'` aussi. L'ancien plafond de 1000 avec éviction
    disparaît.
  - `take` : supprime et retourne en une instruction (`DELETE … RETURNING`) ; une ligne de plus de 10 min est rendue
    `undefined`. Échec de déchiffrement → `undefined`.
  - `login/route.ts` : `put(…, clientIp(request, config.trustedProxyHops))` ; `'limit'` → `429`, page simple
    (`pages.ts`), en-tête `Retry-After: 600`, aucune redirection vers Keycloak.
- **Validation** : `pending-login.test.ts` réécrit (async) ; test de la route `login`.

## Subtask T010 — Route `/auth/reauth` et page `/auth/reauth/done`

- **But** : les deux routes de `interfaces.md` §2.
- **Fichiers** : `<A>/src/app/auth/reauth/route.ts`, `<A>/src/app/auth/reauth/done/route.ts`, `<A>/src/server/auth/oidc.ts`
  (constructeur d'URL d'autorisation avec `prompt` et `max_age` optionnels, sans changer la connexion normale).
- **Points précis** :
  - `GET /auth/reauth` : session valide exigée (sinon `401`, aucune redirection) ; `put` avec `purpose: 'reauth'`,
    `sessionId`, `returnTo` **fixe** `/auth/reauth/done` (aucun paramètre de l'URL n'est repris) ; `429` si `'limit'` ;
    redirection vers l'autorisation avec `prompt=login`, `max_age=300`, PKCE S256, `nonce`, `state`.
  - `GET /auth/reauth/done` : HTML minimal ; son script porte le nonce lu de l'en-tête de requête `x-nonce`
    (posé par le middleware de WP03 ; absent en test unitaire : script sans nonce autorisé seulement s'il n'y a pas
    d'en-tête, le middleware garantira la présence en exécution). Contenu exact :
    `window.opener?.postMessage({ type: 'bo-reauth-done' }, location.origin); window.close();`. **Jamais `'*'`**,
    aucun jeton ni identifiant dans le message.
  - Constante de nom de message partagée avec WP04 : `type: 'bo-reauth-done'` (littéral, WP04 l'écoute).
- **Validation** : `reauth-flow.test.ts` (T012).

## Subtask T011 — Retour de Keycloak : `auth_time`, même `sub`, mise à jour de la session

- **But** : étendre `callback/route.ts` et créer `reauth.ts` (`REAUTH_MAX_AGE_SECONDS = 300`,
  `isRecentAuth(authTime, now)` : vrai si `0 ≤ now − authTime ≤ 300 s` ; un `authTime` dans le futur de plus de 60 s
  est faux).
- **Fichiers** : `<A>/src/server/auth/reauth.ts`, `<A>/src/app/auth/callback/route.ts`.
- **Points précis** :
  - `purpose = 'login'` : comportement actuel ; `authTime` = `auth_time` du jeton d'identité (secondes → ms), absent →
    maintenant ; remplace le `Date.now()` provisoire laissé par WP01.
  - `purpose = 'reauth'` : jeton d'identité vérifié comme à la connexion (signature, `nonce`, `state` à usage unique).
    `auth_time` **obligatoire** : absent, non numérique ou ancien (> 300 s) → page d'erreur, session **inchangée**,
    jamais d'acceptation par défaut. `sub` ≠ `session.subject` → `delete` de la session, cookie effacé, page
    « session fermée ». Sinon `update(sessionId, { accessToken, accessTokenExpiresAt, refreshToken, idToken,
    authTime })` puis redirection vers `/auth/reauth/done`.
  - La session visée est celle de `pending.sessionId` **et** doit être celle du cookie présent au retour (sinon refus) ;
    `createdAt` ne change pas (la réauthentification ne prolonge pas les 12 h).
  - Aucun jeton dans une réponse, un journal ou l'URL de retour.
- **Validation** : `reauth.test.ts`, `reauth-flow.test.ts`, `flow.test.ts` adapté.

## Subtask T012 — Tests de la connexion et de la réauthentification

- **Fichiers** : `test/server/auth/{client-ip,reauth,reauth-flow,pending-login,flow}.test.ts` (async ; magasins en
  mémoire sauf un cas contre la base si `BO_SESSION_TEST_DATABASE_URL` est posée, comme WP01).
- **Points précis** : un test par contrôle de T008 à T011, chacun avec sa mutation (retirer le contrôle fait échouer
  le test). `hops = 0` avec `X-Forwarded-For: 1.2.3.4` forgé : l'adresse reste celle du socket. 21e `put` d'une
  même adresse → `'limit'` et 20 premières intactes ; autre adresse acceptée. `auth_time` absent, vieux (301 s), futur ;
  `sub` différent ; `state` rejoué ; `purpose` falsifié par le navigateur (le `purpose` vient de la base, pas de l'URL).
- **Validation** : « Tests ciblés ».

## Points de sécurité

- **Règle 1** : tout écart qui affaiblit la sécurité (accepter `auth_time` absent, croire `X-Forwarded-For` par défaut,
  `postMessage` vers `'*'`, relâcher le `sub`, éviction à la place du refus, `returnTo` libre) est soumis au porteur
  **avant d'être codé**, avec risque et options ; arrêter ce point, continuer le reste. Un écart qui renforce se
  fait, puis se consigne dans la note.
- **Règle 2** : aucun faux nouveau. Le repli « `auth_time` absent → maintenant » ne vaut que pour la **connexion**
  (`purpose = 'login'`), jamais pour la réauthentification ; un test le prouve.
- **Règle 3** : aucun écart attendu ; tout écart accepté est consigné par WP13 et épinglé par un test.
- **Règle 4 — à faire relire par une personne** : `src/server/auth/client-ip.ts`, `pending-login.ts`, `reauth.ts`,
  `src/app/auth/callback/**`, `src/app/auth/reauth/**` (authentification, adresse, pages exécutant un script).

## Tests ciblés

```
cd apps/back-office
npx jest --selectProjects server test/server/auth
npm run typecheck -w @cashless/back-office
```

## Definition of Done

- [ ] T008 à T012 faits ; `interfaces.md` §2 respecté nom pour nom (divergence signalée dans la note).
- [ ] 21e connexion d'une adresse : `429` + `Retry-After: 600`, sans éviction ; hops = 0 ignore l'en-tête forgé.
- [ ] Réauthentification : `auth_time` absent ou vieux refusé, autre `sub` ferme la session, `createdAt` inchangé.
- [ ] `postMessage` vers `location.origin` seulement ; aucun jeton dans les réponses ni les journaux.
- [ ] Note du lot : fichiers à relire, repli `auth_time` limité à la connexion, aucun écart non soumis.

## Ce que le relecteur doit casser

- Envoyer `X-Forwarded-For: 9.9.9.9` forgé avec `BO_TRUSTED_PROXY_HOPS=0` pour contourner le plafond : même adresse
  comptée. Lancer 21 `/login` en parallèle : jamais plus de 20 acceptées.
- Appeler `/auth/reauth` sans cookie ou avec une session de 12 h dépassée : `401`, pas de redirection.
- Faire revenir Keycloak avec `auth_time` absent, à 301 s, ou dans le futur : refus, session inchangée.
- Revenir avec un autre `sub` : la session est supprimée et le cookie effacé.
- Rejouer deux fois le même `state` ; forger `?purpose=reauth` sur `/auth/callback` ; passer un `returnTo` libre à
  `/auth/reauth` : sans effet.
- Ouvrir `/auth/reauth/done` hors fenêtre fille ou depuis une autre origine : aucun message vers `'*'` ; chercher
  un jeton ou un identifiant dans le HTML renvoyé.
- Mutation : retirer le test d'`auth_time` obligatoire, ou la vérification de `sub` : un test doit échouer.
