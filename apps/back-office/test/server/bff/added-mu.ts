/** Mission MU (ADR-429) : virement d'un PSP vers la banque ; méthode et chemin du contrat. */
export const ADDED_MU = [
  ['listPspSettlements', 'GET', '/ledgers/{ledger_id}/psp-settlements'],
  ['requestPspSettlement', 'POST', '/ledgers/{ledger_id}/psp-settlements/approval-requests'],
] as const;
