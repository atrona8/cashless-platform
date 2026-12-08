# Interfaces entre lots — 14i (fixées au /spec-kitty.tasks, 08/12/2026)

Source unique des noms, formes et règles partagées par les lots. Un lot qui croit devoir s'en écarter l'écrit dans son
rapport, sans le coder (règle 1 de `CLAUDE.md` si l'écart touche un droit). Ajouts validés par le porteur le 08/12/2026
(DM `01M9AY8MW90Y7ZWDY4995H2V4Y`) : ligne de décision `Décision du porteur : 08/12/2026 ADR-328`.

## 1. Contrat (`packages/contracts/openapi.yaml`, WP01)

Communs : `RequestId`, `AcceptLanguage` comme les voisins ; pagination `Cursor`, `Limit` (défaut 50, max 200), page
`{data, has_more, next_cursor}` (modèle `VendorPage`) ; `x-process: public` ; écritures du personnel avec
`IdempotencyKey` (UUID) ; écritures du terminal avec `IdempotencyKey` UUID et `security` du terminal (copier
`getDeviceConfig`, `/device/config` : `deviceMtls`, `deviceToken`, `deviceSignature`). Aucun code de problème nouveau.

| operationId | Chemin | x-roles | Entrée | 200/201 | Refus |
|---|---|---|---|---|---|
| `createStandCall` | `POST /device/stand-calls` | `[DEVICE]` | `StandCallCreate` | 201 `StandCallDeviceView` | 409 ouvert existant ; 422 sans point de vente / événement non `LIVE` |
| `getCurrentStandCall` | `GET /device/stand-calls/current` | `[DEVICE]` | — | `StandCallDeviceView` | 404 aucun (ouvert, ou clos < 10 min) |
| `cancelStandCall` | `POST /device/stand-calls/current/cancel` | `[DEVICE]` | — | `StandCallDeviceView` | 404 aucun appel non clos (ouvert ou pris en charge : l'annulation vaut pour les deux) |
| `listEventStandCalls` | `GET /events/{event_id}/stand-calls` | `[SUPERVISOR, ORGANIZER_ADMIN, OPERATOR_ADMIN]` | `status` (`StandCallStatus`, facultatif, répétable non) | `StandCallPage` | 404 hors rattachement |
| `getStandCall` | `GET /stand-calls/{call_id}` | idem | — | `StandCall` | 404 |
| `takeStandCall` | `POST /stand-calls/{call_id}/take` | `[SUPERVISOR]` | — | `StandCall` | 409 déjà pris (detail nomme qui et quand) ; 403 événement `CLOSED` ; 404 |
| `closeStandCall` | `POST /stand-calls/{call_id}/close` | `[SUPERVISOR]` | `StandCallClose` | `StandCall` | 409 non pris / pris par un autre ; 404 |
| `listRoyaltyLines` | `GET /royalty-lines` | `[PLATFORM_ADMIN, OPERATOR_ADMIN]` | `status` (`RoyaltyLineStatus`), `operator_id` (plateforme seulement : envoyé par un `OPERATOR_ADMIN`, il est refusé en 422, le contrat prime, SPEC §0.3) | `RoyaltyLinePage` | 422 |
| `getRoyaltyLine` | `GET /royalty-lines/{line_id}` | idem | — | `RoyaltyLine` | 404 |
| `validateRoyaltyLine` | `POST /royalty-lines/{line_id}/validate` | `[PLATFORM_ADMIN]` | `RoyaltyLineValidate` `{note?}` | `RoyaltyLine` | 409 état ; 422 note manquante si contestée ; 401 `REAUTH_REQUIRED` |
| `blockRoyaltyLine` | `POST /royalty-lines/{line_id}/block` | `[PLATFORM_ADMIN]` | `RoyaltyLineReason` `{reason}` | `RoyaltyLine` | 409 payée/bloquée ; 422 ; 401 |
| `unblockRoyaltyLine` | `POST /royalty-lines/{line_id}/unblock` | `[PLATFORM_ADMIN]` | — | `RoyaltyLine` | 409 ; 401 |
| `confirmRoyaltyPayment` | `POST /royalty-lines/{line_id}/confirm-payment` | `[OPERATOR_ADMIN]` | `RoyaltyPaymentConfirm` `{paid_on, reference}` | `RoyaltyLine` | 409 ; 422 ; 401 |
| `contestRoyaltyLine` | `POST /royalty-lines/{line_id}/contest` | `[OPERATOR_ADMIN]` | `RoyaltyLineReason` | `RoyaltyLine` | 409 ; 422 ; 401 |
| `getRoyaltyContestDelay` | `GET /operators/{operator_id}/royalty-contest-delay` | `[PLATFORM_ADMIN, OPERATOR_ADMIN]` | — | `RoyaltyContestDelay` | 404 autre prestataire |
| `setRoyaltyContestDelay` | `PUT /operators/{operator_id}/royalty-contest-delay` | `[PLATFORM_ADMIN]` | `RoyaltyContestDelaySet` `{days}` | `RoyaltyContestDelay` | 422 hors 1-90 ; 401 |
| `listClosedDays` | `GET /platform/closed-days` | `[PLATFORM_ADMIN]` | `country_code` (requis, `^[A-Z]{2}$`), `year` (facultatif, défaut année courante) | `ClosedDayList` `{data, missing_dated_for_year: boolean}` | 422 |
| `addClosedDay` | `POST /platform/closed-days` | `[PLATFORM_ADMIN]` | `ClosedDayCreate` | 201 `ClosedDay` | 409 « Ce jour est déjà fermé. » ; 422 ; 401 |
| `removeClosedDay` | `DELETE /platform/closed-days/{closed_day_id}` | `[PLATFORM_ADMIN]` | — | 204 | 404 ; 401 |

### Schémas

```yaml
StandCallReason:  enum [CANCELLATION, WRISTBAND_REFUSED, TERMINAL, CASH, OTHER]
StandCallOutcome: enum [RESOLVED, CANCELLATION_REQUESTED, REFERRED_TO_OPERATOR, NO_ACTION, CANCELLED_BY_STAND]
StandCallStatus:  enum [OPEN, TAKEN, CLOSED]
StandCallCreate:  { reason: StandCallReason, note?: string (maxLength 140) }          # additionalProperties: false
StandCallClose:   { outcome: StandCallOutcome (sauf CANCELLED_BY_STAND) }
StandCallDeviceView: { call_id, status, reason, created_at, taken_at|null, taken_by_name: string|null, closed_at|null, outcome|null }
StandCall:        { call_id, event_id, device_id, device_serial, pos_id, pos_name, reason, note|null, status,
                    created_at, taken_by: uuid|null, taken_by_name|null, taken_at|null,
                    closed_by: uuid|null, closed_at|null, outcome|null }
StandCallPage:    { data: StandCall[], has_more, next_cursor }   # tri : OPEN d'abord (plus ancien en tête), puis TAKEN, puis CLOSED récents

RoyaltyLineStatus: enum [TO_VALIDATE, TO_PAY, PAID, BLOCKED, CONTESTED]
RoyaltyLine: { line_id, operator_id, operator_name, event_id, event_name, currency, amount_ttc: Money, amount_ht: Money,
               amount_tax: Money, status, contest_expired: boolean, block_reason|null, contest_reason|null,
               contested_at|null, contest_deadline|null, validation_note|null, paid_on: date|null,
               payment_reference|null, created_at, updated_at }
RoyaltyLinePage, RoyaltyLineValidate { note?: string 10..500 }, RoyaltyLineReason { reason: string 10..500 },
RoyaltyPaymentConfirm { paid_on: date, reference: string 1..64 },
RoyaltyContestDelay { operator_id, days: integer, provisional: boolean, confirm_by: string|null },
RoyaltyContestDelaySet { days: integer 1..90 }

ClosedDayKind: enum [WEEKLY, FIXED, DATED]
ClosedDay: { closed_day_id, country_code, kind, weekday: 1..7|null, month_day: "MM-DD"|null, on_date: date|null,
             label, created_at }
ClosedDayCreate: { country_code, kind, weekday?, month_day?, on_date?, label (1..80) }   # un seul des trois selon kind
ClosedDayList: { data: ClosedDay[], missing_dated_for_year: boolean }
```

`Money` : schéma de montant existant (unités mineures, chaîne ou entier : **reprendre celui des versements**).

## 2. Base (WP02, migrations 0112-0114, `post-roles.sql` § 20)

Voir `data-model.md`. Fonctions `SECURITY DEFINER SET search_path = public, pg_temp`, `REVOKE ALL … FROM PUBLIC`,
`GRANT EXECUTE` au rôle qui les appelle :

| Fonction | Appelée par | Rôle de base |
|---|---|---|
| `stand_call_create(p_device uuid, p_reason text, p_note text)` → ligne | terminal | `cashless_app` (tenant du terminal) |
| `stand_call_cancel(p_device uuid)` / `stand_call_take(p_call uuid, p_user uuid)` / `stand_call_close(p_call uuid, p_user uuid, p_outcome text)` | terminal / superviseur | `cashless_app` |
| `royalty_line_transition(p_line uuid, p_action text, p_actor uuid, p_text text, p_paid_on date, p_ref text)` → ligne | API redevance | `cashless_app` (prestataire) et `cashless_platform` |
| déclencheur `event_closed_royalty_line()` | `AFTER UPDATE OF status ON event` | propriétaire |

Erreurs SQL → `ProblemException` : réutiliser les SQLSTATE existants de conflit/validation (`CL001`, `CL047`… : lire
`apps/api/src/errors/` pour le mappage) ; tout SQLSTATE nouveau prend un numéro libre (OP-N219) et le dit.

## 3. API (WP03 à WP05)

Modules créés par leur lot et enregistrés dans `app.module.ts` (une ligne d'import alphabétique et une entrée dans
`imports`) : `src/stand-calls/stand-calls.module.ts` (WP03), `src/royalty/royalty.module.ts` (WP04),
`src/platform/closed-days/closed-days.module.ts` (WP05). `AuditAction` (`src/audit/audit.service.ts`) : les 11 actions de `data-model.md` ajoutées par WP01.

- Terminal : `@DeviceAuth()`, `requestDevice(req)`, `@Idempotent({ scope: deviceScope, transient: true, keyUuid: true })`
  (motif `src/vendors/vendor-sessions.controller.ts`).
- Personnel : `access.actor(req, ROLES)` ; superviseur borné par `scopesHeld(principal, 'SUPERVISOR', 'EVENT')`
  (motif `src/devices/admin/device-admin.service.ts`) ; plateforme par `PlatformAccess` (motif
  `src/organization/platform/platform-ledger.service.ts`).
- Écritures de redevance et de jours fermés : `@RequireRecentAuth()` + idempotence. **Réalisé** : portée `plt:` avec `platform: true` pour les écritures de la plateforme (redevance et jours fermés), `bo:` seulement pour `confirmRoyaltyPayment` et `contestRoyaltyLine` du prestataire (le prompt disait `bo:` partout ; `bo:` fait refuser une écriture de plateforme). Motif `src/operator-settings/email-settings.controller.ts`.
- Listes d'exclusion des balayages : `apps/api/test/support/mission-14i-operations.ts` (WP01, motif
  `mission-14h-operations.ts`) ; fichiers de cas d'isolement créés par leur lot, qui ajoute sa ligne dans `registry.ts` :
  `stand-calls.cases.ts` (WP03), `royalty.cases.ts` (WP04), `closed-days.cases.ts` (WP05).

## 4. Back-office (WP06 à WP08)

Relais (WP01) : 16 opérations du personnel ajoutées à `src/server/bff/operations.ts` et `src/lib/api/types.ts`
(123 → 139) ; les 3 opérations `DEVICE` n'y entrent pas. Écrans : `src/features/supervision/` (WP06),
`src/features/royalty/` (WP07), `src/features/closed-days/` (WP08), textes **dans les cinq langues** dès l'écriture
(`messages.{fr,en,es,it,pt}.json`). Pages : `src/app/[locale]/(staff)/supervision/calls/[callId]/page.tsx` (WP06),
`platform/royalty/page.tsx` et `royalty/page.tsx` (vue prestataire, WP07), `platform/closed-days/page.tsx` (WP08).
Carte des écrans et menu : WP09 seulement. **Réalisé** : entrée de carte BO-15 (vue de la redevance du prestataire, `/royalty`) ajoutée ; SUP-02 sans entrée de menu.
