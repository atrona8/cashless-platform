// CHARGEBACK (contestation carte, ADR-77) — SPECIFICATION §5.4. Le remboursement du solde est retiré (ADR-302).
import {
  BuildError,
  money,
  partyAccounts,
  wallet,
  type BuildContext,
  type LedgerCommand,
  type Line,
} from '../../types';
import { balanced, push, requireId, requirePositive } from './lines';

export interface ChargebackPayload {
  walletId: string;
  /** Canal PSP contesté (compte `A-PSP-<canal>`). */
  channel: string;
  amount: bigint;
}

/** Le portefeuille paie jusqu'à son solde payé ; le reste va aux pertes de `contract.chargeback_bearer`. */
export function buildChargeback(
  command: LedgerCommand<'CHARGEBACK', ChargebackPayload>,
  ctx: BuildContext,
): Line[] {
  const { walletId, channel, amount } = command.payload;
  requireId(walletId, 'portefeuille');
  requirePositive(amount, 'contestation');
  const { config, balances } = ctx;
  if (!balances)
    throw new BuildError('VALIDATION_FAILED', 'contestation : soldes du portefeuille non fournis');
  const { org, ope } = partyAccounts(config);
  const available = balances.paid > 0n ? balances.paid : 0n;
  const fromWallet = amount < available ? amount : available;
  const lines: Line[] = [];
  push(lines, wallet(walletId, 'P'), fromWallet);
  push(
    lines,
    config.chargebackBearer === 'OPERATOR' ? ope('OPE_PERTES') : org('ORG_PERTES'),
    amount - fromWallet,
  );
  push(lines, money(`A-PSP-${requireId(channel, 'canal PSP')}`), -amount);
  return balanced(lines);
}
