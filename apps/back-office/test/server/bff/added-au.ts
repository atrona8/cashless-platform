/**
 * Les 27 opérations relayées (25 du §1 + 2 lectures ajoutées par l'orchestrateur) par WP06 de la mission AU (interfaces.md §1) : nom, méthode du contrat, chemin.
 * Aucune n'existait au relais le 15/12/2026 ; une opération hors de cette liste est une faute.
 */
export const ADDED_AU = [
  ['setOfflineCeiling', 'PUT', '/operators/{operator_id}/offline-ceiling'],
  ['getOfflineCeiling', 'GET', '/operators/{operator_id}/offline-ceiling'],
  ['getOrganizerOfflinePolicy', 'GET', '/organizers/{organizer_id}/offline-policy'],
  ['setOrganizerOfflinePolicy', 'PUT', '/organizers/{organizer_id}/offline-policy'],
  ['updateOperator', 'PATCH', '/operators/{operator_id}'],
  ['updateOrganizer', 'PATCH', '/operators/{operator_id}/organizers/{organizer_id}'],
  ['updateMerchant', 'PATCH', '/operators/{operator_id}/merchants/{merchant_id}'],
  ['getParticipation', 'GET', '/operators/{operator_id}/participations/{participation_id}'],
  ['updateParticipation', 'PATCH', '/operators/{operator_id}/participations/{participation_id}'],
  ['getPointOfSale', 'GET', '/operators/{operator_id}/points-of-sale/{pos_id}'],
  ['renamePointOfSale', 'PATCH', '/operators/{operator_id}/points-of-sale/{pos_id}'],
  ['listPlatformFeeRules', 'GET', '/operators/{operator_id}/platform-fee-rules'],
  ['createPlatformFeeRule', 'POST', '/operators/{operator_id}/platform-fee-rules'],
  ['upsertPhoneModel', 'PUT', '/phone-models/{manufacturer}/{model}'],
  ['deletePhoneModel', 'DELETE', '/phone-models/{manufacturer}/{model}'],
  ['listAccountMappings', 'GET', '/operators/{operator_id}/account-mappings'],
  ['createAccountMappingVersion', 'POST', '/operators/{operator_id}/account-mappings'],
  ['retryTagKeyJob', 'POST', '/operators/{operator_id}/tag-key-jobs/{job_id}/retry'],
  ['listTagKeyCheckRuns', 'GET', '/operators/{operator_id}/tag-key-check-runs'],
  ['getOperatorPayoutJustification', 'GET', '/ledgers/{ledger_id}/operator-payout-justification'],
  ['updateMediaBatch', 'PATCH', '/operators/{operator_id}/media-batches/{batch_id}'],
  [
    'issueClaimCodeOrder',
    'POST',
    '/operators/{operator_id}/media-batches/{batch_id}/claim-code-order',
  ],
  [
    'importClaimCodeAssociations',
    'POST',
    '/operators/{operator_id}/media-batches/{batch_id}/claim-code-associations',
  ],
  [
    'catchUpBatchPreload',
    'POST',
    '/operators/{operator_id}/media-batches/{batch_id}/preload-catchup',
  ],
  ['getPayment', 'GET', '/payments/{transaction_id}'],
  ['getPspTopup', 'GET', '/topups/psp/{topup_id}'],
  ['getVendor', 'GET', '/vendors/{vendor_id}'],
] as const;

/** Les deux seules écritures sans `Idempotency-Key` au contrat (PUT et DELETE des modèles de téléphone). */
export const AU_WITHOUT_KEY = ['upsertPhoneModel', 'deletePhoneModel'] as const;
