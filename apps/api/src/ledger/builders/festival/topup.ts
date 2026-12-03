// TOPUP (recharge par PSP) et TOPUP_CASH (recharge en espèces) — SPECIFICATION §5.4.
import { fee } from '@cashless/shared-rules';
import {
  money,
  partyAccounts,
  wallet,
  type BuildContext,
  type LedgerCommand,
  type Line,
} from '../../types';
import { balanced, creditWithTax, push, requireId, requirePositive, tagFee } from './lines';

export interface TopupPayload {
  walletId: string;
  /** Canal PSP : WAVE, OM, CARTE… (compte d'argent `A-PSP-<canal>`). */
  channel: string;
  amount: bigint;
}

export function buildTopup(
  command: LedgerCommand<'TOPUP', TopupPayload>,
  ctx: BuildContext,
): Line[] {
  const { walletId, channel, amount } = command.payload;
  requireId(walletId, 'portefeuille');
  requirePositive(amount, 'recharge');
  const { config } = ctx;
  const { org, ope } = partyAccounts(config);
  const psp = money(`A-PSP-${requireId(channel, 'canal PSP')}`);
  const pspFee = fee(amount, config.pspFees[channel] ?? {});
  const lines: Line[] = [];
  push(lines, psp, amount);
  if (config.pspFeeBearer === 'CUSTOMER') {
    // Le festivalier paie les frais : portefeuille crédité du net, frais facturés par l'organisateur (HT + taxe).
    push(lines, wallet(walletId, 'P'), -(amount - pspFee));
    const from = lines.length;
    creditWithTax(lines, pspFee, config.taxBps, org('ORG_FFEST'), org('ORG_TAX'));
    tagFee(lines, from, config.pspFees[channel]);
  } else {
    push(lines, wallet(walletId, 'P'), -amount);
    const from = lines.length;
    push(lines, config.pspFeeBearer === 'ORGANIZER' ? org('ORG_FPSP') : ope('OPE_FPSP'), pspFee);
    push(lines, psp, -pspFee);
    tagFee(lines, from, config.pspFees[channel]);
  }
  return balanced(lines);
}

export interface TopupCashPayload {
  walletId: string;
  /** Caisse : compte d'argent `A-CAISSE-<caisse>`. */
  cashDesk: string;
  amount: bigint;
}

/** Caisse et `L-WAL-P` pour tout le montant ; au-delà du plafond, la base refuse (CL008), sans découpage. */
export function buildTopupCash(
  command: LedgerCommand<'TOPUP_CASH', TopupCashPayload>,
  _ctx: BuildContext,
): Line[] {
  const { walletId, cashDesk, amount } = command.payload;
  requireId(walletId, 'portefeuille');
  requirePositive(amount, 'recharge en espèces');
  const lines: Line[] = [];
  push(lines, money(`A-CAISSE-${requireId(cashDesk, 'caisse')}`), amount);
  push(lines, wallet(walletId, 'P'), -amount);
  return balanced(lines);
}
