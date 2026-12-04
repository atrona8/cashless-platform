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

/** Compte de passage de la conversion de l'argent reçu en UV (modèle `PLATFORM`, ADR-313). */
const CONVERSION = 'C-CONVERSION';

/**
 * Modèle `PLATFORM` : le montant `credited` crédité au portefeuille entre par `C-CONVERSION` (crédit : l'argent
 * reçu), puis en sort (débit : conversion en UV 1 pour 1) vers le portefeuille. Les frais n'y passent jamais.
 * Modèle `LEGACY` : crédit direct du portefeuille.
 */
function creditWallet(lines: Line[], ctx: BuildContext, walletId: string, credited: bigint): void {
  if (ctx.fundsModel === 'PLATFORM') {
    push(lines, money(CONVERSION), -credited);
    push(lines, money(CONVERSION), credited);
  }
  push(lines, wallet(walletId, 'P'), -credited);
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
    creditWallet(lines, ctx, walletId, amount - pspFee);
    const from = lines.length;
    creditWithTax(lines, pspFee, config.taxBps, org('ORG_FFEST'), org('ORG_TAX'));
    tagFee(lines, from, config.pspFees[channel]);
  } else {
    creditWallet(lines, ctx, walletId, amount);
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
  ctx: BuildContext,
): Line[] {
  const { walletId, cashDesk, amount } = command.payload;
  requireId(walletId, 'portefeuille');
  requirePositive(amount, 'recharge en espèces');
  const lines: Line[] = [];
  push(lines, money(`A-CAISSE-${requireId(cashDesk, 'caisse')}`), amount);
  creditWallet(lines, ctx, walletId, amount);
  return balanced(lines);
}
