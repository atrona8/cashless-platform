// Liste FIGÉE des trois opérations ajoutées au contrat par WP16 (mission AU, ADR-380, OP-N351) : les administrateurs
// du commerçant par le `MERCHANT_ADMIN`. Partagée par le balayage d'isolement du personnel
// (`backoffice-isolation.spec.ts`) ; les cas sont dans `backoffice-isolation-cases/merchant-admins-au.cases.ts` et
// `x-roles-cases/merchant-admins.cases.ts`.
export const MISSION_AU_MERCHANT_ADMINS_OPERATIONS: readonly string[] = [
  'inviteMerchantAdmin',
  'resendMerchantAdminInvitation',
  'removeMerchantAdmin',
];
