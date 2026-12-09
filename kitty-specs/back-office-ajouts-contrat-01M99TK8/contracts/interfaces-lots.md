# Interfaces entre lots — 14h (fixées au /spec-kitty.tasks, 08/12/2026)

Source unique des noms, formes et règles partagées par les lots. Un lot qui croit devoir s'en écarter l'écrit dans
son rapport, sans le coder (règle 1 de `CLAUDE.md` si l'écart touche un droit).

## 1. Contrat (`packages/contracts/openapi.yaml`, WP01)

Pagination commune : paramètres `#/components/parameters/Cursor`, `Limit` (défaut 50, max 200, comme les voisins) ;
page `{data: T[], has_more: boolean, next_cursor?: string|null}` sur le modèle de `VendorPage`. Paramètres
communs `RequestId`, `AcceptLanguage` comme les opérations voisines. Tous en `x-process: public`.

| operationId | Chemin | x-roles | Paramètres | Réponse 200 | Autres réponses |
|---|---|---|---|---|---|
| `listMerchantEvents` | `GET /merchants/{merchant_id}/events` | `[MERCHANT_ADMIN]` | `VendorMerchantId`, `Cursor`, `Limit`, `status` (`EventStatus`, facultatif) | `MerchantEventPage` | 400, 401, 403, 404, 422 (curseur) |
| `listEventBlockedVendors` | `GET /events/{event_id}/blocked-vendors` | `[OPERATOR_ADMIN, SUPERVISOR]` | `EventPathId`, `Cursor`, `Limit` | `BlockedVendorPage` | 400, 401, 403, 404, 422 |
| `listAuditEvents` | `GET /audit-events` | `[PLATFORM_ADMIN, OPERATOR_ADMIN]` | `Cursor`, `Limit`, `from`, `to` (date-time, UTC, `from` inclus, `to` exclu), `actor_id` (uuid), `action` (texte ≤ 64), `object_type` (texte ≤ 64), `object_id` (texte ≤ 128) | `AuditEventPage` | 400, 401, 403, 422 |
| `getPlatformIdentitySettings` | `GET /platform/identity-settings` | `[PLATFORM_ADMIN]` | — | `PlatformIdentitySettings` | 401, 403 |

`x-roles` élargis (lecture seulement) : `listDevices` et `getDevice` passent à `[OPERATOR_ADMIN, ORGANIZER_ADMIN,
SUPERVISOR]` ; descriptions complétées (« `SUPERVISOR` : terminaux de l'événement de son rattachement `EVENT` ;
hors de cet événement : `404` »). **Aucun autre `x-roles` existant ne change** (C-002) ; `suspendDevice`,
`reactivateDevice`, `revokeDevice` gardent leurs rôles.

Aucun code de problème nouveau. L'ordre des clés (`x-roles` avant `x-process`, etc.) est celui que pose
`node tools/contract-stability/x-roles/apply.mjs` : le lancer après l'édition.

### Schémas nouveaux

```yaml
MerchantEvent:        # required: tous sauf ends_at/timezone nullables
  event_id: uuid
  participation_id: uuid
  name: string
  status: $ref EventStatus
  starts_at: date-time | null
  ends_at: date-time | null
  timezone: string | null        # IANA
MerchantEventPage:   { data: MerchantEvent[], has_more, next_cursor }

BlockedVendor:
  vendor_id: uuid
  display_name: string
  merchant_id: uuid
  merchant_name: string          # nom du commerçant (party), ajout au data-model : FR-005 « son commerçant »
  locked_since: date-time | null # dernière ligne d'audit VENDOR_LOCKED du vendeur ; null → « heure inconnue »
BlockedVendorPage:   { data: BlockedVendor[], has_more, next_cursor }

AuditEvent:
  audit_id: string               # texte de audit_log.id (bigserial)
  occurred_at: date-time
  actor_id: uuid | null          # null : commande d'exploitation
  actor_role: string | null
  action: string
  object_type: string | null
  object_id: string | null
  before: object | null          # jsonb tel quel
  after: object | null
  approver_id: uuid | null
  origin: string | null
  request_id: uuid | null
AuditEventPage:      { data: AuditEvent[], has_more, next_cursor }

PlatformIdentitySettings:        # additionalProperties: false
  issuer: string (uri)
  vendor_pin_max_attempts: integer        # 5
  approval_token_max_seconds: integer     # APPROVAL_TOKEN_MAX_SECONDS (300)
  approval_token_single_use: boolean      # true (jti consommé une fois)
  device_token_signer: { provider: 'KMS' | 'FAKE', key_id: string }   # jamais la clé
  sms_providers: [{ name: string, fake: boolean }]                   # chaîne OTP de la plateforme, dans l'ordre
  per_operator_sms_account: boolean       # toujours false : le compte SMS par prestataire n'existe pas
```

`approval_token_ttl_seconds` du `data-model.md` devient `approval_token_max_seconds` : l'API ne fixe pas la durée
(Keycloak) mais refuse au-delà de 300 s ; le nom dit ce qui est vérifié. `per_operator_sms_account` nomme le manque.

## 2. API (WP02 à WP04)

Rattachement des modules : **aucune édition de `app.module.ts`**. Chaque contrôleur nouveau est déclaré dans le
module de son domaine, possédé par son lot :

| Opération | Fichiers (nouveaux) | Module hôte |
|---|---|---|
| `listMerchantEvents` | `apps/api/src/events/merchant-events/merchant-events.{controller,service}.ts` | `events/events.module.ts` |
| `listEventBlockedVendors` | `apps/api/src/vendors/blocked-vendors.{controller,service}.ts` | `vendors/vendors.module.ts` |
| `listAuditEvents` | `apps/api/src/audit/audit-read.{controller,service,dto}.ts` | `audit/audit.module.ts` |
| `getPlatformIdentitySettings` | `apps/api/src/organization/platform/identity-settings.{controller,service}.ts` | `organization/platform/platform.module.ts` |

Accès :
- Prestataire : `TenantAccess.actor(req, rôles)` puis `TenantAccess.read(actor, fn)` (RLS du prestataire). Sans
  prestataire au chemin, le prestataire est celui de la personne (`TENANT_CONTEXT`), comme `/devices`.
- Plateforme (audit) : `PlatformAccess.reader(req, ['OPERATOR_ADMIN'])` — `PLATFORM_ADMIN` → `PlatformTx`
  (`cashless_platform`, politique existante `operator_id IS NULL`) ; sinon transaction du prestataire.
- Portées : `scopesHeld(principal, 'MERCHANT_ADMIN', 'MERCHANT')`, `scopesHeld(principal, 'SUPERVISOR', 'EVENT')`.
- Hors périmètre : `throw new ProblemException('NOT_FOUND')` (même réponse que l'inexistant, NFR-001).

Portée des terminaux (WP03, `device-admin.service.ts`) :

```ts
export interface DeviceScope { organizers: string[] | null; events: string[] } // null : tout le prestataire
export function deviceScope(actor, mode: 'read' | 'write'): DeviceScope;
// read : OPERATOR_ADMIN du prestataire → {organizers:null, events:[]} ;
//        sinon organisateurs ORGANIZER_ADMIN + (événements SUPERVISOR/EVENT seulement si mode === 'read').
// write (transition) : jamais d'événement de superviseur.
// Clause SQL : organizers IS NULL OR d.event_id IN (événements de ces organisateurs) OR d.event_id = ANY(events)
```

Curseurs : opaques, `base64url(JSON)` ; mal formé → `422 VALIDATION_FAILED`. Événements du commerçant : tri
`(starts_at desc nulls last, event_id)` ; vendeurs bloqués : `(display_name, vendor_id)` ; audit :
`(occurred_at desc, id desc)`. Réutiliser l'aide de curseur existante la plus proche (ex. celle des ventes) plutôt
qu'en écrire une nouvelle.

Colonnes jamais lues ni rendues : `audit_log.chain_key, seq, prev_hash, row_hash` ; `vendor.pin_hash,
failed_attempts, locked_at` (inaccessibles au rôle applicatif de toute façon : lire `vendor_public`).

## 3. Tests de l'API (dossiers lus par registre : aucun registre à éditer)

- Matrice `x-roles` : un fichier par lot dans `apps/api/test/integration/end-to-end/x-roles-cases/`
  (`merchant-events.cases.ts`, `blocked-vendors.cases.ts`, `audit.cases.ts`, `identity-settings.cases.ts`) ;
  `terminals.cases.ts` (WP03) pour le `SUPERVISOR` ajouté.
- Isolement : un fichier par opération dans `backoffice-isolation-cases/` (même nom de lot).
- Intégration : `apps/api/test/integration/{events/merchant-events,vendors/blocked-vendors,audit,platform/identity-settings}.spec.ts`,
  `devices/device-admin-supervisor.spec.ts`.
- Tests de contrat figés : `apps/api/test/unit/contracts/mission-14h-strip.ts` (WP01) sur le modèle de
  `mission-14f-strip.ts` : retire les 4 chemins, les 8 schémas, et rétablit `x-roles` de `listDevices`/`getDevice`
  sans `SUPERVISOR` (lève une erreur si un élément manque).

## 4. Back-office (WP05 à WP08)

Relais (WP01) : `apps/back-office/src/server/bff/operations.ts` gagne les 4 opérations ; en-têtes « 119 » → « 123 »
(`operations.ts`, `src/app/api/bff/[operation]/route.ts`) ; `npm run gen:roles -w @cashless/back-office`
régénère `src/generated/operation-roles.ts` (`SUPERVISOR` sur `listDevices`/`getDevice`).

```ts
listMerchantEvents:          get('/merchants/{merchant_id}/events', ['merchant_id'], ['status', ...PAGE]),
listEventBlockedVendors:     get('/events/{event_id}/blocked-vendors', ['event_id'], [...PAGE]),
listAuditEvents:             get('/audit-events', [], ['from','to','actor_id','action','object_type','object_id', ...PAGE]),
getPlatformIdentitySettings: get('/platform/identity-settings', []),
```

Routes et dossiers (chaque lot possède les siens) :

| Écran | Route | Dossier de fonction | Lot |
|---|---|---|---|
| Mes événements + MCH-01 | `/[locale]/merchant` (liste), `/[locale]/merchant/events/[eventId]` (tableau de bord) | `src/features/merchant-space/` | WP05 |
| MCH-02 | `/[locale]/sales?eventId=` (existante) | lien depuis WP05 ; `event-switcher.tsx` (repli sans `getEvent`) | WP05 |
| MCH-07 | `/[locale]/merchant/events/[eventId]/statement` | `src/features/merchant-space/` | WP05 |
| SUP-01 | `/[locale]/supervision` | `src/features/supervision/` | WP06 |
| SUP-03 | `/[locale]/devices?eventId=` (existante, filtrée) | `src/features/devices/` | WP06 |
| SUP-04 | `/[locale]/devices/[deviceId]` (existante) | `src/features/devices/` | WP06 |
| SUP-07 | `/[locale]/supervision/blocked-vendors` | `src/features/supervision/` | WP06 |
| COM-06 | `/[locale]/audit` | `src/features/audit/` | WP07 |
| COM-07 | `/[locale]/account` | `src/features/account/` | WP08 |
| PLT-09 | `/[locale]/platform/identity` | `src/features/platform-identity/` | WP08 |

Événement courant du superviseur : périmètre de l'espace choisi (`useShell().space`, `scopeType === 'EVENT'`) ;
plusieurs espaces `SUP` → la coque laisse déjà choisir. Commerçant : `merchant_id` = `scopeId` de l'espace `MCH`,
`operator_id` = `useStaff().operatorId` (relevé).

Aides réutilisées (14g) : `useBoundedItems`/`boundedCount` (`src/lib/api/bounded-count.ts`), `toCsv`,
`downloadCsv`, `csvSeparatorFor` (`src/lib/csv.ts`), `HourlyBars`. Textes : `messages.{fr,en}.json` complets par
dossier (es, it, pt facultatifs, repli fr).

Carte des écrans (`src/lib/nav/screen-map.json`, `gen:screen-map`) : **WP09 seul** la modifie. Les écrans des lots
5 à 8 restent donc invisibles dans la navigation jusqu'à WP09 : les tester par leur route.

## 5. Consignation (WP01)

- ADR-326 : `SUPERVISOR` sur `listDevices`/`getDevice` (lecture, bornée à l'événement ; décision du porteur
  08/12/2026 ; test de borne ; mission qui le reverrait : aucune, écart accepté « suivi »). Contient la ligne
  `Décision du porteur : 08/12/2026 ADR-326` exigée par `check-baseline-decision.mjs`.
- ADR-327 : journal d'audit de la plateforme limité aux lignes `operator_id IS NULL` (DM `01M99W4RCQD91JYKEYFFJ2E096`),
  lecture croisée → mission P.
- POINTS_OUVERTS : OP-N286 (lecture croisée de l'audit par la plateforme, mission P), OP-N287 (compte SMS par
  prestataire absent), OP-N288 (MCH-06, MCH-08, SUP-08 à reposer au porteur), OP-N289 (relecture humaine : portée
  du superviseur `deviceScope`, vendeurs bloqués, choix du rôle de base de l'audit).
