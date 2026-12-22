/** Mission RS (ADR-351, ADR-413) : achats « Autre » et versement unique ; méthode et chemin du contrat. */
export const ADDED_RS = [
  ['listOtherPaymentGaps', 'GET', '/ledgers/{ledger_id}/other-payments/gaps'],
  ['getOtherPaymentReceipt', 'GET', '/other-payments/{other_payment_id}/receipt'],
  [
    'requestOtherPaymentLoss',
    'POST',
    '/ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests',
  ],
  ['validatePayout', 'POST', '/payouts/{payout_id}/validation'],
  ['blockPayout', 'POST', '/payouts/{payout_id}/block'],
  ['unblockPayout', 'POST', '/payouts/{payout_id}/unblock'],
  ['validatePayoutResult', 'POST', '/payouts/{payout_id}/result-validation'],
] as const;
