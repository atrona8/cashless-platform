/**
 * Les 3 opérations relayées par WP16 de la mission AU (MCH-08, ADR-380, OP-N351) : nom, méthode du contrat, chemin.
 * Exception décidée par le porteur au relais fermé par WP06 : une opération hors de cette liste est une faute.
 */
export const ADDED_AU_MERCHANT_ADMINS = [
  ['inviteMerchantAdmin', 'POST', '/merchants/{merchant_id}/admins'],
  [
    'resendMerchantAdminInvitation',
    'POST',
    '/merchants/{merchant_id}/admins/{assignment_id}/invitation',
  ],
  ['removeMerchantAdmin', 'POST', '/merchants/{merchant_id}/admins/{assignment_id}/remove'],
] as const;
