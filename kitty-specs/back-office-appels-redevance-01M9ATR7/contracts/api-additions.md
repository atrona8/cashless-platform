# Ajouts au contrat — 14i (à soumettre au porteur avant le code, consigne du 05/11/2026)

Rétrocompatibles ; inscrits dans `tools/contract-stability/contract-baseline.json` (`admitted_additions`) avec la
ligne `Décision du porteur : <date> ADR-328`. Pagination des listes : `cursor`, `limit` (défaut 50, max 200), réponse
`{data, has_more, next_cursor}`. Écritures du back-office : `Idempotency-Key` UUID + `@RequireRecentAuth()` (sauf
appels du superviseur, voir R-07). Écritures du terminal : `Idempotency-Key` UUID transitoire (`keyUuid`).

## Appels des stands

| operationId | Méthode et chemin | x-roles | Refus |
|---|---|---|---|
| `createStandCall` | `POST /device/stand-calls` | `DEVICE` | sans point de vente ou événement non `LIVE` → 422 ; appel ouvert existant → 409 `CONFLICT_STATE` |
| `getCurrentStandCall` | `GET /device/stand-calls/current` | `DEVICE` | aucun appel ouvert ni clos depuis moins de 10 min → 404 |
| `cancelStandCall` | `POST /device/stand-calls/current/cancel` | `DEVICE` | aucun appel ouvert → 404 |
| `listEventStandCalls` | `GET /events/{event_id}/stand-calls?status` | `SUPERVISOR`, `ORGANIZER_ADMIN`, `OPERATOR_ADMIN` | événement hors rattachement → 404 |
| `getStandCall` | `GET /stand-calls/{call_id}` | idem | hors rattachement → 404 |
| `takeStandCall` | `POST /stand-calls/{call_id}/take` | `SUPERVISOR` | déjà pris → 409 (nom et heure) ; événement `CLOSED` → 403 |
| `closeStandCall` | `POST /stand-calls/{call_id}/close` (`outcome`) | `SUPERVISOR` | pris par un autre → 409 ; non pris → 409 |

Le terminal ne passe jamais d'identifiant d'appel : `current` est cherché par `device_id` du contexte (R-05).

## Redevance

| operationId | Méthode et chemin | x-roles | Refus |
|---|---|---|---|
| `listRoyaltyLines` | `GET /royalty-lines?status&operator_id` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | `operator_id` ignoré pour le prestataire (ses lignes) |
| `getRoyaltyLine` | `GET /royalty-lines/{line_id}` | idem | ligne d'un autre prestataire → 404 |
| `validateRoyaltyLine` | `POST /royalty-lines/{line_id}/validate` (`note` obligatoire si contestée) | `PLATFORM_ADMIN` | état interdit → 409 ; note manquante → 422 |
| `blockRoyaltyLine` | `POST /royalty-lines/{line_id}/block` (`reason`) | `PLATFORM_ADMIN` | motif manquant → 422 ; payée → 409 |
| `unblockRoyaltyLine` | `POST /royalty-lines/{line_id}/unblock` | `PLATFORM_ADMIN` | non bloquée → 409 |
| `confirmRoyaltyPayment` | `POST /royalty-lines/{line_id}/confirm-payment` (`paid_on`, `reference`) | `OPERATOR_ADMIN` | pas « à payer » → 409 |
| `contestRoyaltyLine` | `POST /royalty-lines/{line_id}/contest` (`reason`) | `OPERATOR_ADMIN` | payée, bloquée ou déjà contestée → 409 ; motif manquant → 422 |
| `getRoyaltyContestDelay` | `GET /operators/{operator_id}/royalty-contest-delay` | `PLATFORM_ADMIN`, `OPERATOR_ADMIN` | autre prestataire → 404 |
| `setRoyaltyContestDelay` | `PUT /operators/{operator_id}/royalty-contest-delay` (`days` 1-90) | `PLATFORM_ADMIN` | hors bornes → 422 |

## Jours fermés

| operationId | Méthode et chemin | x-roles | Refus |
|---|---|---|---|
| `listClosedDays` | `GET /platform/closed-days?country_code&year` | `PLATFORM_ADMIN` | pays hors ISO 3166 → 422 |
| `addClosedDay` | `POST /platform/closed-days` | `PLATFORM_ADMIN` | doublon → 409 « Ce jour est déjà fermé. » ; forme invalide → 422 |
| `removeClosedDay` | `DELETE /platform/closed-days/{closed_day_id}` | `PLATFORM_ADMIN` | inexistant → 404 |

Schémas nouveaux : `StandCall`, `StandCallDeviceView`, `StandCallCreate`, `StandCallClose`, `RoyaltyLine`,
`RoyaltyLineAction`, `RoyaltyContestDelay`, `ClosedDay`, `ClosedDayCreate` (voir `data-model.md`). Énumérations :
`StandCallReason`, `StandCallOutcome`, `StandCallStatus`, `RoyaltyLineStatus`, `ClosedDayKind`. Aucun code de problème
nouveau (`CONFLICT_STATE`, `VALIDATION_FAILED`, `REAUTH_REQUIRED`, `NOT_FOUND`, `FORBIDDEN` existent).

**Élargissement de droit** : première écriture du `SUPERVISOR` (`takeStandCall`, `closeStandCall`), bornée aux appels
de l'événement de son rattachement tant que l'événement n'est pas `CLOSED` ; droit nouveau de la plateforme sur une
table par prestataire (`setRoyaltyContestDelay`). Décisions du porteur du 08/12/2026 (DM `01M9AWA4NEG19K816FA7582SJ9`,
`01M9AWABZTTYFEKC8KVDR5W1CE`), ADR-328.
