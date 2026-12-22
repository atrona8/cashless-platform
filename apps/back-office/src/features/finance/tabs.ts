import type { OperationId } from '@/generated/operation-roles';

export const FINANCE_TABS = [
  { key: 'statement', ops: ['getPartyStatement'] },
  { key: 'balances', ops: ['getEventRemainingBalances'] },
  { key: 'cash', ops: ['listCashSessions'] },
  { key: 'payouts', ops: ['listPayoutEntitlements', 'listPayouts'] },
  { key: 'reconciliation', ops: ['getLedgerReconciliation', 'listOtherPaymentGaps'] },
  { key: 'export', ops: ['exportAccounting'] },
] as const satisfies ReadonlyArray<{ key: string; ops: readonly OperationId[] }>;

export type FinanceTab = (typeof FINANCE_TABS)[number]['key'];
