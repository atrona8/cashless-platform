// Contrôles de saisie d'une demande de perte « Autre » (confort : l'API reste seule juge).
import { fractionDigitsOf, parseAmountMinor } from '@/features/cash-deposits/amount';

export const REASON_MIN = 3;
export const REASON_MAX = 500;

export type LossError = 'amount' | 'amountMax' | 'reason' | 'reasonLine';

/** Montant en unités de la devise, tel qu'il se saisit (prérempli avec le montant de l'achat). */
export function amountText(minor: number, currency: string): string {
  const digits = fractionDigitsOf(currency);
  return (minor / 10 ** digits).toFixed(digits);
}

export function checkReason(input: string): 'reason' | 'reasonLine' | undefined {
  if (/[\r\n\u2028\u2029]/.test(input)) return 'reasonLine';
  const { length } = input.trim();
  return length < REASON_MIN || length > REASON_MAX ? 'reason' : undefined;
}

export function checkLoss(
  input: { amount: string; reason: string },
  purchase: { amount: number; currency: string },
): { amount?: LossError; reason?: LossError; body?: { amount: number; reason: string } } {
  const minor = parseAmountMinor(input.amount, purchase.currency);
  const reason = input.reason.trim();
  const amount: LossError | undefined =
    minor === null ? 'amount' : minor > purchase.amount ? 'amountMax' : undefined;
  const bad = checkReason(input.reason);
  if (amount || bad || minor === null) return { amount, reason: bad };
  return { body: { amount: minor, reason } };
}
