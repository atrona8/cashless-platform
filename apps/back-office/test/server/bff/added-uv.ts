/** Ajout de la mission J (ADR-313) au relais : la couverture de l'émission d'UV, lecture seule (`PLATFORM_ADMIN`). */
export const ADDED_UV = [['listIssuanceCoverage', 'GET', '/platform/issuance-coverage']] as const;
