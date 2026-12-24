// Liste FIGÉE des huit opérations du personnel ajoutées au contrat par la mission RS (guichet « Autre »,
// ADR-351, ADR-352 ; versements, ADR-413, ADR-418). Partagée par les balayages d'isolement ; cas dans
// `backoffice-isolation-cases/mission-rs.cases.ts` et `x-roles-cases/mission-rs.cases.ts`.
// `createDeskTopup` appelle un terminal : elle est dans les balayages du terminal.
export const MISSION_RS_OPERATIONS: readonly string[] = [
  'listOtherPaymentGaps',
  'getOtherPaymentReceipt',
  'requestOtherPaymentLoss',
  'validatePayout',
  'blockPayout',
  'unblockPayout',
  'validatePayoutResult',
  'rejectPayoutResult',
];
