// TOPUP (recharge par PSP), TOPUP_CASH (espèces) et TOPUP_OTHER (payée hors du système) — SPECIFICATION §5.4.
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

/** Compte de passage de la conversion de l'argent reçu en UV (ADR-313). */
const CONVERSION = 'C-CONVERSION';

/**
 * Le montant `credited` crédité au portefeuille entre par `C-CONVERSION` (crédit : l'argent reçu),
 * puis en sort (débit : conversion en UV 1 pour 1) vers le portefeuille. Les frais n'y passent
 * jamais.
 */
function creditWallet(lines: Line[], walletId: string, credited: bigint): void {
  push(lines, money(CONVERSION), -credited);
  push(lines, money(CONVERSION), credited);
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
    creditWallet(lines, walletId, amount - pspFee);
    const from = lines.length;
    creditWithTax(lines, pspFee, config.taxBps, org('ORG_FFEST'), org('ORG_TAX'));
    tagFee(lines, from, config.pspFees[channel]);
  } else {
    creditWallet(lines, walletId, amount);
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
  creditWallet(lines, walletId, amount);
  return balanced(lines);
}

/** Moyen « Autre » → suffixe de son compte d'argent `A-AUTRE-<suffixe>` (mêmes que la base). */
export const OTHER_METHOD_SUFFIXES = {
  WAVE: 'WAVE',
  ORANGE_MONEY: 'OM',
  CARD_TPE: 'TPE',
  BANK_TRANSFER: 'VIREMENT',
  OTHER: 'DIVERS',
} as const;
export type OtherMethod = keyof typeof OTHER_METHOD_SUFFIXES;

export interface TopupOtherPayload {
  walletId: string;
  otherMethod: OtherMethod;
  amount: bigint;
}

/** ADR-351 : `A-AUTRE-<moyen>`, conversion, `L-WAL-P` ; aucun découpage. */
export function buildTopupOther(
  command: LedgerCommand<'TOPUP_OTHER', TopupOtherPayload>,
  _ctx: BuildContext,
): Line[] {
  const { walletId, otherMethod, amount } = command.payload;
  requireId(walletId, 'portefeuille');
  requirePositive(amount, 'recharge « Autre »');
  const lines: Line[] = [];
  push(lines, money(`A-AUTRE-${requireId(OTHER_METHOD_SUFFIXES[otherMethod], 'moyen')}`), amount);
  creditWallet(lines, walletId, amount);
  return balanced(lines);
}
