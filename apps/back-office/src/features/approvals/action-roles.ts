// Rôles qui décident (approuvent ou refusent) chaque action d'une demande à deux personnes. Confort d'affichage :
// l'API reste seule juge (« le valideur DOIT avoir le rôle exigé pour l'action, sur la même portée, sinon 403 »,
// openapi `approveApprovalRequest`). Le contrat n'a qu'une opération d'approbation : cette table ne peut donc pas
// se dériver de `x-roles`.
//
// Source de chaque ligne :
//   `SPEC` : tableau des actions de `docs/SPECIFICATION.md` §3.2 ; le test `action-roles.test.ts` lit ce tableau et
//            échoue à toute dérive (ligne absente, rôle différent).
//   `API`  : registre des actions de l'API (`requiredRole` de la définition, fichier cité) pour les actions que le
//            tableau ne chiffre pas ou n'a pas encore.
// Une action absente de la table (`ADJUSTMENT`, `ANOMALY_RESOLUTION`, actions de la cible 2.0 non enregistrées) n'est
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
const api = (...roles: ApprovalRole[]): ActionRule => ({ roles, source: 'API' });

export const APPROVAL_ACTION_ROLES: Readonly<Record<string, ActionRule>> = {
  // §3.2 : selon le bénéficiaire (ADR-204) ; le rôle exact par lot se vérifie à l'écran des versements.
  PAYOUT: spec('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'),
  EVENT_PSP_SELECTION: spec('ORGANIZER_ADMIN'),
  REINSTATE_MEDIA: spec('SUPERVISOR'),
  WAIVE_SEQ_GAP: spec('SUPERVISOR'),
  DEVICE_JOURNAL_IMPORT: spec('SUPERVISOR'),
  FORCE_CENTRAL_AUTHORITY: spec('OPERATOR_ADMIN'),
  KYC_REVOCATION: spec('OPERATOR_ADMIN', 'ORGANIZER_ADMIN'),
  // Registre de l'API (`requiredRole`) ; le tableau §3.2 les chiffre « rôle de l'opération » ou ne les cite pas.
  PSP_CONFIGURATION: api('OPERATOR_ADMIN'), // psp-configurations/psp-configuration-action.ts
  DESK_DEBT_WRITEOFF: api('PLATFORM_ADMIN'), // cash-sessions/desk-debt-writeoff-action.ts
  CASH_DEPOSIT: api('ORGANIZER_ADMIN', 'OPERATOR_ADMIN'), // cash-sessions/cash-deposit-action.ts
  WALLET_UNBLOCK: api('OPERATOR_ADMIN'), // 14m (ADR-334) : deux administrateurs du prestataire ; chargebacks/wallet-unblock-action.ts
  SALE_REVERSAL: spec('SUPERVISOR', 'ORGANIZER_ADMIN'), // SPEC §3.2 (ADR-122) ; reversals/sale-reversal-action.ts
  EVENT_GO_LIVE: api('ORGANIZER_ADMIN'), // events/status/go-live-action.ts
  EVENT_SETTLE: api('ORGANIZER_ADMIN'), // events/status/closing-actions.ts
  EVENT_CLOSE: api('ORGANIZER_ADMIN'), // events/status/closing-actions.ts
  // Prestataire (plafond) ou organisateur (politique) selon la charge : l'API ne liste que ce que la personne décide.
  OFFLINE_LIMITS_CHANGE: api('OPERATOR_ADMIN', 'ORGANIZER_ADMIN'), // offline/policy/offline-limits-action.ts
  EVENT_SETTINGS_CHANGE: api('ORGANIZER_ADMIN'), // events/event-approval-actions.ts
  EVENT_OPERATOR_SETTINGS_CHANGE: api('OPERATOR_ADMIN'), // events/event-approval-actions.ts
  PARTICIPATION_CHANGE: api('ORGANIZER_ADMIN'), // events/participations/participation-approval-actions.ts
  FEE_RULE_CHANGE: api('ORGANIZER_ADMIN'), // events/participations/participation-approval-actions.ts
  CONTRACT_VERSION: api('OPERATOR_ADMIN'), // organization/tenant/contracts.service.ts
  PLATFORM_CONTRACT_VERSION: api('PLATFORM_ADMIN'), // organization/platform/platform-approval-actions.ts
  JURISDICTION_LIMITS_CHANGE: api('PLATFORM_ADMIN'), // organization/platform/platform-approval-actions.ts
  TAG_KEY_CREATE: api('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
  TAG_DEK_ROTATE: api('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
  TAG_KEY_RETIRE: api('OPERATOR_ADMIN'), // media/keys/key-approval-actions.ts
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
