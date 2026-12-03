---
work_package_id: WP04
title: Relais vers l'API (liste fermée de 24 opérations)
dependencies: [WP03]
requirement_refs:
- NFR-001
- NFR-002
- FR-011
- C-001
- C-005
planning_base_branch: feat/back-office-web
merge_target_branch: feat/back-office-web
branch_strategy: Planning artifacts for this mission were generated on feat/back-office-web. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into feat/back-office-web unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-back-office-web-01M8W82D
base_commit: ce53584e219dab8e829a5ef32076f1d9f3cecfc1
created_at: '2026-12-02T23:02:10.424770+00:00'
subtasks: [T017, T018, T019, T020, T021]
phase: Phase 2 - Connexion, relais, coquille
agent: claude
history:
- timestamp: '2026-12-02T21:30:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: implementer-ivan
authoritative_surface: apps/back-office/src/server/bff/
create_intent:
- apps/back-office/src/server/bff/operations.ts
- apps/back-office/src/server/bff/validate.ts
- apps/back-office/src/server/bff/log.ts
- apps/back-office/src/server/api-client.ts
- apps/back-office/src/app/api/bff/[operation]/route.ts
execution_mode: code_change
model: sonnet
owned_files:
- apps/back-office/src/server/bff/**
- apps/back-office/src/server/api-client.ts
- apps/back-office/src/app/api/bff/**
- apps/back-office/test/server/bff/**
role: implementer
tags: []
tracker_refs: []
---

# Work Package Prompt: WP04 — Relais vers l'API

## ⚡ Do This First: Load Agent Profile

Charge le profil : `/ad-hoc-profile-load implementer-ivan` (Profile : implementer-ivan / Role : implementer /
Agent : claude). Lis ensuite la fiche commune `docs/passation-bo/fiche-implementation.md`, ce prompt, puis seulement :

- `<M>/interfaces.md` §2 (`getAccessToken`, `getBoConfig`) et §3 (fait foi : forme de l'appel, réponses propres) ;
- `<M>/contracts/bff-operations.md` en entier (liste et règles du relais) ; `<M>/research.md` R-05 ;
- `<M>/spec.md` : NFR-001, NFR-002, FR-011, C-001 ;
- `packages/contracts/openapi.yaml` : seulement les 24 opérations listées (méthode, chemin, paramètres), à retrouver
  par `grep -n "operationId: <nom>"`.

## Objective

`/api/bff/{operationId}` relaie vers `${apiBaseUrl}` **les 24 opérations de la liste, et seulement elles**, en
ajoutant le jeton de la session. Le relais ne juge d'aucun droit (l'API juge, NFR-002) ; il ferme la surface
(R-05, renforcement consigné). **Lot de sécurité** : chaque contrôle a son test et sa mutation.

## Branch Strategy

- Planification et fusion : `feat/back-office-web`. Worktree alloué par lane (`lanes.json`). Dépend de WP03 (et donc
  WP01) : `bash <R>/docs/passation-bo/scripts/merge-deps.sh <lettre>` puis `npm ci --prefer-offline` dans la lane.
- Commande : `LC_ALL=C LANG=C spec-kitty agent action implement WP04 --agent claude --mission back-office-web-01M8W82D`.

## Périmètre et arbitrages

- Fichiers à faire relire par une personne : `src/app/api/bff/**`, `src/server/bff/**`, `src/server/api-client.ts`
  (en-tête de deux lignes dans chacun).
- Une opération manquante pour un écran se signale à l'orchestrateur ; elle ne s'ajoute pas ici sans mise à jour de
  `contracts/bff-operations.md` (validée par le porteur si elle écrit).
- Les paramètres de requête non listés pour l'opération sont **ignorés** (pas transmis), pas refusés.
- `getCashSession` admet `DEVICE` dans `x-roles` : sans effet ici (le relais n'envoie que des jetons du personnel).

## Subtask T017 — Registre des opérations et cohérence avec le contrat

- `src/server/bff/operations.ts` (interfaces §3). Les 24 entrées, relevées du contrat le 02/12/2026 :

| operationId | Méthode | Chemin | Paramètres de chemin | Requête admise |
|---|---|---|---|---|
| getStaffProfile | GET | `/staff/me` | — | — |
| listEvents | GET | `/operators/{operator_id}/events` | operator_id | organizer_id, status, cursor, limit |
| getEvent | GET | `/operators/{operator_id}/events/{event_id}` | operator_id, event_id | — |
| getResolvedEventConfig | GET | `…/events/{event_id}/config` | operator_id, event_id | at, participation_id |
| listEventSales | GET | `/events/{event_id}/sales` | event_id | cursor, limit, pos_id, merchant_id, vendor_id, from, to, status |
| getSale | GET | `/sales/{transaction_id}` | transaction_id | — |
| listAnomalies | GET | `/anomalies` | — | cursor, limit, event_id, kind, status, from, to |
| classifyAnomaly | POST | `/anomalies/{anomaly_id}/classification` | anomaly_id | — (idempotent) |
| searchMedia | GET | `/search/media` | — | nfc_uid, printed_code |
| getWalletOverview | GET | `/search/wallets/{wallet_id}` | wallet_id | — |
| searchCustomerByPhone | POST | `/search/customers` | — | — |
| listDevices | GET | `/devices` | — | cursor, limit, event_id, pos_id, status, app_mode |
| getDevice | GET | `/devices/{device_id}` | device_id | — |
| listPhoneModels | GET | `/phone-models` | — | cursor, limit |
| listApprovalRequests | GET | `/approval-requests` | — | status, action, cursor, limit |
| getApprovalRequest | GET | `/approval-requests/{approval_request_id}` | approval_request_id | — |
| getPartyStatement | GET | `…/events/{event_id}/statements/{party_kind}` | operator_id, event_id, party_kind (enum) | party_id, format, cursor, limit (csv) |
| getEventRemainingBalances | GET | `…/events/{event_id}/remaining-balances` | operator_id, event_id | format (csv) |
| listCashSessions | GET | `/events/{event_id}/cash-sessions` | event_id | status, cursor, limit |
| getCashSession | GET | `/cash-sessions/{cash_session_id}` | cash_session_id | — |
| listPayoutEntitlements | GET | `/ledgers/{ledger_id}/payout-entitlements` | ledger_id | cursor, limit |
| listPayouts | GET | `/ledgers/{ledger_id}/payouts` | ledger_id | status, approval_request_id, cursor, limit |
| getLedgerReconciliation | GET | `/ledgers/{ledger_id}/reconciliation` | ledger_id | — |
| exportAccounting | GET | `/operators/{operator_id}/accounting-exports` | operator_id | entity, from, to (csv) |

  (`…` = `/operators/{operator_id}`). Tous les paramètres de chemin sont des UUID, sauf `party_kind`
  (`MERCHANT|ORGANIZER|OPERATOR|PLATFORM`).
- `test/server/bff/operations-contract.test.ts` : lit `packages/contracts/openapi.yaml` (paquet `yaml`) et vérifie,
  pour chaque entrée, que l'`operationId` existe avec la même méthode et le même chemin, que les paramètres de chemin
  et les énumérations correspondent, et que chaque nom de requête admis existe au contrat. Vérifie aussi que le
  registre a exactement 24 entrées et qu'aucune n'est une écriture sauf `classifyAnomaly` et `searchCustomerByPhone`
  (POST de lecture). Ce test est la garde de C-001.

## Subtask T018 — `callApi`

- `src/server/api-client.ts` (interfaces §3) : construit l'URL `${apiBaseUrl}${path}` en remplaçant chaque
  `{param}` par `encodeURIComponent(valeur validée)` ; ajoute la requête admise (`URLSearchParams`) ; en-têtes
  `Authorization: Bearer`, `Accept: application/json, application/problem+json, text/csv`, `Accept-Language`,
  `X-Request-Id` (UUID neuf, ou celui reçu s'il est un UUID valide), `Idempotency-Key` si `op.idempotent` et fourni,
  `Content-Type: application/json` si corps. `fetch` avec `AbortSignal.timeout(15000)`, `redirect: 'manual'`
  (une redirection de l'API n'est jamais suivie : rendue en 502). Erreur réseau ou délai → `ApiUnavailableError`.

## Subtask T019 — Route du relais

- `src/app/api/bff/[operation]/route.ts` : `export async function GET/POST(req, { params })` (`params` asynchrone en
  Next 15). `export const dynamic = 'force-dynamic'`.
- Étapes, dans cet ordre :
  1. opération inconnue ou méthode différente du registre → `404 NOT_FOUND` (problem+json), **sans** lire la session
     ni appeler l'API ;
  2. POST : protections de T020 → `403 FORBIDDEN` ;
  3. paramètres de chemin (`src/server/bff/validate.ts`) : présents, UUID (regex stricte, minuscules ou majuscules
     admises) ou valeur de l'énumération, sinon `400 VALIDATION_FAILED` ; requête filtrée aux noms admis ; corps POST :
     JSON objet, ≤ 16 Ko, sinon `400` ; `Idempotency-Key` (classifyAnomaly) : présent et ≤ 255 caractères, sinon `400` ;
  4. `getAccessToken(cookie)` → `{ ok:false }` : `401 SESSION_EXPIRED` ;
  5. `callApi` ; `ApiUnavailableError` → `502 SERVICE_UNAVAILABLE`.
- Réponse : statut de l'API ; corps relayé en flux (`new Response(upstream.body, …)`) ; en-têtes copiés **seulement**
  `content-type`, `retry-after`, `content-disposition`, `x-request-id`, `x-unmapped-count`
  (export comptable) ; ajoute `Cache-Control: no-store`. Aucun
  autre en-tête de l'API (pas de `set-cookie`). Un `401` de l'API (jeton refusé) → session supprimée et `401
  SESSION_EXPIRED` (l'écran renvoie à la connexion).
- Corps des réponses propres : problem+json minimal (`type`, `title`, `status`, `code`, `request_id`), codes
  d'interfaces §3.

## Subtask T020 — Protections des écritures et journal

- `POST` exige `X-Requested-With: bo` **et** un en-tête `Origin` égal à l'origine de `publicUrl` (comparaison exacte
  de `new URL(publicUrl).origin`) ; à défaut d'`Origin`, refuser (pas de repli sur `Referer`). `GET` n'écrit jamais
  (pas de contrôle d'origine, cookie `SameSite=Lax`).
- `src/server/bff/log.ts` : une ligne JSON par appel sur `stdout` : `operationId`, `status`, `durationMs`,
  `requestId`, `sub` (de la session). **Jamais** : jeton, corps, chaîne de requête, paramètres (même pas
  pour les recherches ; le numéro de téléphone est dans le corps de `searchCustomerByPhone` et ne doit apparaître
  nulle part).

## Subtask T021 — Tests et mutations

- `test/server/bff/route.test.ts` : `jest.mock('@/server/auth/access-token')`, `global.fetch` simulé, configuration
  par variables d'environnement de test. Cas minimum :
  - opération inconnue → 404, `fetch` et `getAccessToken` non appelés ; `GET` sur `classifyAnomaly` → 404 ;
  - `event_id=../../staff/me`, `%2F`, chaîne vide, UUID mal formé → 400, `fetch` non appelé ;
  - `party_kind=CUSTOMER` → 400 ;
  - paramètre de requête non listé (`?admin=1`) → absent de l'URL appelée ;
  - sans session → 401 `SESSION_EXPIRED` ; l'API rend 401 → 401 `SESSION_EXPIRED` et session supprimée ;
  - succès : URL exacte (`…/v1/operators/<uuid>/events?limit=50`), en-tête `Authorization: Bearer <jeton>`, et la
    réponse au navigateur ne contient **pas** le jeton (en-têtes et corps) ;
  - `problem+json` 403/404/409/422/429 relayé avec statut, corps et `Retry-After` ;
  - CSV (`format=csv`) : `content-type` et `content-disposition` relayés ;
  - POST sans `X-Requested-With` → 403 ; `Origin` étranger → 403 ; sans `Origin` → 403 ; avec les deux → transmis ;
  - classifyAnomaly sans `Idempotency-Key` → 400 ; avec → en-tête transmis ;
  - `fetch` qui lève ou dépasse le délai → 502 ;
  - réponse 302 de l'API → 502 ;
  - journal : capture de `console`/`stdout`, aucun numéro de téléphone ni jeton dans la sortie pour un
    `searchCustomerByPhone`.
- Mutations (note du lot) : registre ouvert (opération inconnue relayée) ; validation UUID retirée ; contrôle
  d'`Origin` retiré ; copie de tous les en-têtes de l'API ; journal du corps. Chacune fait échouer un test.

## Definition of Done

- Tests du lot verts ; `operations-contract.test.ts` vert ; mutations listées ; typecheck, eslint, prettier propres.
- Si WP02 et une API locale sont disponibles : un appel réel `GET /api/bff/getStaffProfile` après connexion rend le
  profil (preuve dans la note) ; sinon WP09 le fera.

## Risks

- `params` et `cookies()` asynchrones en Next 15.
- Corps relayé en flux : ne pas lire deux fois le corps de l'API.

## Reviewer guidance

- Tente : traversée de chemin par un paramètre ; opération hors liste ; méthode croisée ; injection d'en-tête par
  `Idempotency-Key` (retour chariot) ; `Set-Cookie` de l'API relayé ; redirection suivie ; jeton dans une réponse ou
  un journal ; numéro de téléphone journalisé ; POST accepté sans `Origin`.
