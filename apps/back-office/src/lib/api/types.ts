import type { components, operations } from '@cashless/contracts';

/**
 * Les 139 opérations de la liste fermée du relais (`contracts/bff-operations.md` : premier lot,
 * second lot et
 * 22 de la mission 14d, 15 de la mission 14e, 31 de la mission 14f, 4 de la mission 14h, 16 de la mission 14i). Copie navigateur de la
 * liste serveur `BFF_OPERATIONS` (WP04) : ce module ne doit pas importer le code serveur. Chaque nom est
 * vérifié par le compilateur contre `operations` du contrat.
 */
export type BffOperationId = Extract<
  keyof operations,
  | 'getStaffProfile'
  | 'listEvents'
  | 'getEvent'
  | 'getResolvedEventConfig'
  | 'listEventSales'
  | 'getSale'
  | 'listAnomalies'
  | 'listAuditEvents'
  | 'classifyAnomaly'
  | 'searchMedia'
  | 'getWalletOverview'
  | 'searchCustomerByPhone'
  | 'listDevices'
  | 'getDevice'
  | 'listEventBlockedVendors'
  | 'getMediaBatch'
  | 'listPhoneModels'
  | 'listApprovalRequests'
  | 'getApprovalRequest'
  | 'getPartyStatement'
  | 'getEventRemainingBalances'
  | 'listCashSessions'
  | 'getCashSession'
  | 'listPayoutEntitlements'
  | 'listPayouts'
  | 'getLedgerReconciliation'
  | 'exportAccounting'
  | 'approveApprovalRequest'
  | 'rejectApprovalRequest'
  | 'suspendDevice'
  | 'reactivateDevice'
  | 'revokeDevice'
  | 'listMedia'
  | 'getMediaAdmin'
  | 'blacklistMedia'
  | 'reportMediaLost'
  | 'recoverMedia'
  | 'requestMediaReinstatement'
  | 'createKycVerification'
  | 'revokeKycVerification'
  | 'getPlatformIdentitySettings'
  | 'listPlatformConfigVersions'
  | 'createPlatformConfigVersion'
  | 'listOperatorConfigVersions'
  | 'createOperatorConfigVersion'
  | 'listOrganizers'
  | 'listOrganizerConfigVersions'
  | 'createOrganizerConfigVersion'
  | 'listPspConfigurations'
  | 'getPspConfiguration'
  | 'createPspConfiguration'
  | 'requestPspConfigurationChange'
  | 'importAccountStatement'
  | 'listStatementLines'
  | 'matchStatementLine'
  | 'getPlatformCashPosition'
  | 'listOperators'
  | 'createOperator'
  | 'getOperator'
  | 'listPlatformContracts'
  | 'createPlatformContract'
  | 'createPlatformContractVersion'
  | 'listJurisdictionProfiles'
  | 'getJurisdictionProfile'
  | 'createJurisdictionProfile'
  | 'createJurisdictionProfileVersion'
  | 'createOrganizer'
  | 'getOrganizer'
  | 'listOrganizerContracts'
  | 'createOrganizerContract'
  | 'createOrganizerContractVersion'
  | 'listTagKeys'
  | 'getTagKey'
  | 'requestTagKey'
  | 'requestDekRotation'
  | 'requestTagKeyRetirement'
  | 'listTagKeyJobs'
  | 'createEvent'
  | 'updateEvent'
  | 'getEventStatusConditions'
  | 'transitionEventStatus'
  | 'listEventClosingSteps'
  | 'previewEventClosingStep'
  | 'executeEventClosingStep'
  | 'getEventOfflineRisk'
  | 'getEventOfflinePolicy'
  | 'setEventOfflinePolicy'
  | 'getDeviceOfflinePolicy'
  | 'setDeviceOfflinePolicy'
  | 'getMerchant'
  | 'listUsers'
  | 'listMerchants'
  | 'createMerchant'
  | 'listParticipations'
  | 'createParticipation'
  | 'listPointsOfSale'
  | 'listMerchantEvents'
  | 'createPointOfSale'
  | 'getCatalog'
  | 'createCatalogCategory'
  | 'createCatalogItem'
  | 'createDeviceEnrollmentCode'
  | 'listDeviceEnrollmentCodes'
  | 'createUser'
  | 'grantRole'
  | 'revokeRole'
  | 'listMediaBatches'
  | 'createMediaBatch'
  | 'setMediaBatchStatus'
  | 'getMediaBatchInventory'
  | 'requestPayoutBatch'
  | 'confirmPayout'
  | 'exportPayoutBatch'
  | 'closeCashSession'
  | 'listVendors'
  | 'createVendor'
  | 'setVendorStatus'
  | 'setVendorPin'
  | 'getOperatorDashboard'
  | 'getOperatorAppLedger'
  | 'getOperatorEmailSettings'
  | 'setOperatorEmailSettings'
  | 'sendOperatorTestEmail'
  | 'listEventStandCalls'
  | 'getStandCall'
  | 'takeStandCall'
  | 'closeStandCall'
  | 'listRoyaltyLines'
  | 'getRoyaltyLine'
  | 'validateRoyaltyLine'
  | 'blockRoyaltyLine'
  | 'unblockRoyaltyLine'
  | 'confirmRoyaltyPayment'
  | 'contestRoyaltyLine'
  | 'getRoyaltyContestDelay'
  | 'setRoyaltyContestDelay'
  | 'listClosedDays'
  | 'addClosedDay'
  | 'removeClosedDay'
>;

type OkStatus = 200 | 201 | 202;
type JsonBody<R> = R extends { content: { 'application/json': infer B } } ? B : never;
type OkResponses<R> = { [S in Extract<keyof R, OkStatus>]: JsonBody<R[S]> }[Extract<
  keyof R,
  OkStatus
>];

/** Corps JSON de la première réponse 2xx (200, 201 ou 202) de l'opération du contrat. */
export type Ok<Op extends keyof operations> = operations[Op] extends { responses: infer R }
  ? OkResponses<R>
  : never;

/** Profil de la personne du personnel (schéma du contrat). */
export type StaffProfile = components['schemas']['StaffProfile'];

/** Forme commune des pages à curseur du contrat. */
export interface CursorPage<T> {
  data: T[];
  next_cursor?: string | null;
  has_more: boolean;
}
