// Mission J (WP06) : dette du guichet d'un événement du modèle PLATFORM. Le contrat déclare PLATFORM_ADMIN sur les deux
// routes, mais une personne de plateforme reçoit 403 (limite consignée : ADR-315, OP-N237).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'getOperatorDeskDebt',
    note: 'ADR-350 : même lecture, prestataire du chemin ; les trois rôles déclarés sont admis (plateforme comprise).',
  },
  {
    operationId: 'getDeskDebt',
    conditionalRoles: ['PLATFORM_ADMIN'],
    note: 'PLATFORM_ADMIN est déclaré au contrat mais refusé (403) : `IdentityTenantContext` ne l’admet que sur `/operators/:operator_id/…` (ADR-315, OP-N237). Plus strict que le contrat, donc pas exigé admis ici.',
  },
  {
    operationId: 'requestDeskDebtWriteoff',
    unplayable:
      'PLATFORM_ADMIN est le seul rôle admis au contrat, mais il reçoit 403 sur cette route (ADR-315, OP-N237) : aucun rôle ne peut être joué ici ; la preuve est dans la suite de WP06.',
  },
];
