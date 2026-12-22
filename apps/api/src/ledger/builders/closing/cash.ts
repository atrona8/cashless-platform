// CASH_CLOSE, CASH_DEPOSIT, PSP_SETTLEMENT — mouvements entre comptes d'argent (SPECIFICATION §5.4).
import {
  BuildError,
  money,
  partyAccounts,
  type BuildContext,
  type LedgerCommand,
  type Line,
} from '../../types';
import { balanced, push, requireId, requirePositive } from '../festival/lines';
import { OTHER_METHOD_SUFFIXES, type OtherMethod } from '../festival/topup';

export interface CashClosePayload {
  cashDesk: string;
  /** Espèces comptées à la fermeture. */
  counted: bigint;
  /** Solde théorique de la caisse. */
  expected: bigint;
  /** Moyens « Autre » utilisés dans la session : attendu et total déclaré (ADR-351). */
  others?: readonly { method: OtherMethod; expected: bigint; declared: bigint }[];
}

/**
 * Fermeture de caisse : le compté et les totaux « Autre » déclarés partent en transit, la caisse et
 * les comptes `A-AUTRE-*` sont soldés au théorique ; l'écart total (manque ou surplus) va aux
 * pertes de `cash_diff_bearer`.
 */
export function buildCashClose(
  command: LedgerCommand<'CASH_CLOSE', CashClosePayload>,
  ctx: BuildContext,
): Line[] {
  const { cashDesk, counted, expected, others = [] } = command.payload;
  // Théorique nul accepté (surplus seul) ; compté nul accepté (manque total) ; les deux nuls : rien à écrire.
  if (expected < 0n)
    throw new BuildError('VALIDATION_FAILED', 'solde théorique de la caisse : montant négatif');
  if (counted < 0n) throw new BuildError('VALIDATION_FAILED', 'espèces comptées : montant négatif');
  for (const other of others) {
    if (other.expected < 0n || other.declared < 0n)
      throw new BuildError('VALIDATION_FAILED', `moyen ${other.method} : montant négatif`);
    if (!Object.hasOwn(OTHER_METHOD_SUFFIXES, other.method))
      throw new BuildError('VALIDATION_FAILED', 'moyen « Autre » inconnu');
  }
  if (
    counted === 0n &&
    expected === 0n &&
    others.every((o) => o.expected === 0n && o.declared === 0n)
  )
    throw new BuildError(
      'VALIDATION_FAILED',
      'fermeture de caisse sans écriture : compté et théorique nuls',
    );
  const { config } = ctx;
  const { org, ope } = partyAccounts(config);
  const lines: Line[] = [];
  const declared = others.reduce((sum, o) => sum + o.declared, 0n);
  const otherExpected = others.reduce((sum, o) => sum + o.expected, 0n);
  push(lines, money('A-TRANSIT'), counted + declared);
  // Manque : débit des pertes ; surplus : crédit du même compte.
  push(
    lines,
    config.cashDiffBearer === 'OPERATOR' ? ope('OPE_PERTES') : org('ORG_PERTES'),
    expected + otherExpected - counted - declared,
  );
  push(lines, money(`A-CAISSE-${requireId(cashDesk, 'caisse')}`), -expected);
  for (const o of others)
    push(lines, money(`A-AUTRE-${OTHER_METHOD_SUFFIXES[o.method]}`), -o.expected);
  return balanced(lines);
}

export interface CashDepositPayload {
  amount: bigint;
}

export function buildCashDeposit(
  command: LedgerCommand<'CASH_DEPOSIT', CashDepositPayload>,
  _ctx: BuildContext,
): Line[] {
  const amount = requirePositive(command.payload.amount, 'dépôt d’espèces');
  return balanced([
    { account: money('A-BANQUE'), amount },
    { account: money('A-TRANSIT'), amount: -amount },
  ]);
}

export interface PspSettlementPayload {
  channel: string;
  /** Montant net reçu du PSP. */
  net: bigint;
}

export function buildPspSettlement(
  command: LedgerCommand<'PSP_SETTLEMENT', PspSettlementPayload>,
  _ctx: BuildContext,
): Line[] {
  const { channel, net } = command.payload;
  requirePositive(net, 'versement PSP');
  return balanced([
    { account: money('A-BANQUE'), amount: net },
    { account: money(`A-PSP-${requireId(channel, 'canal PSP')}`), amount: -net },
  ]);
}

export interface DeskDebtToOperatorPayload {
  amount: bigint;
}

/**
 * Passage en créance sur le prestataire de la dette du guichet (modèle `PLATFORM`, ADR-313) : la dette
 * (`A-TRANSIT`, crédit) devient une perte du prestataire (`L-OPE-PERTES`, débit). Source `BACKOFFICE`, deux
 * personnes et délai : contrôlés par la base ; seules ces deux lignes sont imposées ici.
 */
export function buildDeskDebtToOperator(
  command: LedgerCommand<'DESK_DEBT_TO_OPERATOR', DeskDebtToOperatorPayload>,
  ctx: BuildContext,
): Line[] {
  const amount = requirePositive(command.payload.amount, 'passage en créance');
  const { ope } = partyAccounts(ctx.config);
  return balanced([
    { account: ope('OPE_PERTES'), amount },
    { account: money('A-TRANSIT'), amount: -amount },
  ]);
}
