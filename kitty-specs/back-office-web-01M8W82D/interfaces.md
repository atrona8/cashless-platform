# Interfaces entre lots — Back-office web, premier lot

Fait foi entre les lots pour les noms, chemins, signatures et la répartition des fichiers. Une divergence se signale
dans la note du lot ; elle ne se tranche pas en silence. `<A>` = `apps/back-office`.

## §1 Socle (WP01)

- Paquet `@cashless/back-office`, ajouté aux `workspaces` du `package.json` racine. Scripts : `dev` (port 3100),
  `build`, `start`, `test` (Jest), `e2e` (Playwright), `typecheck` (`tsc --noEmit`), `gen:roles`.
- `<A>/tsconfig.json` autonome (ne pas étendre `tsconfig.base.json`, pensé pour NestJS) : `strict`,
  `noUncheckedIndexedAccess`, `jsx: preserve`, `moduleResolution: bundler`, alias `@/*` → `src/*`.
- Jest : `<A>/jest.config.cjs`, transform `@swc/jest` (tsx, `jsx.runtime: automatic`), deux projets :
  `server` (`testEnvironment: node`, `test/server/**`) et `ui` (`jsdom`, `test/ui/**`, setup
  `test/setup-ui.ts` qui charge `@testing-library/jest-dom`). Alias `@/` résolu.
- Playwright : `<A>/playwright.config.ts`, tests dans `<A>/e2e/`, `baseURL` = `BO_E2E_BASE_URL` (défaut
  `http://localhost:3100`), aucun `webServer` lancé automatiquement.
- Tailwind 4 : `<A>/postcss.config.mjs` (`@tailwindcss/postcss`), `<A>/src/app/globals.css` (`@import "tailwindcss";`).
- `cn(...classes: Array<string | false | null | undefined>): string` dans `<A>/src/lib/cn.ts` (jointure simple, pas de
  fusion de classes).
- Composants `<A>/src/components/ui/` (shadcn recopiés, sans Radix ni `cva`) : `button.tsx` (`variant`: `default` |
  `secondary` | `ghost` | `destructive`, `size`: `sm` | `md`), `card.tsx` (`Card`, `CardHeader`, `CardTitle`,
  `CardContent`), `table.tsx` (`Table`, `THead`, `TBody`, `TR`, `TH`, `TD`), `badge.tsx` (`tone`: `neutral` | `ok` |
  `warn` | `danger` | `info`), `input.tsx`, `label.tsx`, `textarea.tsx`, `banner.tsx` (`tone`: `info` | `warn` |
  `danger`), `spinner.tsx`.
- Carte des rôles : `<A>/scripts/gen-operation-roles.mjs` lit `packages/contracts/openapi.yaml` (paquet `yaml` déjà
  au dépôt) et écrit `<A>/src/generated/operation-roles.ts` :
  ```ts
  // Généré par scripts/gen-operation-roles.mjs depuis openapi.yaml (x-roles). Ne pas modifier à la main.
  export const OPERATION_ROLES = { getStaffProfile: ['PLATFORM_ADMIN', …], … } as const satisfies Record<string, readonly string[]>;
  export type OperationId = keyof typeof OPERATION_ROLES;
  ```
  Seules les opérations qui ont un `x-roles` y figurent. `--check` : sortie non nulle si le fichier diffère.
- Pages racine : `<A>/src/app/layout.tsx` (html, globals.css, `lang` posé par la page de langue),
  `<A>/src/app/page.tsx` (redirection vers `/fr`).

## §2 Configuration et session (WP03)

`<A>/src/server/config.ts` :
```ts
export interface BoConfig {
  env: 'development' | 'test' | 'production';   // BO_ENV, obligatoire
  publicUrl: string;          // BO_PUBLIC_URL, ex. http://localhost:3100 (origine du back-office)
  apiBaseUrl: string;         // BO_API_BASE_URL, ex. https://….ngrok-free.app/v1 (sans / final)
  oidcIssuer: string;         // BO_OIDC_ISSUER
  oidcClientId: string;       // BO_OIDC_CLIENT_ID
  oidcClientSecret: string;   // BO_OIDC_CLIENT_SECRET
  sessionIdleMinutes: number; // BO_SESSION_IDLE_MINUTES, 5 à 240, défaut 30
}
export class ConfigError extends Error {}
export function loadBoConfig(env?: NodeJS.ProcessEnv): BoConfig;   // lève ConfigError
export function getBoConfig(): BoConfig;                            // mémorisé
```
En `production` : `publicUrl`, `apiBaseUrl`, `oidcIssuer` en `https` ; hôte de l'émetteur ni `localhost`, ni
`127.0.0.1`, ni `*.test` ; aucune variable `BO_TEST_*` présente ; sinon `ConfigError` (C-003). Le module
`<A>/src/instrumentation.ts` (`register()`) appelle `loadBoConfig()` au démarrage du serveur : démarrage refusé.

`<A>/src/server/session/store.ts` :
```ts
export interface StaffSession {
  id: string; createdAt: number; lastSeenAt: number;
  accessToken: string; accessTokenExpiresAt: number; refreshToken?: string; idToken?: string;
  subject: string;
}
export interface SessionStore {
  create(data: Omit<StaffSession, 'id' | 'createdAt' | 'lastSeenAt'>): StaffSession;
  get(id: string): StaffSession | undefined;   // undefined si inconnue ou inactive depuis sessionIdleMinutes (et la supprime)
  update(id: string, patch: Partial<Omit<StaffSession, 'id'>>): void;
  delete(id: string): void;
}
export function getSessionStore(): SessionStore;   // singleton en mémoire (globalThis), id = 32 octets aléatoires base64url
```
`<A>/src/server/session/cookie.ts` : `SESSION_COOKIE = '__Host-bo_sid'`, `LOGIN_COOKIE = '__Host-bo_login'`,
`sessionCookieOptions()` (`httpOnly`, `secure: true`, `sameSite: 'lax'`, `path: '/'`, sans `maxAge`).

`<A>/src/server/auth/access-token.ts` :
```ts
export type AccessResult = { ok: true; token: string; sessionId: string } | { ok: false; reason: 'NO_SESSION' | 'EXPIRED' };
export function getAccessToken(sessionId: string | undefined): Promise<AccessResult>;
```
Rafraîchit si le jeton expire dans moins de 30 s (un seul rafraîchissement en vol par session) ; échec du
rafraîchissement → session supprimée, `EXPIRED`.

`<A>/src/server/auth/return-to.ts` : `safeReturnTo(value: string | null, locale: 'fr' | 'en'): string` (chemin relatif
commençant par `/` et pas `//` ni `/\`, sinon `/${locale}`).

Routes (WP03) : `<A>/src/app/[locale]/login/route.ts` (GET), `<A>/src/app/auth/callback/route.ts` (GET),
`<A>/src/app/auth/logout/route.ts` (POST). Voir `contracts/session.md`.

Pour les pages : `<A>/src/server/auth/require-session.ts` : `hasSession(): Promise<boolean>` (lit le cookie et le
magasin, sans rafraîchir) — utilisé par le gabarit `(staff)` de WP05 pour rediriger vers la connexion.

## §3 Relais (WP04)

`<A>/src/server/bff/operations.ts` :
```ts
export interface BffOperation {
  method: 'GET' | 'POST';
  path: string;                       // chemin du contrat sans /v1, ex. '/operators/{operator_id}/events/{event_id}'
  pathParams: readonly string[];      // noms du contrat ; valeur UUID sauf exceptions listées
  enumParams?: Record<string, readonly string[]>;   // ex. party_kind
  query: readonly string[];           // paramètres de requête admis (les autres sont ignorés)
  idempotent?: true;                  // transmet Idempotency-Key (classifyAnomaly seulement)
  csv?: true;                         // peut rendre text/csv (format=csv ou exportAccounting)
}
export const BFF_OPERATIONS: Record<BffOperationId, BffOperation>;   // les 24 de contracts/bff-operations.md
export type BffOperationId = /* union des 24 */;
```
Route `<A>/src/app/api/bff/[operation]/route.ts` (`GET`, `POST`). Forme de l'appel, **identique pour tous les
écrans** :
- paramètres de chemin et de requête **dans la chaîne de requête**, sous leur nom du contrat :
  `GET /api/bff/getEvent?operator_id=…&event_id=…`, `GET /api/bff/listEventSales?event_id=…&cursor=…&limit=50` ;
- corps (POST) : le corps JSON du contrat, tel quel (`{ "reason": "…" }`, `{ "phone": "+221…" }`) ;
- en-têtes envoyés par le navigateur : `X-Requested-With: bo` (POST obligatoire), `Idempotency-Key` (classement),
  `Accept-Language` (langue de l'écran).
Réponses : celles de l'API, relayées (statut, `content-type`, `Retry-After`, `Content-Disposition`,
`X-Request-Id`, `X-Unmapped-Count`, corps ; aucun autre en-tête). Propres au
relais, toutes en `application/problem+json` : `404 {code:'NOT_FOUND'}` (opération hors liste), `400
{code:'VALIDATION_FAILED'}` (paramètre de chemin invalide), `401 {code:'SESSION_EXPIRED'}`, `403 {code:'FORBIDDEN'}`
(POST sans `X-Requested-With` ou `Origin` différente de `publicUrl`), `502 {code:'SERVICE_UNAVAILABLE'}` (API
injoignable).
`<A>/src/server/api-client.ts` : `callApi(op: BffOperation, args: { pathValues, query, body?, token, locale,
idempotencyKey?, requestId }): Promise<Response>` (fetch, délai 15 s).

## §4 Coquille (WP05)

Client du relais, `<A>/src/lib/api/bff-client.ts` (navigateur) :
```ts
export class ApiFailure extends Error {
  status: number; code: string; reason?: string; detail?: string;
  fieldErrors: Array<{ pointer: string; message: string }>;   // Problem.errors[] du contrat
  retryAfterSeconds?: number;
}
export function bffGet<T>(op: BffOperationId, params?: Record<string, string | number | undefined>): Promise<T>;
export function bffPost<T>(op: BffOperationId, params: Record<string, string> , body: unknown,
  opts?: { idempotencyKey?: string }): Promise<T>;
export function bffDownloadHref(op: BffOperationId, params: Record<string, string>): string; // lien GET (CSV)
```
axios, `withCredentials`, `X-Requested-With: bo`, `Accept-Language`. `401 SESSION_EXPIRED` → `window.location` vers
`/${locale}/login?returnTo=<chemin courant>` (pas d'exception remontée à l'écran). Erreurs de champ lues dans
`errors[]` du `problem+json` (`pointer` JSON Pointer, `message`), schéma `Problem` du contrat ; `violations` ignoré.

Types des réponses : `import type { components, operations } from '@cashless/contracts'` ; helper
`<A>/src/lib/api/types.ts` : `export type Ok<Op extends keyof operations> = …` (corps JSON de la réponse 200/201/202).

Profil et droits, `<A>/src/lib/staff/staff-context.tsx` (client) :
```ts
export function StaffProvider(props: { children: React.ReactNode }): JSX.Element;  // charge getStaffProfile (react-query)
export function useStaff(): { profile: components['schemas']['StaffProfile']; roles: ReadonlySet<string>;
  operatorId: string; can(op: OperationId): boolean; onForbidden(): void };  // onForbidden : analyse C2
```
`<A>/src/lib/roles.ts` : `canCall(roles: ReadonlySet<string>, op: OperationId): boolean` (intersection avec
`OPERATION_ROLES[op]`). Aucun filtrage par portée.

Langues, `<A>/src/lib/i18n/` :
```ts
export type Locale = 'fr' | 'en'; export const LOCALES: readonly Locale[];
export type Messages = { fr: Record<string, string>; en: Record<string, string> };
export function useLocale(): Locale;                         // depuis le segment [locale]
export function useT(messages: Messages): (key: string, vars?: Record<string, string | number>) => string;
export function useCommonT(): (key: string, vars?) => string; // textes communs (src/i18n/common.*.json)
```
Clé absente → la clé elle-même (et `console.warn` en développement). **Chaque écran** a ses textes à côté de lui :
`messages.fr.json` et `messages.en.json` dans son dossier de fonction `<A>/src/features/<zone>/`. Le test NFR-004
(`test/ui/i18n-keys.test.ts`, WP05) parcourt **tous** les `src/**/messages.fr.json` / `.en.json` et
`src/i18n/*.fr.json` / `.en.json` et échoue si les clés diffèrent. Textes communs (`src/i18n/common.*.json`) : menus,
boutons, états vides, erreurs génériques, langue, déconnexion.

Messages d'erreur : `<A>/src/lib/errors.ts` : `messageForFailure(f: ApiFailure, t): string` — clé
`errors.<code>` puis `errors.<code>.<reason>` si `reason`, sinon générique avec le code ; `RATE_LIMITED` utilise
`retryAfterSeconds`. Les clés `errors.*` sont dans `src/i18n/errors.fr.json` / `.en.json` (tous les `ProblemCode` du
contrat rencontrés par les 24 opérations + `SESSION_EXPIRED`).

Formats, `<A>/src/lib/format.ts` :
```ts
export function formatUv(minor: number, locale: Locale): string;            // « 1 500 UV »
export function formatMoney(minor: number, currency: string, locale: Locale): string; // XOF → « 1 500 FCFA »
export function formatDateTime(iso: string, timeZone: string | undefined, locale: Locale): string;
```
Unités mineures du contrat ; décimales selon la devise (XOF : 0).

Composants communs `<A>/src/components/` (WP05) : `PageHeader`, `DataTable<T>` (colonnes, lignes, état vide),
`LoadMore` (curseur : `hasMore`, `onLoadMore`, `loading`), `EmptyState`, `ErrorBanner` (`ApiFailure` → message,
bouton « réessayer »), `AccessDenied`, `NotFound`, `Money`, `Uv`, `DateTime`, `DownloadLink` (lien vers
`bffDownloadHref`), `RequireOperation` (`op` : affiche `AccessDenied` si `!can(op)`).
Pagination : hook `<A>/src/lib/api/use-cursor-list.ts` : `useCursorList<T>(op, params, { limit = 50 })` →
`{ items, hasMore, loadMore, loading, error, reload }` (react-query `useInfiniteQuery`, `next_cursor` rendu tel quel).

Gabarits (WP05) : `<A>/src/app/[locale]/layout.tsx` (fournisseurs : langue, react-query), `<A>/src/app/[locale]/(staff)/layout.tsx`
(serveur : `hasSession()` sinon redirection `/${locale}/login?returnTo=…` ; client : `StaffProvider`, menu, sélecteur
de langue, bouton de déconnexion = formulaire `POST /auth/logout`), `<A>/src/app/[locale]/(staff)/page.tsx` (tableau
de bord : liens des menus permis), `<A>/src/app/[locale]/no-access/page.tsx`, `<A>/src/middleware.ts`
(préfixe de langue manquant → `/fr…`, sauf `/api`, `/auth`, `/_next`).
Menus, `<A>/src/lib/nav.ts` : `NAV: Array<{ key; href(locale); op: OperationId; labelKey }>` :

| key | href | op |
|---|---|---|
| events | `/{l}/events` | `listEvents` |
| anomalies | `/{l}/anomalies` | `listAnomalies` |
| search | `/{l}/search` | `searchMedia` |
| devices | `/{l}/devices` | `listDevices` |
| phoneModels | `/{l}/phone-models` | `listPhoneModels` |
| approvals | `/{l}/approvals` | `listApprovalRequests` |

Ventes et finances s'ouvrent depuis un événement (liens de la fiche, chacun masqué selon son opération).
Personne sans rôle (`assignments` vide) ou `getStaffProfile` en 403 → `/{l}/no-access`.

## §5 Écrans (WP06, WP07, WP08)

Chaque écran : page mince dans `<A>/src/app/[locale]/(staff)/<route>/page.tsx` (`'use client'` ou serveur qui
rend un composant client) + composants et textes dans `<A>/src/features/<zone>/`. `operator_id` = `useStaff().operatorId`.

| Lot | Routes | Dossier de fonction |
|---|---|---|
| WP06 | `/{l}/events`, `/{l}/events/[eventId]`, `/{l}/sales?eventId=`, `/{l}/sales/[transactionId]`, `/{l}/anomalies` | `features/events`, `features/sales`, `features/anomalies` |
| WP07 | `/{l}/search`, `/{l}/devices`, `/{l}/devices/[deviceId]`, `/{l}/phone-models`, `/{l}/approvals`, `/{l}/approvals/[approvalRequestId]` | `features/search`, `features/devices`, `features/approvals` |
| WP08 | `/{l}/finance/[eventId]` (onglets `statement`, `balances`, `cash`, `payouts`, `reconciliation`, `export`, par `?tab=`), `/{l}/finance/[eventId]/cash/[cashSessionId]` | `features/finance` |

Liens croisés (chemins fixés ici, aucun import entre lots d'écrans) : fiche événement (WP06) → `/{l}/sales?eventId=…`
et `/{l}/finance/{eventId}` ; résultat de recherche (WP07) → `/{l}/search?walletId=…`.

## §6 Démonstration (WP02, WP09)

Royaume Keycloak (WP02) : `tools/keycloak/realm-cashless.json`, émetteur `http://localhost:8180/realms/cashless`.
Client `cashless-back-office` (confidentiel, flux standard seul, PKCE S256 exigé, redirection
`http://localhost:3100/auth/callback`, fin de session `http://localhost:3100/*`), secret de démo dans
`tools/keycloak/.env.example` (jamais en production). Mappeur d'audience `cashless-api`. Personnes (identifiants
`id` fixes, mots de passe de démo dans `tools/keycloak/README.md`) :

| Identifiant | `sub` (id Keycloak) | Rôles en base (`role_assignment`) |
|---|---|---|
| `orga.demo` | `5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0001` | `ORGANIZER_ADMIN` (portée organisateur de l'événement de démo A) |
| `presta.demo` | `5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0002` | `OPERATOR_ADMIN` (portée prestataire A) |
| `superviseur.demo` | `5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003` | `SUPERVISOR` (portée événement A) |
| `sansrole.demo` | `5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0004` | aucun |

`tools/demo-data/seed-staff.ts` : idempotent ; lit l'émetteur dans `OIDC_ISSUER` ; calcule prestataire, organisateur
et événement de démo A par `demoId('operator:A')`, `demoId('organizer:A')`, `demoId('event:A')` importés de
`seed-demo.ts` (qui ne lance rien à l'import : garde `require.main`), sans le modifier ; insère ou met à jour
`app_user(issuer, subject)` et `role_assignment`. Lancement : `npx tsx --tsconfig apps/api/tsconfig.json tools/demo-data/seed-staff.ts`.

Variables de démonstration du parcours Playwright (WP09) : `BO_E2E_BASE_URL`, `BO_E2E_PASSWORD_<IDENTIFIANT>` lus de
l'environnement, jamais écrits dans le dépôt.

## §7 Répartition des fichiers partagés

- `package.json` racine (workspaces), `package-lock.json` : WP01 seul. Un lot qui croirait devoir ajouter une
  dépendance s'arrête et le signale (C-002).
- `<A>/package.json` : WP01 (scripts compris ; `e2e` déjà déclaré).
- `src/i18n/common.*.json`, `src/i18n/errors.*.json` : WP05. Un écran qui a besoin d'un texte commun nouveau
  le met dans ses propres `messages.*.json`.
- `docs/` : WP09 seul (`docs/POINTS_OUVERTS.md`, `docs/08-pile-logicielle.md`, `docs/passation-bo/note-equipes.md`).
- `exports/cashless-api` : personne ne le modifie dans un lot ; le redéploiement de l'API partagée est fait par
  l'orchestrateur avec l'accord du porteur.

## §8 Écarts constatés à l'implémentation (font foi pour WP06 à WP09)

- **WP05 (`3e6df4bb`)** :
  - `BffOperationId` côté écrans : union de 24 noms dans `src/lib/api/types.ts` ; côté serveur, `src/server/bff/operations.ts`
    (WP04). WP09 ajoute un test d'égalité des deux listes.
  - `useStaff().operatorId` vaut `''` si `operator_id` est nul (plateforme) ; `useStaff().onForbidden()` (C2).
  - Composants : `DataTable` (`columns`, `rows`, `emptyKey`, `emptyText` prioritaire, `rowKey`), `EmptyState`
    (`text` ou `messageKey`), `ErrorBanner {error: unknown, onRetry?}`, `Money {minor, currency}`, `Uv {minor}`,
    `DateTime {iso, timeZone?}`.
  - Erreurs : pas de `UNAUTHORIZED` au contrat, la clé est `errors.UNAUTHENTICATED` ; `messageForFailure` essaie
    `errors.<code>.<reason>`, puis `errors.<code>`, puis le générique.
  - Tests d'écran : en tête du fichier, `jest.mock('next/navigation', () =>
    jest.requireActual('../support/navigation').navigationMock())` et `jest.mock('@/lib/api/bff-client')` ; puis
    `renderWithShell(ui, { locale, roles, … })` (rend aussi `queryClient`, `onForbidden`, `rerender`) ;
    `makeProfile`, `DEMO_OPERATOR_ID` dans `test/ui/support/render.tsx` (mode d'emploi en tête du fichier).
  - `<html lang>` posé côté client par `LocaleProvider`.
