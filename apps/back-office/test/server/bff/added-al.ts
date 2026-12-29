/** Mission AL, WP13 (ADR-434) : autorisation des comptes SMS des prestataires ; méthode et chemin du contrat. */
export const ADDED_AL_SMS_POLICY = [
  ['getPlatformSmsPolicy', 'GET', '/platform/sms-policy'],
  ['setPlatformSmsPolicy', 'PUT', '/platform/sms-policy'],
] as const;
