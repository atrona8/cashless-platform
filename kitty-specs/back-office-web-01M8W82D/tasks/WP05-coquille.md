---
work_package_id: WP05
title: Coquille du personnel (client du relais, profil, menus, langues, erreurs, formats, composants communs)
dependencies: [WP01, WP03]
requirement_refs:
- FR-002
- FR-003
- FR-011
- FR-012
- FR-013
- NFR-004
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: 4465b69f816c7fdb45167687b8c35a4ffe4f6b71
created_at: '2026-12-02T23:03:05.656991+00:00'
subtasks: [T022, T023, T024, T025, T026, T027, T028]
phase: Phase 2 - Connexion, relais, coquille
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/lib/
create_intent:
- apps/back-office/src/lib/api/bff-client.ts
- apps/back-office/src/lib/api/types.ts
- apps/back-office/src/lib/api/use-cursor-list.ts
- apps/back-office/src/lib/i18n/index.tsx
- apps/back-office/src/lib/staff/staff-context.tsx
- apps/back-office/src/lib/errors.ts
- apps/back-office/src/lib/format.ts
- apps/back-office/src/lib/roles.ts
- apps/back-office/src/lib/nav.ts
- apps/back-office/src/i18n/common.fr.json
- apps/back-office/src/i18n/common.en.json
- apps/back-office/src/i18n/errors.fr.json
- apps/back-office/src/i18n/errors.en.json
- apps/back-office/src/middleware.ts
- apps/back-office/src/app/[locale]/layout.tsx
- apps/back-office/src/app/[locale]/no-access/page.tsx
- apps/back-office/src/app/[locale]/(staff)/layout.tsx
- apps/back-office/src/app/[locale]/(staff)/page.tsx
- apps/back-office/test/ui/support/render.tsx
- apps/back-office/test/ui/i18n-keys.test.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/lib/api/**
- apps/back-office/src/lib/i18n/**
- apps/back-office/src/lib/staff/**
- apps/back-office/src/lib/errors.ts
- apps/back-office/src/lib/format.ts
- apps/back-office/src/lib/roles.ts
- apps/back-office/src/lib/nav.ts
- apps/back-office/src/i18n/**
- apps/back-office/src/components/*.tsx
- apps/back-office/src/middleware.ts
- apps/back-office/src/app/[locale]/layout.tsx
- apps/back-office/src/app/[locale]/no-access/**
- apps/back-office/src/app/[locale]/(staff)/layout.tsx
- apps/back-office/src/app/[locale]/(staff)/page.tsx
- apps/back-office/src/app/[locale]/(staff)/shell/**
- apps/back-office/test/ui/support/**
- apps/back-office/test/ui/shell/**
- apps/back-office/test/ui/i18n-keys.test.ts
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP05 — Coquille du personnel

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §3 (forme des appels au relais), §4 (fait foi : tout ce que ce lot fournit) et §5 (routes des
  écrans, pour les menus et liens) ;
- `<M>/data-model.md` en entier ; `<M>/research.md` R-06, R-07, R-11 ;
- `<M>/spec.md` : US1, FR-002, FR-003, FR-011, FR-012, FR-013, NFR-004, cas limites ;
- `docs/DOSSIER-DESIGN-BACKOFFICE.md` : seulement la partie navigation et charte visuelle (`grep -n "^#"` pour s'y
  retrouver) ;
- contrat : schémas `StaffProfile`, `Problem`, `ProblemCode` (`packages/contracts/generated/openapi.ts`,
  `packages/contracts/generated/problem-codes.ts`).

## Objective

La coquille que voit toute personne connectée : menus selon ses rôles, langue FR/EN, messages d'erreur lisibles,
« aucun accès » pour une personne sans rôle ; et les briques communes que WP06 à WP08 utilisent (client du relais,
pagination par curseur, formats, composants). Ce lot ne dépend pas du relais réel (WP04) : il en suit l'interface.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP01 et WP03
  (analyse F1 : le gabarit importe `require-session`) :
  `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP05 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- **Signatures exactes d'interfaces §4** : WP06, WP07, WP08 démarrent dès ce lot fusionné et codent contre elles.
  Toute variation se signale dans la note et se reporte dans `interfaces.md` par l'orchestrateur.
- Le gabarit `(staff)` importe `hasSession()` de WP03 (`@/server/auth/require-session`), présent dans la lane
  (dépendance WP03). Les tests de la coquille le simulent (`jest.mock`).
- NFR-002 : `can(op)` sert à **masquer** ; aucune donnée n'est filtrée côté écran.
- Aucun texte en dur dans les composants : `useCommonT()` ou des clés passées en propriétés.

## Subtask T022 — Client du relais

- `src/lib/api/bff-client.ts` (interfaces §4) : instance axios `baseURL: '/api/bff'`, `withCredentials: true`,
  en-têtes `X-Requested-With: bo`, `Accept-Language` = langue courante (lue du chemin `location.pathname`).
  `bffGet(op, params)` → `GET /api/bff/${op}` avec `params` (valeurs `undefined` retirées). `bffPost` → `POST` avec
  `params` en requête, corps JSON, `Idempotency-Key` si fourni. `bffDownloadHref(op, params)` → chaîne
  `/api/bff/${op}?…` (lien direct ; le cookie suit, c'est un `GET`).
- Erreurs : réponse non 2xx → `ApiFailure` remplie depuis le corps `problem+json` (`code`, `detail`, `reason` de premier
  niveau, `errors[]` → `fieldErrors`) et `Retry-After` ; corps illisible → `code: 'UNKNOWN'`. `401` avec
  `code: 'SESSION_EXPIRED'` → `window.location.assign('/${locale}/login?returnTo=' + encodeURIComponent(pathname +
  search))` puis promesse jamais résolue (l'écran ne montre pas d'erreur). Erreur réseau → `ApiFailure` `status 0`,
  `code: 'NETWORK_ERROR'`.
- `src/lib/api/types.ts` : `Ok<Op>` = type du corps JSON de la première réponse 2xx de `operations[Op]` (types
  générés de `@cashless/contracts`), jamais recopié.

## Subtask T023 — Langues

- `src/lib/i18n/index.tsx` (interfaces §4) : `LocaleProvider` (reçoit la langue du segment `[locale]`), `useLocale`,
  `useT(messages)`, `useCommonT()`. Interpolation `{nom}`. Langue invalide dans l'URL → 404 (`notFound()` dans le
  gabarit `[locale]`).
- `src/i18n/common.{fr,en}.json` : menus (`nav.*` pour chaque entrée de `NAV`), actions (`actions.retry`,
  `actions.loadMore`, `actions.logout`, `actions.download`, `actions.back`, `actions.search`, `actions.cancel`,
  `actions.confirm`), états (`empty.default`, `loading`, `notFound`, `accessDenied`), « aucun accès » (titre et texte
  qui invite à contacter l'administrateur), sélecteur de langue, bannière « service indisponible », tableau de bord.
- `src/i18n/errors.{fr,en}.json` : une clé `errors.<code>` pour chaque `ProblemCode` que les 24 opérations peuvent
  rendre (au minimum : `VALIDATION_FAILED`, `NOT_FOUND`, `FORBIDDEN`, `UNAUTHORIZED`, `CONFLICT_STATE`,
  `RATE_LIMITED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR` — vérifie leurs noms exacts dans `problem-codes.ts`) ;
  plus `errors.SESSION_EXPIRED`, `errors.NETWORK_ERROR`, `errors.UNKNOWN`, `errors.generic` (« Erreur {code} ») et
  `errors.VALIDATION_FAILED.ANOMALY_KIND_NOT_CLASSIFIABLE`. Messages humains, sans jargon.
- `test/ui/i18n-keys.test.ts` (NFR-004) : parcourt `src/**/messages.fr.json` ↔ `messages.en.json` et
  `src/i18n/*.fr.json` ↔ `*.en.json` ; échoue si une paire manque, si les clés diffèrent, ou si une valeur est vide.
  Mutation : retirer une clé anglaise → échec.

## Subtask T024 — Formats et messages d'erreur

- `src/lib/format.ts` (interfaces §4) : `Intl.NumberFormat` (`fr-SN`/`en-GB` par exemple, espace insécable en
  français), XOF → suffixe « FCFA » (pas « F CFA » de `Intl` : remplacer proprement), `formatUv` → « {n} UV ».
  Décimales selon la devise (`Intl.NumberFormat(…,{style:'currency'}).resolvedOptions().maximumFractionDigits`),
  montant en unités mineures divisé en conséquence. `formatDateTime` : `Intl.DateTimeFormat` avec `timeZone` de
  l'événement ; sans fuseau, celui du navigateur et le suffixe du fuseau affiché.
- `src/lib/errors.ts` : `messageForFailure` (interfaces §4) ; `RATE_LIMITED` → « Trop de recherches, réessayez dans
  {s} s » avec `retryAfterSeconds`.
- Tests `test/ui/shell/format.test.ts`, `errors.test.ts` : 1500 XOF → « 1 500 FCFA » (fr, espace insécable toléré),
  « 1,500 FCFA » (en) ; une date UTC 23:30 le 03/12 affichée le 03/12 à Dakar (UTC+0) et le 04/12 à Paris ; code
  inconnu → message générique avec le code.

## Subtask T025 — Profil, droits, menus

- `src/lib/roles.ts`, `src/lib/staff/staff-context.tsx`, `src/lib/nav.ts` (interfaces §4). `StaffProvider` :
  `useQuery(['staff'], () => bffGet('getStaffProfile'))` ; pendant le chargement : `Spinner` ; `assignments` vide ou
  `403` → `router.replace('/{l}/no-access')` ; autre erreur → `ErrorBanner` avec « réessayer ».
- `useStaff().can(op)` = `canCall(roles, op)`.
- Rôles retirés en cours de session (cas limite de la spec, analyse C2) : `StaffProvider` expose
  `onForbidden()` ; `ErrorBanner` l'appelle sur tout `403` ; il invalide la requête `['staff']` ; si le profil
  rechargé a `assignments` vide ou rend `403` → `/{l}/no-access` ; sinon l'écran garde `AccessDenied`.
- Tableau de bord `(staff)/page.tsx` : nom affiché, rôles (libellés traduits `roles.<ROLE>` dans common), cartes des
  menus permis.

## Subtask T026 — Gabarits, `middleware`, « aucun accès »

- `src/middleware.ts` (interfaces §4) : chemin sans préfixe de langue (hors `/api`, `/auth`, `/_next`, fichiers
  statiques) → redirection 307 vers `/fr` + chemin. `matcher` explicite. Sur toute requête de page, pose l'en-tête
  de requête `x-pathname` = chemin + chaîne de requête (`NextResponse.next({ request: { headers } })`) : le gabarit
  `(staff)` s'en sert pour `returnTo` (FR-004, analyse F2).
- `src/app/[locale]/layout.tsx` : valide la langue, pose `lang` (`<html lang>` est dans le gabarit racine de WP01 :
  pose `document.documentElement.lang` côté client ou utilise un attribut `lang` sur le conteneur principal — choisis
  l'option qui ne modifie pas les fichiers de WP01 et dis-le), fournisseurs : `LocaleProvider`, `QueryClientProvider`
  (`retry: 1` sauf 4xx, `refetchOnWindowFocus: false`).
- `src/app/[locale]/(staff)/layout.tsx` : composant serveur, `await hasSession()` sinon
  `redirect('/${locale}/login?returnTo=' + chemin)` (chemin lu de l'en-tête `x-pathname` posé par le `middleware`, ou
  `/${locale}` à défaut) ; rend `StaffProvider` + la coquille (`(staff)/shell/` : barre latérale `NAV` filtrée par
  `can`, sélecteur FR/EN qui garde le chemin, nom de la personne, formulaire `POST /auth/logout` avec champ `locale`).
- `src/app/[locale]/no-access/page.tsx` : texte FR/EN, bouton de déconnexion, aucun menu métier.
- Bannière « service indisponible » : affichée par `ErrorBanner` quand `status` est 0, 502 ou 503, avec « réessayer ».

## Subtask T027 — Composants communs et `useCursorList`

- `src/components/*.tsx` (interfaces §4) : `PageHeader`, `DataTable<T>` (`columns: { key; header; cell(row) }[]`,
  `rows`, `emptyKey`), `LoadMore`, `EmptyState`, `ErrorBanner`, `AccessDenied`, `NotFound`, `Money`, `Uv`,
  `DateTime`, `DownloadLink`, `RequireOperation`. `ErrorBanner` : `404` → `NotFound`, `403` → `AccessDenied`.
- `src/lib/api/use-cursor-list.ts` : `useInfiniteQuery` ; `getNextPageParam` → `has_more ? next_cursor : undefined` ;
  `items` = concaténation des `data`. Changement de `params` → liste repartie de zéro (clé de requête).

## Subtask T028 — Aide de test et tests de la coquille

- `test/ui/support/render.tsx` : `renderWithShell(ui, { locale = 'fr', roles = [...], operatorId, profile })` :
  `LocaleProvider`, `QueryClientProvider` neuf (sans nouvel essai), `StaffProvider` de test qui fournit un profil
  donné sans appel réseau (exporte un `TestStaffProvider` depuis `staff-context.tsx` **ou** simule `bffGet` : choisis
  et documente en tête du fichier ; WP06 à WP08 l'utilisent tel quel). `jest.mock` de `next/navigation`
  (`useRouter`, `usePathname`, `useSearchParams`, `notFound`).
- `test/ui/shell/*.test.tsx` : menus d'une `ORGANIZER_ADMIN` (événements, anomalies, recherche présents ; modèles de
  téléphone présents car `x-roles` les admet : vérifie la carte) vs `SUPERVISOR` (pas d'anomalies, pas de
  terminaux) ; profil vide → redirection vers `no-access` ; profil en 403 → idem ; `bffGet` rend 401
  `SESSION_EXPIRED` → `location.assign` appelé avec `returnTo` ; un `403` d'écran avec profil rechargé vide →
  `no-access` ; `middleware` pose `x-pathname` (test unitaire du `middleware`) ; sélecteur de langue → même chemin en `/en` ;
  `ErrorBanner` en 502 → bannière et « réessayer » ; `useCursorList` : deux pages puis fin.

## Definition of Done

- Tests du lot verts (dont NFR-004) ; typecheck propre hormis, le cas échéant, l'import de `require-session` (note) ;
  eslint, prettier propres.
- `npm run dev` : `/fr` redirige vers la connexion sans session (si WP03 présent) ; sinon, preuve par les tests.

## Reviewer guidance

- Tente : un menu affiché à un rôle que `x-roles` n'admet pas ; une donnée filtrée côté écran ; un texte sans clé
  anglaise ; un `returnTo` construit avec l'URL complète (hôte) ; une boucle de redirection (`no-access` dans le
  groupe `(staff)`) ; un type de l'API recopié ; un appel direct à l'API (hors `/api/bff`).
