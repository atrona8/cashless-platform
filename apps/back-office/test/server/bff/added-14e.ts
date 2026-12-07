/**
 * Les 15 ajouts de la mission 14e (liste en dur : nom, méthode envoyée à l'API, chemin). `getMediaBatch` : suite
 * de la revue (7 décembre 2026, demande du porteur), nom d'un lot de bracelets dans `ObjectLabel`.
 */
export const ADDED_14E = [
  ['createEvent', 'POST', '/operators/{operator_id}/events'],
  ['updateEvent', 'PATCH', '/operators/{operator_id}/events/{event_id}'],
  [
    'getEventStatusConditions',
    'GET',
    '/operators/{operator_id}/events/{event_id}/status-conditions',
  ],
  [
    'transitionEventStatus',
    'POST',
    '/operators/{operator_id}/events/{event_id}/status-transitions',
  ],
  ['listEventClosingSteps', 'GET', '/operators/{operator_id}/events/{event_id}/closing-steps'],
  [
    'previewEventClosingStep',
    'GET',
    '/operators/{operator_id}/events/{event_id}/closing-steps/{step}/preview',
  ],
  [
    'executeEventClosingStep',
    'POST',
    '/operators/{operator_id}/events/{event_id}/closing-steps/{step}',
  ],
  ['getEventOfflineRisk', 'GET', '/events/{event_id}/offline-risk'],
  ['getEventOfflinePolicy', 'GET', '/events/{event_id}/offline-policy'],
  ['setEventOfflinePolicy', 'PUT', '/events/{event_id}/offline-policy'],
  ['getDeviceOfflinePolicy', 'GET', '/devices/{device_id}/offline-policy'],
  ['setDeviceOfflinePolicy', 'PUT', '/devices/{device_id}/offline-policy'],
  ['getMerchant', 'GET', '/operators/{operator_id}/merchants/{merchant_id}'],
  ['listUsers', 'GET', '/operators/{operator_id}/users'],
  ['getMediaBatch', 'GET', '/operators/{operator_id}/media-batches/{batch_id}'],
] as const;
