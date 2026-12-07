# Opérations ajoutées au relais (mission 14e)

Liste fermée : exactement ces 14 opérations s'ajoutent aux 73 existantes (total 87). Rôles : `x-roles` du contrat,
inchangés ; l'interface les restreint à l'organisateur pour les écrans d'événement.

| Opération | Méthode et chemin | Rôles du contrat | Réponses utiles |
|---|---|---|---|
| createEvent | POST /operators/{operator_id}/events | OPERATOR_ADMIN, ORGANIZER_ADMIN | 201, 400, 422 |
| updateEvent | PATCH /operators/{operator_id}/events/{event_id} | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200, 202, 409, 422 |
| getEventStatusConditions | GET /operators/{operator_id}/events/{event_id}/status-conditions | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR | 200 |
| transitionEventStatus | POST /operators/{operator_id}/events/{event_id}/status-transitions | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200, 202, 409, 422 |
| listEventClosingSteps | GET /operators/{operator_id}/events/{event_id}/closing-steps | OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR | 200 |
| previewEventClosingStep | GET …/closing-steps/{step}/preview | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| executeEventClosingStep | POST …/closing-steps/{step} | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200, 409 |
| getEventOfflineRisk | GET /events/{event_id}/offline-risk | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| getEventOfflinePolicy | GET /events/{event_id}/offline-policy | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| setEventOfflinePolicy | PUT /events/{event_id}/offline-policy | ORGANIZER_ADMIN | 200, 409, 422 |
| getDeviceOfflinePolicy | GET /devices/{device_id}/offline-policy | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 |
| setDeviceOfflinePolicy | PUT /devices/{device_id}/offline-policy | OPERATOR_ADMIN, ORGANIZER_ADMIN | 200, 409, 422 |
| getMerchant | GET /operators/{operator_id}/merchants/{merchant_id} | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN, MERCHANT_ADMIN | 200 (nom) |
| listUsers | GET /operators/{operator_id}/users | PLATFORM_ADMIN, OPERATOR_ADMIN, ORGANIZER_ADMIN | 200 (noms des personnes) |

Écritures : `useWrite`, réauthentification récente et clé d'idempotence (garde du relais existante). Paramètre `step` :
validé contre l'énumération `ClosingStep` du contrat.
