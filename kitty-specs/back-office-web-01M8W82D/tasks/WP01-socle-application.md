---
work_package_id: WP01
title: Socle de l'application (paquet, Next, Tailwind, Jest, Playwright, ui, carte x-roles)
dependencies: []
requirement_refs:
- C-002
- C-004
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: 73d5d54a1769c70869a85a4e6a6d6e76ce8668ab
created_at: '2026-12-02T22:20:14.629025+00:00'
subtasks: [T001, T002, T003, T004, T005, T006]
phase: Phase 1 - Fondations
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/
create_intent:
- apps/back-office/package.json
- apps/back-office/tsconfig.json
- apps/back-office/next.config.ts
- apps/back-office/next-env.d.ts
- apps/back-office/postcss.config.mjs
- apps/back-office/jest.config.cjs
- apps/back-office/playwright.config.ts
- apps/back-office/.gitignore
- apps/back-office/scripts/gen-operation-roles.mjs
- apps/back-office/src/app/layout.tsx
- apps/back-office/src/app/page.tsx
- apps/back-office/src/app/globals.css
- apps/back-office/src/lib/cn.ts
- apps/back-office/src/generated/operation-roles.ts
- apps/back-office/test/setup-ui.ts
- apps/back-office/e2e/socle.spec.ts
execution_mode: code_change
model: sonnet
owned_files:
- package.json
- package-lock.json
- eslint.config.mjs
- apps/back-office/package.json
- apps/back-office/tsconfig.json
- apps/back-office/next.config.ts
- apps/back-office/next-env.d.ts
- apps/back-office/postcss.config.mjs
- apps/back-office/jest.config.cjs
- apps/back-office/playwright.config.ts
- apps/back-office/.gitignore
- apps/back-office/scripts/**
- apps/back-office/src/app/layout.tsx
- apps/back-office/src/app/page.tsx
- apps/back-office/src/app/globals.css
- apps/back-office/src/lib/cn.ts
- apps/back-office/src/components/ui/**
- apps/back-office/src/generated/**
- apps/back-office/test/setup-ui.ts
- apps/back-office/test/server/socle/**
- apps/back-office/test/ui/socle/**
- apps/back-office/e2e/socle.spec.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP01 — Socle de l'application

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md` (règles, commandes, fin de
lot), ce prompt, puis seulement :

- `<M>/interfaces.md` §1 et §7 (font foi) ;
- `<M>/research.md` R-06, R-07, R-09 ; `<M>/plan.md` « Technical Context » et « Project Structure » ;
- `docs/08-pile-logicielle.md` §2 (pile du back-office, ADR-78) ;
- `package.json`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore` à la racine ;
- `packages/contracts/openapi.yaml` : seulement pour comprendre `x-roles` (`grep -n "x-roles" | head`).

## Objective

Créer le paquet `@cashless/back-office` (`apps/back-office`) : Next.js 15 (App Router), React 19, Tailwind 4,
composants de base, Jest pour le serveur et les écrans, Playwright configuré, carte des rôles générée depuis le contrat.
Aucun écran métier, aucune connexion : les autres lots s'appuient sur ce socle.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`).
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP01 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **Seul lot** qui touche `package.json` racine, `package-lock.json`, `apps/back-office/package.json` et
  `eslint.config.mjs` (interfaces §7). Déclare **dès maintenant** toutes les dépendances de la mission (liste ci-dessous) :
  aucun autre lot n'en ajoutera.
- Dépendances (versions **exactes**, sans `^` ni `~`, dernière version publiée de la branche indiquée au moment du lot,
  vérifiée par `npm view <paquet>@<branche> version`) :
  - production : `next@15`, `react@19`, `react-dom@19`, `@tanstack/react-query@5`, `axios@1`, `openid-client@6` ;
  - développement : `tailwindcss@4`, `@tailwindcss/postcss@4`, `@types/react@19`, `@types/react-dom@19`,
    `@testing-library/react@16`, `@testing-library/jest-dom@6`, `@testing-library/user-event@14`,
    `jest-environment-jsdom@30` (aligné sur `jest@30.5.2` du dépôt), `@playwright/test@1`,
    `eslint-plugin-react-hooks@5`.
  - **Rien d'autre** : ni Radix, ni `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`,
    `next-intl`, `zod`. Si un outil exige un paquet de plus (ex. pair dependency), arrête-toi et signale-le.
  - `@cashless/contracts` en dépendance `"*"` (workspace), comme les autres paquets du dépôt.
- `@swc/jest`, `jest`, `typescript`, `yaml` sont déjà à la racine : ne pas les redéclarer sauf si la résolution
  l'exige (le dire dans la note).
- Pas de `npx create-next-app` : écris les fichiers à la main (évite des dépendances et fichiers non voulus).

## Subtask T001 — Paquet, workspace, dépendances, chaîne d'approvisionnement

1. `apps/back-office/package.json` : `name`, `private: true`, scripts (interfaces §1) :
   `"dev": "next dev -p 3100"`, `"build": "next build"`, `"start": "next start -p 3100"`, `"test": "jest"`,
   `"e2e": "playwright test"`, `"typecheck": "tsc --noEmit"`, `"gen:roles": "node scripts/gen-operation-roles.mjs"`.
2. Ajoute `"apps/back-office"` aux `workspaces` du `package.json` racine ; étends le script racine `format` /
   `format:check` à `tsx` (`"**/*.{ts,tsx,js,cjs,mjs}"`).
3. `npm install` depuis la racine de la lane (met à jour `package-lock.json`). Puis, et **consigne les résultats dans
   la note du lot** (DIRECTIVE_051, R-09) :
   - `npm audit --omit=dev --workspace @cashless/back-office` : aucune vulnérabilité haute ou critique (sinon,
     arrête-toi et signale) ;
   - `npm audit signatures` : signatures et attestations vérifiées des paquets ajoutés ;
   - `npm ls next react react-dom openid-client` : une seule version de chacun ;
   - scripts d'installation : liste les paquets ajoutés qui ont un `postinstall` (`npm query ':attr(scripts,
     [postinstall])'` ou lecture du lock) ; `@playwright/test` ne télécharge pas de navigateur à l'installation
     (`npx playwright install chromium` est une étape manuelle du poste, ne la lance pas dans le lot sauf pour T003).
4. Vérifie que `npm ci` sur la lane repart du lock sans le modifier (`git diff --exit-code package-lock.json`).

## Subtask T002 — Next.js, TypeScript, Tailwind, pages racine

- `tsconfig.json` (interfaces §1) : autonome, `target: ES2022`, `lib: ["dom","dom.iterable","es2022"]`, `strict`,
  `noUncheckedIndexedAccess`, `jsx: "preserve"`, `module: "esnext"`, `moduleResolution: "bundler"`,
  `resolveJsonModule`, `isolatedModules`, `paths: {"@/*": ["./src/*"]}`, plugin `next`, `types: ["node","jest"]` ;
  `include` : `next-env.d.ts`, `src`, `test`, `e2e`, `scripts`, `.next/types/**/*.ts`.
- `next.config.ts` : `poweredByHeader: false`, `reactStrictMode: true`, `transpilePackages: ['@cashless/contracts']`
  si nécessaire, en-têtes sur toutes les routes : `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: same-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Pas de CSP stricte
  dans ce lot (Next en dev l'empêche) : note-le comme renforcement possible, ne le présente pas comme fait.
- `postcss.config.mjs` avec `@tailwindcss/postcss` ; `src/app/globals.css` : `@import "tailwindcss";` et quelques
  variables de thème sobres (fond clair, texte ardoise, couleur primaire bleue).
- `src/app/layout.tsx` : `<html>` + `<body>` + `globals.css` ; métadonnées `title: "Cashless — back-office"`,
  `robots: { index: false }`. `lang` : `"fr"` par défaut (WP05 le pose par langue dans son gabarit).
- `src/app/page.tsx` : `redirect('/fr')`.
- `.gitignore` du paquet : `.next/`, `playwright-report/`, `test-results/`, `.env.local`.
- Contrôle : `npm run build -w @cashless/back-office` passe ; `npm run dev` sert `/` (redirige vers `/fr`, qui rend
  404 tant que WP05 n'existe pas : attendu).

## Subtask T003 — Jest et Playwright

- `jest.config.cjs` (interfaces §1) : deux `projects` :
  - `server` : `testEnvironment: 'node'`, `testMatch: ['<rootDir>/test/server/**/*.test.ts']` ;
  - `ui` : `testEnvironment: 'jsdom'`, `testMatch: ['<rootDir>/test/ui/**/*.test.tsx', '<rootDir>/test/ui/**/*.test.ts']`,
    `setupFilesAfterEnv: ['<rootDir>/test/setup-ui.ts']`.
  Transform `@swc/jest` : `jsc.parser { syntax: 'typescript', tsx: true }`, `jsc.transform.react.runtime: 'automatic'`,
  `module.type: 'commonjs'`. `moduleNameMapper` : `^@/(.*)$` → `<rootDir>/src/$1`, CSS → objet vide.
- `test/setup-ui.ts` : `import '@testing-library/jest-dom';`.
- Tests témoins : `test/server/socle/cn.test.ts` (T004) et `test/ui/socle/button.test.tsx` (rend un `Button`,
  vérifie le libellé et l'attribut `disabled`).
- `playwright.config.ts` : `testDir: './e2e'`, `use.baseURL` = `process.env.BO_E2E_BASE_URL ?? 'http://localhost:3100'`,
  projet `chromium` seul, `retries: 0`, `reporter: [['list']]`, `trace: 'retain-on-failure'`, pas de `webServer`.
- `e2e/socle.spec.ts` : `GET /` répond et redirige vers `/fr` (statut < 500). Lance-le une fois contre `npm run dev`
  (navigateur : `npx playwright install chromium` si absent), puis arrête le serveur par son PID.

## Subtask T004 — `cn()` et composants `ui/`

- `src/lib/cn.ts` : jointure des classes vraies, séparées par un espace (pas de fusion).
- `src/components/ui/` (interfaces §1) : `button`, `card`, `table`, `badge`, `input`, `label`, `textarea`, `banner`,
  `spinner`. Style shadcn (classes Tailwind recopiées des composants shadcn « new-york »), **sans** Radix ni `cva` :
  variantes par simple table `Record<Variant, string>`. `forwardRef` pour `Button`, `Input`, `Textarea`. Accessibilité :
  `Banner` avec `role="alert"` pour `danger`, `role="status"` sinon ; `Spinner` avec `aria-label`.
- Aucun texte en dur dans ces composants (les libellés viennent des écrans).

## Subtask T005 — Carte `x-roles`

- `scripts/gen-operation-roles.mjs` (interfaces §1) : lit `../../packages/contracts/openapi.yaml` (chemin résolu
  depuis `import.meta.url`), parcourt `paths.*.{get,post,put,patch,delete}`, garde `operationId` et `x-roles`
  (ignore les opérations sans `x-roles`), trie par `operationId`, écrit `src/generated/operation-roles.ts` dans la
  forme exacte de l'interface, formatée (Prettier via son API ou format stable écrit à la main, ≤ 100 caractères).
- `--check` : régénère en mémoire, compare au fichier, sort en code 1 avec un message si différent.
- `test/server/socle/operation-roles.test.ts` : lance le script en `--check` (`child_process.execFileSync`) ;
  vérifie aussi trois valeurs connues : `getStaffProfile` contient `ORGANIZER_ADMIN`, `searchCustomerByPhone` ne
  contient pas `PLATFORM_ADMIN`, `listCashSessions` = `['ORGANIZER_ADMIN','SUPERVISOR']`.
- Mutation : retire un rôle à la main dans le fichier généré → le test échoue ; rétablis.
- Ajoute `apps/back-office/src/generated/` à rien d'autre : `.prettierignore` l'ignore déjà (`**/generated/`).

## Subtask T006 — ESLint et Prettier

- `eslint.config.mjs` : étends le bloc `**/*.ts` aux fichiers `apps/back-office/**/*.{ts,tsx}` ; ajoute pour
  `apps/back-office/**/*.tsx` le plugin `react-hooks` (`rules-of-hooks: error`, `exhaustive-deps: warn`) ; ignore
  `apps/back-office/.next/**`, `apps/back-office/playwright-report/**`, `apps/back-office/test-results/**`. Globals
  navigateur pour `apps/back-office/src/**` (`window`, `document`, `fetch`…), via `languageOptions.globals`.
- `npx eslint apps/back-office` et `npx prettier --check "apps/back-office/**/*.{ts,tsx,mjs,cjs,css}"` passent.
- N'altère aucune règle existante pour `apps/api` ni `apps/gateway` (vérifie `npx eslint apps/api/src/ledger` inchangé).

## Definition of Done

- `npm run build`, `npm run typecheck`, `npx jest` (les deux projets) du paquet passent ; `npm run gen:roles -- --check`
  passe ; `e2e/socle.spec.ts` a passé une fois (preuve dans la note).
- Note du lot : versions exactes retenues, résultats `npm audit`, `npm audit signatures`, paquets à `postinstall`.
- Aucun fichier hors `owned_files` (sauf retouche justifiée).

## Risks

- Next 15 + React 19 + Jest 30 + jsdom : si `jest-environment-jsdom@30` pose un problème de compatibilité, ne change
  pas de moteur de test sans le signaler (la décision `01M8W8C2SEYH7A03GQFFYFYDZF` fixe Jest + Testing Library).
- La racine du dépôt est en `module: commonjs` : ne touche pas `tsconfig.base.json`.

## Reviewer guidance

- Vérifie : versions exactes ; aucune dépendance hors liste (`git diff package.json apps/back-office/package.json`) ;
  le lock ne bouge pas sur `npm ci` ; la garde `--check` échoue vraiment sur une carte modifiée ; les en-têtes de
  sécurité sont servis (`curl -sI http://localhost:3100/fr`) ; aucun composant `ui/` n'importe autre chose que React
  et `cn`.
