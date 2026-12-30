// Rôles qui décident (approuvent ou refusent) chaque action d'une demande à deux personnes. Confort d'affichage :
// l'API reste seule juge (« le valideur DOIT avoir le rôle exigé pour l'action, sur la même portée, sinon 403 »,
// openapi `approveApprovalRequest`). Le contrat n'a qu'une opération d'approbation : cette table ne peut donc pas
// se dériver de `x-roles`.
//
// Source de chaque ligne :
//   `SPEC` : tableau des actions de `docs/SPECIFICATION.md` §3.4 ; le test `action-roles.test.ts` lit ce tableau et
//            échoue à toute dérive (ligne absente, rôle différent).
//   `API`  : registre des actions de l'API (`requiredRole`), pour une action que le tableau ne chiffre pas encore ;
//            aucune aujourd'hui.
// Une action absente de la table (actions de la cible 2.0 non enregistrées, comme `APP_PSP_SELECTION`) n'est
// pas filtrée : on retombe sur `x-roles` de l'opération.
export type ApprovalRole =
  | 'PLATFORM_ADMIN'
  | 'OPERATOR_ADMIN'
  | 'ORGANIZER_ADMIN'
  | 'SUPERVISOR'
  | 'MERCHANT_ADMIN';

export interface ActionRule {
  /** Un seul de ces rôles suffit (jamais un autre). */
  readonly roles: readonly ApprovalRole[];
  readonly source: 'SPEC' | 'API';
}

const spec = (...roles: ApprovalRole[]): ActionRule => ({ roles, source: 'SPEC' });

export const APPROVAL_ACTION_ROLES: Readonly<Record<string, ActionRule>> = {
  // Demande d'un lot seulement : redevance et compte légal (ADR-418, ADR-420). Le résultat d'un versement n'est pas
  // une demande d'approbation : la plateforme le saisit puis le valide à deux (ADR-397).
  PAYOUT: spec('OPERATOR_ADMIN'),
  EVENT_PSP_SELECTION: spec('ORGANIZER_ADMIN'),
  REINSTATE_MEDIA: spec('SUPERVISOR'),
  WAIVE_SEQ_GAP: spec('SUPERVISOR'),
  DEVICE_JOURNAL_IMPORT: spec('SUPERVISOR'),
  FORCE_CENTRAL_AUTHORITY: spec('OPERATOR_ADMIN'),
  // Écritures manuelles sur anomalie (ADR-433) ; anomalies/resolution/anomaly-resolution-action.ts
  ADJUSTMENT: spec('OPERATOR_ADMIN'),
  ANOMALY_RESOLUTION: spec('OPERATOR_ADMIN'),
  KYC_REVOCATION: spec('OPERATOR_ADMIN', 'ORGANIZER_ADMIN'),
  // Le tableau §3.4 les chiffre depuis la SPEC 1.3 (21/12/2026) ; fichier : registre de l'API (`requiredRole`).
  PSP_CONFIGURATION: spec('OPERATOR_ADMIN'), // psp-configurations/psp-configuration-action.ts
  DESK_DEBT_WRITEOFF: spec('PLATFORM_ADMIN'), // cash-sessions/desk-debt-writeoff-action.ts
  PSP_SETTLEMENT: spec('PLATFORM_ADMIN'), // psp-settlements/psp-settlement-action.ts (ADR-429)
  CASH_DEPOSIT: spec('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'), // cash-sessions/cash-deposit-action.ts
  OTHER_PAYMENT_LOSS: spec('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'), // ADR-351, perte « Autre »
  OTHER_PAYMENT_GROUP_LOSS: spec('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'), // ADR-477
  OTHER_PAYMENT_LOSS_CANCELLATION: spec('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'), // ADR-477
  WALLET_UNBLOCK: spec('OPERATOR_ADMIN'), // 14m (ADR-334) : deux administrateurs du prestataire ; chargebacks/wallet-unblock-action.ts
  SALE_REVERSAL: spec('SUPERVISOR', 'ORGANIZER_ADMIN'), // SPEC §3.4 (ADR-122) ; reversals/sale-reversal-action.ts
  EVENT_GO_LIVE: spec('ORGANIZER_ADMIN'), // events/status/go-live-action.ts
  EVENT_SETTLE: spec('ORGANIZER_ADMIN'), // events/status/closing-actions.ts
  EVENT_CLOSE: spec('ORGANIZER_ADMIN'), // events/status/closing-actions.ts
  // Prestataire (plafond) ou organisateur (politique) selon la charge : l'API ne liste que ce que la personne décide.
  OFFLINE_LIMITS_CHANGE: spec('OPERATOR_ADMIN', 'ORGANIZER_ADMIN'), // offline/policy/offline-limits-action.ts
  EVENT_SETTINGS_CHANGE: spec('ORGANIZER_ADMIN'), // events/event-approval-actions.ts
  EVENT_OPERATOR_SETTINGS_CHANGE: spec('OPERATOR_ADMIN'), // events/event-approval-actions.ts
  PARTICIPATION_CHANGE: spec('ORGANIZER_ADMIN'), // events/participations/participation-approval-actions.ts
  FEE_RULE_CHANGE: spec('ORGANIZER_ADMIN'), // events/participations/participation-approval-actions.ts
  CONTRACT_VERSION: spec('OPERATOR_ADMIN'), // organization/tenant/contracts.service.ts
  PLATFORM_CONTRACT_VERSION: spec('PLATFORM_ADMIN'), // organization/platform/platform-approval-actions.ts
  JURISDICTION_LIMITS_CHANGE: spec('PLATFORM_ADMIN'), // organization/platform/platform-approval-actions.ts
  TAG_KEY_CREATE: spec('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
  TAG_DEK_ROTATE: spec('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
  TAG_KEY_RETIRE: spec('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
};

/** Rôles exigés pour l'action ; `undefined` si la table ne la connaît pas (aucun filtrage). */
export function rolesForAction(action: string): readonly ApprovalRole[] | undefined {
  return APPROVAL_ACTION_ROLES[action]?.roles;
}

/** Faux si l'action est connue et qu'aucun de ses rôles n'est tenu : l'API répondrait 403. */
export function holdsActionRole(roles: ReadonlySet<string>, action: string): boolean {
  const needed = rolesForAction(action);
  return needed === undefined || needed.some((r) => roles.has(r));
}
