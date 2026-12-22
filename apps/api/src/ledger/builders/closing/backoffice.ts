// ANOMALY_RESOLUTION, ADJUSTMENT, BREAKAGE — SPECIFICATION §5.4, §12.1 (ADR-67, ADR-75).
import { splitShare } from '@cashless/shared-rules';
import {
  BuildError,
  legalBreakage,
  money,
  partyAccounts,
  suspense,
  wallet,
  type BuildContext,
  type LedgerCommand,
  type Line,
} from '../../types';
import { balanced, push, requireId, requirePositive } from '../festival/lines';

/** Écriture manuelle : source `BACKOFFICE`, auteur et valideur présents et distincts (deux personnes). */
export function requireBackoffice(command: LedgerCommand): void {
  if (command.source !== 'BACKOFFICE') {
    throw new BuildError('VALIDATION_FAILED', `${command.type} : source BACKOFFICE obligatoire`);
  }
  requireApprovers(command);
}

/** Toute commande `BACKOFFICE` porte un auteur et un valideur distincts (contrainte de journal_transaction). */
export function requireApprovers(command: LedgerCommand): void {
  if (!command.createdBy || !command.approvedBy || command.createdBy === command.approvedBy) {
    throw new BuildError('VALIDATION_FAILED', 'back-office : auteur et valideur distincts requis');
  }
}

export interface AnomalyResolutionPayload {
  amount: bigint;
}

/** Perte hors ligne : le compte d'attente est soldé par les pertes de `offline_loss_bearer`. */
export function buildAnomalyResolution(
  command: LedgerCommand<'ANOMALY_RESOLUTION', AnomalyResolutionPayload>,
  ctx: BuildContext,
): Line[] {
  requireBackoffice(command);
  const amount = requirePositive(command.payload.amount, 'résolution d’anomalie');
  const { config } = ctx;
  const { org, ope } = partyAccounts(config);
  return balanced([
    {
      account: config.offlineLossBearer === 'OPERATOR' ? ope('OPE_PERTES') : org('ORG_PERTES'),
      amount,
    },
    { account: suspense(), amount: -amount },
  ]);
}

/**
 * Perte confirmée d'un achat « Autre » (ADR-351) : la commande ne donne que le montant ; le payeur
 * vient du contrat (`cash_diff_bearer`), jamais de l'appelant.
 */
export interface OtherPaymentLossPayload {
  kind: 'OTHER_PAYMENT_LOSS';
  amount: bigint;
}

export type AdjustmentPayload = { kind?: never; lines: Line[] } | OtherPaymentLossPayload;

/** Ajustement (lignes de la commande, ou perte « Autre ») ; motif dans `metadata.reason`. */
export function buildAdjustment(
  command: LedgerCommand<'ADJUSTMENT', AdjustmentPayload>,
  ctx: BuildContext,
): Line[] {
  requireBackoffice(command);
  const reason = command.metadata?.['reason'];
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw new BuildError('VALIDATION_FAILED', 'ajustement : motif obligatoire (metadata.reason)');
  }
  if (command.payload.kind === 'OTHER_PAYMENT_LOSS') {
    const amount = requirePositive(command.payload.amount, 'perte d’un achat « Autre »');
    const { org, ope } = partyAccounts(ctx.config);
    return balanced([
      {
        account: ctx.config.cashDiffBearer === 'OPERATOR' ? ope('OPE_PERTES') : org('ORG_PERTES'),
        amount,
      },
      { account: money('A-TRANSIT'), amount: -amount },
    ]);
  }
  const lines = command.payload.lines ?? [];
  const sum = lines.reduce((total, line) => total + line.amount, 0n);
  if (lines.length < 2 || sum !== 0n || lines.some((line) => line.amount === 0n)) {
    throw new BuildError(
      'VALIDATION_FAILED',
      'ajustement : au moins deux lignes non nulles, de somme nulle',
    );
  }
  return lines.map((line) => ({ ...line }));
}

export interface BreakagePayload {
  /** Soldes payés restants (positif = disponible du festivalier), versés en casse. */
  wallets: { walletId: string; paid: bigint }[];
}

/** Casse : soldes payés des portefeuilles, partagés selon la destination légale. */
export function buildBreakage(
  command: LedgerCommand<'BREAKAGE', BreakagePayload>,
  ctx: BuildContext,
): Line[] {
  const { config } = ctx;
  if (config.breakageDestination === 'NONE')
    throw new BuildError('VALIDATION_FAILED', 'casse : destination NONE, aucune casse');
  const { org, ope } = partyAccounts(config);
  const lines: Line[] = [];
  for (const item of command.payload.wallets ?? []) {
    requireId(item.walletId, 'portefeuille');
    push(lines, wallet(item.walletId, 'P'), item.paid);
  }
  const total = requirePositive(
    lines.reduce((sum, line) => sum + line.amount, 0n),
    'casse',
  );
  if (config.breakageDestination === 'LEGAL_ACCOUNT') {
    push(lines, legalBreakage(), -total);
  } else if (config.breakageDestination === 'OPERATOR') {
    // Décision du porteur : toute la casse au prestataire, `breakage_organizer_bps` ignoré.
    push(lines, ope('OPE_CASSE'), -total);
  } else {
    const [organizer, operator] = splitShare(total, config.breakageOrganizerBps);
    push(lines, org('ORG_CASSE'), -organizer);
    push(lines, ope('OPE_CASSE'), -operator);
  }
  return balanced(lines);
}
