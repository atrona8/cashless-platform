---
work_package_id: WP03
title: CSP stricte à nonce par requête
dependencies: []
requirement_refs:
- FR-015
planning_base_branch: feat/back-office-ecritures
merge_target_branch: feat/back-office-ecritures
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-ecritures. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-ecritures unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-ecritures-01M90MS5
base_commit: 5f587ef27da688a9da5fa6e9c09978b3de8525df
created_at: '2026-12-04T15:06:49.906573+00:00'
subtasks: [T013, T014, T015, T016]
phase: Phase 1 - Socle de sécurité
agent: claude
history:
- timestamp: '2026-12-04T15:00:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/security/
create_intent:
- apps/back-office/src/middleware.ts
- apps/back-office/src/server/security/csp.ts
- apps/back-office/test/server/security/csp.test.ts
- apps/back-office/test/server/security/middleware.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/test/server/socle/headers.test.ts
- apps/back-office/src/middleware.ts
- apps/back-office/src/server/security/**
- apps/back-office/next.config.ts
- apps/back-office/src/app/layout.tsx
- apps/back-office/test/server/security/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP03 — CSP stricte à nonce

`<A>` = `apps/back-office`, `<M>` = `kitty-specs/back-office-ecritures-01M90MS5`, `<R>` = racine du dépôt.

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo14b/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §3 (fait foi) et §6 (ligne WP03) ;
- `<M>/contracts/session.md` (§ CSP : la politique exacte) ; `<M>/research.md` R-06 ; `<M>/spec.md` : FR-015 ;
- le code à étendre : `<A>/next.config.ts` (en-têtes statiques du premier lot), `<A>/src/app/layout.tsx`,
  `<A>/src/server/config.ts` (type `BoConfig['env']`, lecture seule), `<A>/test/server/socle/headers.test.ts`
  (teste l'ancienne CSP statique).

## Objective

Chaque réponse porte une `Content-Security-Policy` avec un **nonce de 128 bits différent à chaque requête**, posée
par `middleware.ts` ; aucune page n'exécute de script qui ne vient pas du back-office ; `'unsafe-eval'` n'existe
qu'hors production. Lot de sécurité : politique exacte, testée, avec sa mutation. Indépendant de WP01 (parallèle).

## Branch Strategy

- Planification et fusion : `feat/back-office-ecritures`. Worktree alloué par lane (`lanes.json`). Aucune dépendance :
  WP03 s'exécute en parallèle de WP01.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP03 --agent claude --mission back-office-ecritures-01M90MS5`.
- Dans la lane : `npm ci --prefer-offline`.

## Subtask T013 — Constructeur de CSP pur [P]

- **But** : `buildCsp(nonce, env)` selon `interfaces.md` §3.
- **Fichier** : `<A>/src/server/security/csp.ts` (pur : aucune lecture d'environnement, aucun `process.env`).
- **Points précis** :
  - La chaîne est **exactement** celle de `<M>/contracts/session.md` § CSP : `default-src 'self'`, `script-src 'self'
    'nonce-<n>' 'strict-dynamic'`, `style-src 'self' 'nonce-<n>'`, `img-src 'self' data:`, `connect-src 'self'`,
    `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`.
  - `env !== 'production'` seulement : `'unsafe-eval'` ajouté à `script-src`. Aucune autre différence entre les
    environnements ; jamais `'unsafe-inline'` dans `script-src`.
  - Refuser (exception) un nonce qui n'est pas du base64 de 16 octets décodés : un nonce mal formé ne doit pas
    pouvoir injecter une directive (`;`, espace, `'`).
  - Exporter aussi `generateNonce(): string` (base64, 16 octets de `crypto.getRandomValues`, compatible runtime Edge).
- **Validation** : `test/server/security/csp.test.ts` (T016).

## Subtask T014 — Middleware à nonce, retrait de la CSP statique

- **But** : `middleware.ts` et retrait de la CSP de `next.config.ts`.
- **Fichiers** : `<A>/src/middleware.ts`, `<A>/next.config.ts`.
- **Points précis** :
  - Le middleware génère un nonce par requête, pose `Content-Security-Policy` sur la **réponse** et `x-nonce` (et la
    CSP) sur les **en-têtes de requête** transmis aux composants serveur (`NextResponse.next({ request: { headers } })`).
    Un `x-nonce` entrant venant du client est **écrasé**, jamais repris.
  - `config.matcher` exclut `_next/static`, `_next/image`, `favicon.ico` (`interfaces.md` §3) ; le relais `/api/bff/**`
    et les routes `/auth/**` ne sont **pas** exclus (la page `reauth/done` de WP02 en a besoin).
  - L'environnement vient de `BO_ENV` lu **dans le middleware** (runtime Edge : pas d'import de `server/config.ts`
    qui ne tourne pas sur Edge ; lire `process.env.BO_ENV` avec la même règle de défaut que la config, et traiter toute
    valeur inconnue comme `production`, donc sans `unsafe-eval`).
  - `next.config.ts` : **retirer seulement** l'en-tête CSP statique ; les autres en-têtes du premier lot
    (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, `Cache-Control`…) restent
    à l'identique.
- **Validation** : `middleware.test.ts` (T016) ; `test/server/socle/headers.test.ts` du premier lot ne doit plus
  attendre la CSP statique : ce fichier n'est pas dans les fichiers possédés, voir « Points de sécurité » (signaler).

## Subtask T015 — Nonce dans la mise en page

- **But** : `app/layout.tsx` lit `(await headers()).get('x-nonce')` (API asynchrone de Next 15) et le passe aux
  `<Script>`/`<style>` éventuels de la mise en page.
- **Fichier** : `<A>/src/app/layout.tsx`.
- **Points précis** : aucun script ni style en ligne sans nonce n'est ajouté ; si la mise en page n'en porte aucun,
  lire le nonce quand même (Next l'applique à ses propres scripts d'amorçage à partir de l'en-tête CSP de la requête)
  et le dire dans la note. Les pages deviennent dynamiques : le vérifier au `next build` (aucune page statique
  qui sert un HTML sans nonce).
- **Validation** : `npm run build -w @cashless/back-office` passe ; la page de connexion et le tableau de bord
  s'affichent sans violation CSP dans la console (vérification manuelle, consignée).

## Subtask T016 — Tests de la CSP

- **Fichiers** : `test/server/security/csp.test.ts`, `test/server/security/middleware.test.ts`.
- **Points précis** :
  - `csp.test.ts` : égalité de la chaîne avec la politique du contrat (production et développement) ;
    `unsafe-eval` absent en `production`, présent en `development`/`test` ; aucun `unsafe-inline` dans `script-src` ;
    nonce mal formé refusé ; `frame-ancestors 'none'` présent.
  - `middleware.test.ts` (appel direct de la fonction avec des `NextRequest`) : nonce différent à deux requêtes
    consécutives ; l'en-tête de réponse contient ce nonce ; `x-nonce` transmis à la requête aval ; un `x-nonce`
    forgé par le client est écrasé ; `BO_ENV` inconnue ou `production` → pas d'`unsafe-eval` ; le `matcher` exclut
    exactement les trois chemins statiques.
  - `next.config.ts` : test que `headers()` ne renvoie plus de CSP et garde les autres en-têtes.
- **Validation** : « Tests ciblés ».

## Points de sécurité

- **Règle 1** : tout écart qui affaiblit la politique (`'unsafe-inline'`, `'unsafe-eval'` en production, source
  externe, `connect-src` élargi, directive retirée, exclusion de route du middleware) est soumis au porteur **avant
  d'être codé** ; arrêter ce point, continuer le reste. Un écart qui renforce se fait, puis se consigne dans la note.
- **Règle 2** : aucun faux. Le défaut sûr est la production : toute valeur d'environnement inconnue produit la
  politique sans `unsafe-eval` ; un test le prouve.
- **Règle 3** : aucun écart attendu. **Signaler** (sans le trancher) que `test/server/socle/headers.test.ts`, hors des
  fichiers possédés, attend l'ancienne CSP statique : le corriger au minimum pour que la suite reste verte, et le
  consigner dans la note.
- **Règle 4 — à faire relire par une personne** : `src/middleware.ts`, `src/server/security/csp.ts` (politique de
  sécurité du navigateur).

## Tests ciblés

```
cd apps/back-office
npx jest --selectProjects server test/server/security test/server/socle
npm run typecheck -w @cashless/back-office
npm run build -w @cashless/back-office
```

## Definition of Done

- [ ] T013 à T016 faits ; `interfaces.md` §3 respecté (divergence signalée dans la note).
- [ ] Politique égale à `contracts/session.md` ; nonce de 128 bits, différent à chaque requête.
- [ ] Aucun `unsafe-eval` en production (test) ; CSP statique retirée, autres en-têtes intacts (test).
- [ ] `next build` passe ; pas de violation CSP au chargement des pages principales (note).
- [ ] Note du lot : fichiers à relire, correction minimale de `headers.test.ts`, aucun écart non soumis.

## Ce que le relecteur doit casser

- Construire la CSP avec `env = 'production'` et chercher `unsafe-eval` ; avec `BO_ENV=prod-typo` : doit rester
  sans `unsafe-eval`.
- Envoyer une requête avec `x-nonce: abc` et une autre avec `Content-Security-Policy` forgée : le nonce de la
  réponse est le nôtre, jamais celui du client.
- Passer un nonce contenant `'; script-src *` à `buildCsp` : exception, pas de directive injectée.
- Comparer deux réponses successives : nonces différents ; comparer la chaîne au contrat caractère pour caractère.
- Chercher une route non couverte par le middleware (`/api/bff/**`, `/auth/**`, pages de `[locale]`) ; vérifier que
  `next.config.ts` ne pose plus de CSP (sinon deux politiques, la plus laxiste du lot précédent restant en
  intersection ou en conflit).
- Mutation : retirer `'strict-dynamic'`, ajouter `'unsafe-inline'` à `script-src`, ou rendre le nonce constant :
  un test doit échouer à chaque fois.
