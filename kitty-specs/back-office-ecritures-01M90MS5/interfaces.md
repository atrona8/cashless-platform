# Interfaces entre lots — Back-office web, second lot

Fait foi entre les lots pour les noms, chemins, signatures et la répartition des fichiers. Une divergence se signale
dans la note du lot ; elle ne se tranche pas en silence. `<A>` = `apps/back-office`, `<M>` =
`kitty-specs/back-office-ecritures-01M90MS5`. Le code du premier lot (mission 14) reste la base : on l'étend, on ne le
réécrit pas.

## §1 Sessions en base (WP01)

### Configuration (`<A>/src/server/config.ts`, `BoConfig` étendu)

| Variable | Champ | Règle |
|---|---|---|
| `BO_SESSION_STORE` | `sessionStore: 'pg' \| 'memory'` | défaut `pg` ; `memory` **refusé en production** (`ConfigError`) |
| `BO_SESSION_DATABASE_URL` | `sessionDatabaseUrl?: string` | obligatoire si `pg` ; URL `postgres://` du rôle `cashless_bo_app` |
| `BO_SESSION_KEYS` | `sessionKeys: SessionKey[]` | `k1:<base64 32 octets>[,k2:…]` ; la première chiffre, toutes déchiffrent ; obligatoire si `pg` ; clé de démo `k0:` refusée en production |
| `BO_SESSION_IDLE_MINUTES` | `sessionIdleMinutes` | inchangé (5 à 240, défaut 30) |
| — | `sessionAbsoluteHours = 12` | constante exportée `SESSION_ABSOLUTE_HOURS = 12`, non configurable |
| `BO_TRUSTED_PROXY_HOPS` | `trustedProxyHops: number` | entier 0 à 5, défaut 0 (WP02 le lit) |
| `BO_REAUTH_MAX_AGE_SECONDS` | — | **n'existe pas** : constante `REAUTH_MAX_AGE_SECONDS = 300` (WP02) |

`SessionKey = { id: string; key: Buffer }`. Les tests posent `BO_SESSION_STORE=memory` (Jest) ; aucun test ne
démarre une base sauf ceux de `test/server/session/pg-store.test.ts`, sautés sans `BO_SESSION_TEST_DATABASE_URL`.

### Magasin (`<A>/src/server/session/store.ts`)

```ts
export interface StaffSession {
  id: string;               // identifiant du cookie (en clair en mémoire seulement ; haché en base)
  subject: string;
  createdAt: number;        // ms epoch ; durée absolue 12 h
  lastSeenAt: number;       // inactivité
  authTime: number;         // ms epoch ; auth_time du dernier jeton d'identité (nouveau)
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken?: string;
  idToken?: string;
}
export interface SessionStore {               // tout devient asynchrone
  create(data: Omit<StaffSession, 'id' | 'createdAt' | 'lastSeenAt'>): Promise<StaffSession>;
  get(id: string): Promise<StaffSession | undefined>;   // touche lastSeenAt ; supprime si morte (inactivité OU 12 h)
  update(id: string, patch: Partial<Omit<StaffSession, 'id' | 'createdAt' | 'subject'>>): Promise<void>;
  delete(id: string): Promise<void>;
}
export function getSessionStore(): SessionStore;            // choisit pg ou memory selon la configuration
export function isSessionAlive(s: Pick<StaffSession,'createdAt'|'lastSeenAt'>, now: number, idleMinutes: number): boolean;
```

- `memory-store.ts` : `createMemorySessionStore(opts)` (ex-`createSessionStore`, mêmes règles + 12 h).
- `pg-store.ts` : `createPgSessionStore({ pool, keys, idleMinutes, now? })`. Une requête par appel ; `get` fait
  `UPDATE … SET last_seen_at = now() WHERE id_hash = $1 RETURNING …` puis vérifie la durée de vie ; purge bornée
  (500 lignes) à chaque `create`.
- `crypto.ts` : `sealTokens(payload: object, aad: Buffer, key: SessionKey): Buffer` et
  `openTokens(blob: Buffer, keyId: string, aad: Buffer, keys: SessionKey[]): object` (AES-256-GCM, IV 12 octets,
  format `iv | tag | chiffré`) ; `hashId(id: string): Buffer` (SHA-256). Échec de déchiffrement → session supprimée,
  jamais d'exception vers l'appelant.
- `pool.ts` : `getSessionPool(): pg.Pool` (max 10, `statement_timeout` 5 s, `application_name=cashless-back-office`).

### Base (`<A>/db/`)

- `db/migrations/001_sessions.sql` : tables `staff_session`, `pending_login` de `<M>/data-model.md` ; aucune
  mention de rôle.
- `db/grants.sql` : `GRANT CONNECT … TO cashless_bo_app ; GRANT SELECT, INSERT, UPDATE, DELETE ON staff_session,
  pending_login TO cashless_bo_app ; REVOKE ALL … FROM PUBLIC`.
- `scripts/db-create.mjs` (`npm run db:create`) : crée en local la base `cashless_bo` et le rôle `cashless_bo_app`
  (mot de passe `BO_SESSION_DB_PASSWORD`, défaut local `cashless_bo_app_local`) ; refuse si `BO_ENV=production`.
- `scripts/db-migrate.mjs` (`npm run db:migrate`) : applique les migrations dans l'ordre (table de suivi
  `bo_schema_migrations`) puis `grants.sql`, avec `BO_SESSION_DATABASE_OWNER_URL`.

### Appelants rendus asynchrones (WP01 les met à jour, modifications minimales)

`server/auth/access-token.ts`, `server/auth/require-session.ts`, `app/auth/logout/route.ts`,
`app/auth/callback/route.ts` (seulement les `await` ; le reste du fichier appartient à WP02),
`app/api/bff/[operation]/route.ts` (seulement les `await` ; le reste appartient à WP04).
WP01 pose aussi, dans `app/auth/callback/route.ts`, `authTime: Date.now()` provisoire à la création de la session
(WP02 le remplace par `auth_time` du jeton), et ajoute les `await` minimaux dans les tests existants qui appellent le
magasin (`test/server/auth/**`, `test/server/bff/**`). Jest pose `BO_SESSION_STORE=memory` par
`<A>/test/setup-env.cjs` (`setupFiles` de `jest.config.cjs`, possédés par WP01).

## §2 Connexion, plafond, réauthentification (WP02)

- `server/auth/client-ip.ts` : `clientIp(request: Request, hops: number): string` — socket (`x-real-ip` de Next en
  local ou adresse fournie par l'en-tête de la plateforme), sinon `X-Forwarded-For` lu à `hops` sauts depuis la
  droite ; `hops = 0` : l'en-tête est ignoré ; adresse illisible → `'unknown'` (compte comme une adresse).
- `server/auth/pending-login.ts` : `PendingLoginStore` asynchrone, en base (`pending_login`) ou en mémoire selon
  `sessionStore` :
  ```ts
  type PendingPurpose = 'login' | 'reauth';
  // champs du premier lot gardés (state, nonce, codeVerifier, returnTo, locale, createdAt) ; ajoutés : purpose, sessionId
  interface PendingLogin { state: string; nonce: string; codeVerifier: string; returnTo: string; locale: 'fr' | 'en'; purpose: PendingPurpose; sessionId?: string; createdAt: number }
  interface PendingLoginStore {
    put(p: PendingLogin, ip: string): Promise<'ok' | 'limit'>;   // 'limit' si 20 vivantes pour ip ; aucune éviction
    take(state: string): Promise<PendingLogin | undefined>;     // usage unique, 10 min
  }
  export const PENDING_PER_IP = 20; export const PENDING_TTL_MS = 600_000;
  ```
- `app/[locale]/login/route.ts` : `put(…, clientIp(…))` ; `'limit'` → `429` (page simple, `Retry-After: 600`).
- `app/auth/reauth/route.ts` (`GET`) : session valide exigée (sinon `401`) ; `put` avec `purpose: 'reauth'` et
  `sessionId` ; redirection vers l'autorisation avec `prompt=login`, `max_age=300`, PKCE S256, `nonce`. `returnTo`
  fixe : `/auth/reauth/done`.
- `app/auth/reauth/done/route.ts` (`GET`) : page HTML minimale (nonce CSP) qui fait
  `window.opener?.postMessage({ type: 'bo-reauth-done' }, location.origin); window.close();`.
- `app/auth/callback/route.ts` : pour `purpose = 'login'`, comportement actuel + `authTime` = `auth_time` du jeton
  d'identité (absent → maintenant, la connexion vient d'avoir lieu). Pour `purpose = 'reauth'` : `auth_time`
  **obligatoire** et `now − auth_time ≤ 300 s`, sinon refus (page d'erreur, session inchangée) ; `sub` différent de
  celui de la session → `delete` de la session, page « session fermée » ; sinon `update(sessionId, { accessToken,
  accessTokenExpiresAt, refreshToken, idToken, authTime })` puis redirection vers `/auth/reauth/done`.
- `server/auth/reauth.ts` : `export const REAUTH_MAX_AGE_SECONDS = 300; export function isRecentAuth(authTime:
  number, now: number): boolean`.

## §3 CSP (WP03)

- `<A>/src/middleware.ts` : nonce base64 de 16 octets par requête, en-tête `Content-Security-Policy` de
  `<M>/contracts/session.md` (§ CSP) ; `x-nonce` transmis en en-tête de requête aux composants serveur ; exclut
  `_next/static`, `_next/image`, `favicon.ico`.
- `server/security/csp.ts` : `buildCsp(nonce: string, env: BoConfig['env']): string` (pur, testé) ;
  `'unsafe-eval'` seulement si `env !== 'production'`.
- `app/layout.tsx` : lit `headers().get('x-nonce')` et le passe aux `<Script>`/`<style>` éventuels ; la page
  `reauth/done` (WP02) lit aussi `x-nonce`.
- `next.config.ts` : l'en-tête CSP statique du premier lot est **retiré** (remplacé par le middleware) ; les autres
  en-têtes restent.

## §4 Relais et écritures côté client (WP04)

- `server/bff/operations.ts` : `BffOperation` gagne `write?: true` (garde de réauthentification) et `body?: 'json' |
  'csv' | 'none'` (défaut `json` pour POST). Toute opération `POST` de la liste a `idempotent: true` et `write: true`,
  sauf `searchCustomerByPhone` (lecture par POST, inchangée). Liste exacte : les 24 du premier lot + les 27 de
  `<M>/contracts/bff-operations.md` (test d'égalité).
- `server/bff/write-guard.ts` : `checkWrite(session: StaffSession, now: number): { ok: true } | { ok: false; code:
  'REAUTH_REQUIRED' }` (utilise `isRecentAuth`).
- Relais : ordre des contrôles pour une écriture : opération connue → méthode → session → **réauthentification
  récente** → clé d'idempotence → corps (JSON ≤ 16 Kio, CSV ≤ 1 Mio, `content-type: text/csv`) → appel API.
  `401 REAUTH_REQUIRED` : problème JSON `{ status: 401, code: 'REAUTH_REQUIRED' }`, sans appel à l'API.
- `<A>/src/lib/api/types.ts` : `BffOperationId` étendu aux 51 opérations.
- `<A>/src/lib/api/bff-client.ts` : `bffPost` accepte `opts.csv?: string` (corps texte) ; une `ApiFailure` de code
  `REAUTH_REQUIRED` est levée telle quelle.
- `<A>/src/lib/api/use-write.ts` (nouveau, client) :
  ```ts
  export function newIdempotencyKey(): string;    // déplacée depuis classify-dialog (même code)
  export interface WriteState { pending: boolean; failure: ApiFailure | null; needsReauth: boolean }
  export function useWrite<T>(run: (idempotencyKey: string) => Promise<T>): {
    state: WriteState;
    submit(): Promise<T | undefined>;   // clé créée au montage et gardée ; REAUTH_REQUIRED → ouvre la fenêtre
    reauthenticate(): void;             // ouvre /auth/reauth (window.open sur le geste), attend 'bo-reauth-done', relance submit
  };
  ```
  Écoute `message` de la même origine seulement ; fenêtre bloquée → `needsReauth = true` et bouton « Se
  réauthentifier » (composant `<ReauthPrompt />` dans `<A>/src/components/reauth-prompt.tsx`).
- `<A>/src/components/write-dialog.tsx` (nouveau) : dialogue générique (titre, résumé, champ motif ou note optionnel
  et obligatoire selon la prop, bouton de confirmation `destructive` possible, erreurs par champ, `ReauthPrompt`).
  Les lots de fonctionnalités l'utilisent ; `classify-dialog.tsx` passe à `useWrite` (même comportement).
- Messages communs (`<A>/src/i18n/common.*.json`) : clés `write.*` (confirmer, annuler, motif, note obligatoire,
  réauthentification) et libellés des menus nouveaux `nav.media`, `nav.config`, `nav.psp` ajoutés par WP04 (WP12 ne
  fait que les utiliser dans `nav.ts`).

## §5 Lots de fonctionnalités (WP05 à WP11)

Chaque lot : écran ou panneau d'action, messages FR et EN propres (`src/features/<f>/messages.*.json`), tests UI
(`test/ui/<f>/**`), actions masquées selon `canCall(roles, op)` (`src/lib/roles.ts`), écritures par `useWrite` et
`WriteDialog`. Aucun lot n'ajoute d'opération au relais (WP04 les a toutes). Nouvelles pages :

| Lot | Pages (sous `src/app/[locale]/(staff)/`) | Fonctionnalité |
|---|---|---|
| WP05 | `approvals/[approvalRequestId]` (existante) | décision (approuver, refuser + note) ; jamais à l'auteur (`requested_by` = `sub` du profil) |
| WP06 | `devices/[deviceId]` (existante) | suspendre, réactiver, révoquer |
| WP07 | `media`, `media/[mediaId]` | liste et fiche des bracelets, quatre actions |
| WP08 | `search` (existante, vue portefeuille) | identifier, révoquer une identification |
| WP09 | `config`, `config/[level]` (`platform`, `operator`, `organizer/[organizerId]`) | table préremplie, aperçu, publication |
| WP10 | `psp`, `psp/[organizerId]`, `psp/config/[pspConfigId]` | liste, brouillon, demande de changement |
| WP11 | `finance/…` (existante, onglet rapprochement) | import du relevé, lignes, rattachement |

## §6 Répartition des fichiers

| Lot | Fichiers possédés |
|---|---|
| WP01 | `<A>/jest.config.cjs`, `<A>/test/setup-env.cjs`, `<A>/src/server/session/**`, `<A>/db/**`, `<A>/scripts/db-*.mjs`, `<A>/src/server/config.ts`, `<A>/src/server/auth/access-token.ts`, `<A>/src/server/auth/require-session.ts`, `<A>/src/app/auth/logout/**`, `<A>/package.json`, `package-lock.json`, `<A>/test/server/session/**`, `<A>/test/server/config/**`, `.github/workflows/ledger-tests.yml` (variable de test de la base des sessions seulement) |
| WP02 | `<A>/src/server/auth/pending-login.ts`, `<A>/src/server/auth/client-ip.ts`, `<A>/src/server/auth/reauth.ts`, `<A>/src/server/auth/oidc.ts`, `<A>/src/app/auth/callback/**`, `<A>/src/app/auth/reauth/**`, `<A>/src/app/[locale]/login/**`, `<A>/test/server/auth/**` |
| WP03 | `<A>/src/middleware.ts`, `<A>/src/server/security/**`, `<A>/next.config.ts`, `<A>/src/app/layout.tsx`, `<A>/test/server/security/**`, `<A>/test/server/socle/headers.test.ts` |
| WP04 | `<A>/src/server/bff/**`, `<A>/src/app/api/bff/**`, `<A>/src/lib/api/**`, `<A>/src/components/write-dialog.tsx`, `<A>/src/components/reauth-prompt.tsx`, `<A>/src/i18n/**`, `<A>/src/features/anomalies/**`, `<A>/test/server/bff/**`, `<A>/test/ui/socle/**`, `<A>/test/ui/anomalies/**` |
| WP05 | `<A>/src/features/approvals/**`, `<A>/src/app/[locale]/(staff)/approvals/**`, `<A>/test/ui/approvals/**` |
| WP06 | `<A>/src/features/devices/**`, `<A>/src/app/[locale]/(staff)/devices/**`, `<A>/test/ui/devices/**` |
| WP07 | `<A>/src/features/media/**`, `<A>/src/app/[locale]/(staff)/media/**`, `<A>/test/ui/media/**` |
| WP08 | `<A>/src/features/search/**`, `<A>/src/features/kyc/**`, `<A>/src/app/[locale]/(staff)/search/**`, `<A>/test/ui/search/**`, `<A>/test/ui/kyc/**` |
| WP09 | `<A>/src/features/config/**`, `<A>/src/app/[locale]/(staff)/config/**`, `<A>/test/ui/config/**` |
| WP10 | `<A>/src/features/psp/**`, `<A>/src/app/[locale]/(staff)/psp/**`, `<A>/test/ui/psp/**` |
| WP11 | `<A>/src/features/finance/**`, `<A>/src/app/[locale]/(staff)/finance/**`, `<A>/test/ui/finance/**` |
| WP12 | `<A>/src/lib/nav.ts`, `<A>/src/app/[locale]/(staff)/shell/**`, `<A>/e2e/**`, `<A>/test/ui/shell/**`, `tools/keycloak/**` (si un réglage de royaume manque), `docs/passation-bo14b/note-equipes.md` (la fiche commune et les scripts appartiennent à l'orchestrateur) |
| WP13 | `docs/DECISIONS_ADR.md`, `docs/POINTS_OUVERTS.md`, `docs/08-pile-logicielle.md` (planning_artifact) |

Les modifications hors liste déclarées en §1 (« appelants rendus asynchrones ») sont permises à WP01 et consignées dans
sa note ; toute autre se signale.
