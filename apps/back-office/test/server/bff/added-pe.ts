/** Mission PE (ADR-477) : pertes « Autre » en vigueur, perte groupée et annulation ; méthode et chemin du contrat. */
export const ADDED_PE = [
  ['listOtherPaymentLosses', 'GET', '/ledgers/{ledger_id}/other-payment-losses'],
  [
    'requestOtherPaymentGroupLoss',
    'POST',
    '/ledgers/{ledger_id}/other-payment-losses/approval-requests',
  ],
  [
    'requestOtherPaymentLossCancellation',
    'POST',
    '/ledgers/{ledger_id}/other-payment-losses/{loss_transaction_id}/cancellation/approval-requests',
  ],
] as const;
