/**
 * Les 16 ajouts de la mission 14k (liste en dur : nom, méthode du contrat, chemin) : les quatre opérations ajoutées
 * au contrat (ADR-330) et douze opérations existantes ouvertes au relais pour les écrans nouveaux
 * (`kitty-specs/back-office-finition-01M9DCFY/contracts/interfaces-lots.md` §2).
 */
export const ADDED_14K = [
  ['listPlatformAdmins', 'GET', '/platform/admins'],
  ['revokePlatformAdmin', 'POST', '/platform/admins/{assignment_id}/revoke'],
  ['createPlatformAdmin', 'POST', '/platform-admins'],
  ['listKycVerifications', 'GET', '/kyc-verifications'],
  ['listCashDeposits', 'GET', '/ledgers/{ledger_id}/cash-deposits'],
  ['requestCashDeposit', 'POST', '/ledgers/{ledger_id}/cash-deposits/approval-requests'],
  ['getDeskDebt', 'GET', '/ledgers/{ledger_id}/desk-debt'],
  ['requestDeskDebtWriteoff', 'POST', '/ledgers/{ledger_id}/desk-debt-writeoffs/approval-requests'],
  ['listFeeRules', 'GET', '/operators/{operator_id}/fee-rules'],
  ['createFeeRule', 'POST', '/operators/{operator_id}/fee-rules'],
  ['replaceFeeRule', 'POST', '/operators/{operator_id}/fee-rules/{fee_rule_id}/replacements'],
  ['waiveSeqGap', 'POST', '/devices/{device_id}/seq-gaps/{seq}/waive'],
  ['importDeviceJournal', 'POST', '/devices/{device_id}/journal-imports'],
  ['getDeviceJournalImport', 'GET', '/devices/{device_id}/journal-imports/{import_id}'],
  ['getEventPspSelections', 'GET', '/events/{event_id}/psp-selections'],
  ['setEventPspSelection', 'PUT', '/events/{event_id}/psp-selections/{method}'],
] as const;
