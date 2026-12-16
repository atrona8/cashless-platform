/** Ajout de l'audit du back-office, mission AU-2 : demande d'annulation d'une vente (UX-051). */
export const ADDED_AU2 = [
  ['reversePayment', 'POST', '/payments/{transaction_id}/reversal'],
] as const;
