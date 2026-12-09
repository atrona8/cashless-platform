// Usages de compte (`purpose`) qu'une règle de frais peut débiter ou créditer : ceux du plan de comptes
// (SPECIFICATION §5.2) hors portefeuilles, argent et suspens. Codes affichés tels quels, jamais traduits.
export const FEE_PURPOSES = [
  'MERCHANT',
  'ORG_COM',
  'ORG_PLACE',
  'ORG_FFEST',
  'ORG_TAX',
  'ORG_FPSP',
  'ORG_FPREST',
  'ORG_PERTES',
  'OPE_FRAIS',
  'OPE_TAX',
  'OPE_FPSP',
  'OPE_PERTES',
  'OPE_REDEV',
  'PLT_REDEV',
  'PLT_TAX',
] as const;

export const FEE_BASES = [
  'TOPUP_AMOUNT',
  'SALE_AMOUNT',
  'PER_MEDIA',
  'PER_TERMINAL_DAY',
  'PER_REFUND',
  'FIXED',
  'FEE_AMOUNT',
] as const;
export const FEE_TRIGGERS = ['REALTIME', 'CLOSING'] as const;
/** `PLATFORM_CONTRACT` est refusée par `createFeeRule` (redevances de la plateforme : autre écran). */
export const FEE_SCOPES = [
  'OPERATOR_CONTRACT',
  'EVENT',
  'PARTICIPATION',
  'PSP_CONFIGURATION',
] as const;
/** Portées qu'une personne crée, selon son rôle (contrat : `createFeeRule`). L'API juge. */
export const SCOPES_BY_ROLE: Record<string, readonly (typeof FEE_SCOPES)[number][]> = {
  OPERATOR_ADMIN: ['OPERATOR_CONTRACT', 'PSP_CONFIGURATION'],
  ORGANIZER_ADMIN: ['EVENT', 'PARTICIPATION'],
};
