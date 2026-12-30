// Correction ou annulation d'une recharge en espèces au guichet (`correctDeskTopup` ; mission RE, lot WP04 ;
// ADR-471, ADR-475 ; SPEC §11.2). À FAIRE RELIRE PAR UNE PERSONNE : grand livre, argent, double validation.
//
// UNE transaction, dans l'ordre d'interfaces.md §3 : terminal FOR UPDATE → autorisation, mode `TOPUP_DESK`,
// autorité de débit → session de caisse de la personne → bracelet relu → jeton du superviseur consommé →
// `begin_cash_topup_correction` → bonne recharge (mode `CORRECT`, sans frais ni caution) → annulation →
// rattachement des deux à la session → `finish_cash_topup_correction` → numéro du terminal → message
// au festivalier (WP06) → audit → COMMIT.
// La bonne recharge passe AVANT l'annulation : le solde n'est jamais négatif à un instant (R2).
//
// Les règles (recharge annulable, une seule fois, session, caissier, terminal, bracelet, statut de l'événement,
// montant, superviseur distinct et jeton lié) sont celles de la base : elles ne sont pas recopiées ici.
import { Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import { consumeOnsiteApproval, type OnsiteRequest } from '../../approval/onsite/onsite-approval';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { assertDeviceMode, type DeviceContext } from '../../device-identity/device-identity.port';
import { ActivationFeeService } from '../../activation-fee/activation-fee.service';
import { ProblemException } from '../../errors/problem';
import { resolveProblem } from '../../errors/problem.filter';
import { isSqlError } from '../../errors/sqlstate-map';
import type { Language } from '../../http/language';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { LedgerEngineService } from '../../ledger/ledger-engine.service';
import { ActivationService } from '../../media/lifecycle/activation.service';
import { CounterAccess, requireCashSession } from '../../media/lifecycle/counter-access';
import { DeferredAudit } from '../../media/lifecycle/deferred-audit';
import { DepositService } from '../../media/lifecycle/deposit.service';
import { lockCounterMedia } from '../../media/lifecycle/release.service';
import { TapRefused, TapService } from '../../media/taps/tap.service';
import { tapProblem, type TapInput } from '../../media/taps/taps.dto';
import { conflict, invalid, isUuid, requireUuid } from '../../organization/platform/platform.dto';
import { DeviceSeqRegistry, isRegistrable } from '../../payments/device-seq-registry';
import { assertAuthorityEpoch } from '../../payments/operation-time';
import { correctionContent, parseCorrection, type CorrectionInput } from './desk-correction.dto';

const CASH_ACCOUNT_PREFIX = 'A-CAISSE-';

export interface CorrectionArgs {
  req: Request;
  device: DeviceContext;
  seq: bigint;
  key: string;
  /** Recharge visée, telle que reçue dans le chemin. */
  transactionId: string;
  body: unknown;
  authorityEpoch: string | undefined;
  language: Language;
}

export interface CorrectionResult {
  correction_id: string;
  reversal_transaction_id: string;
  corrected_transaction_id: string | null;
  old_amount: number;
  new_amount: number | null;
  currency: string;
  balance_after: { spendable: number; paid: number; promo: number };
}

interface Progress {
  input: CorrectionInput | null;
  walletId: string | null;
  mediaId: string | null;
  eventId: string | null;
  audit: AuditContext | null;
}

/** Refus `INSUFFICIENT_FUNDS` : dit ce qui reste possible, sans solde ni théorique de caisse (FR-005). */
const SHORT_BALANCE = {
  CANCEL: {
    fr: 'Annulation refusée : une partie de cette recharge a déjà été dépensée ou retenue. Une correction à un montant plus petit que l’ancien reste possible.',
    en: 'Cancellation refused: part of this top-up has already been spent or withheld. A correction to an amount lower than the old one is still possible.',
  },
  CORRECT: {
    fr: 'Montant corrigé trop petit : une partie de la recharge a déjà été dépensée ou retenue. Un montant corrigé plus grand, inférieur à l’ancien, reste possible.',
    en: 'Corrected amount too low: part of the top-up has already been spent or withheld. A higher corrected amount, below the old one, is still possible.',
  },
  NONE: {
    fr: 'Le solde de ce bracelet ne permet ni d’annuler ni de corriger cette recharge.',
    en: 'The balance of this wristband allows neither cancelling nor correcting this top-up.',
  },
} as const;

@Injectable()
export class DeskCorrectionService {
  private readonly log = new Logger(DeskCorrectionService.name);

  constructor(
    private readonly counter: CounterAccess,
    private readonly taps: TapService,
    private readonly engine: LedgerEngineService,
    private readonly activation: ActivationService,
    private readonly fees: ActivationFeeService,
    private readonly deposits: DepositService,
    private readonly audit: AuditService,
    private readonly registry: DeviceSeqRegistry,
    private readonly tenant: TenantTx,
  ) {}

  async correct(
    args: CorrectionArgs,
    tx: IdempotentTx,
  ): Promise<{ result: CorrectionResult; mediaId: string; audit: AuditContext }> {
    const progress: Progress = {
      input: null,
      walletId: null,
      mediaId: null,
      eventId: null,
      audit: null,
    };
    try {
      progress.input = parseCorrection(args.body);
      const input = progress.input;
      const result = await tx.run((client) => this.write(client, args, input, progress));
      return { result, mediaId: progress.mediaId!, audit: progress.audit! };
    } catch (error) {
      return this.refuse(error, args, progress);
    }
  }

  /**
   * Après la bonne recharge (`TOPUP_CASH`) : une ancienne caution `DUE` se prend comme après toute recharge
   * (SPEC §7.9), dans une transaction distincte ; son échec n'altère ni la correction ni la réponse.
   */
  async afterCorrection(operatorId: string, mediaId: string, audit: AuditContext): Promise<void> {
    try {
      await this.deposits.takeDueDeposit(operatorId, mediaId, audit);
    } catch (error) {
      const problem = resolveProblem(error);
      this.log.warn(`caution due non prise : media_id=${mediaId} code=${problem.code}`);
    }
  }

  // ------------------------------------------------------------------------------ l'écriture

  private async write(
    client: TxClient,
    args: CorrectionArgs,
    input: CorrectionInput,
    progress: Progress,
  ): Promise<CorrectionResult> {
    const { device, language } = args;
    const wrongTxId = requireUuid(args.transactionId);
    // 1. Terminal pris FOR UPDATE en première instruction (ordre global des verrous) ; heure de la base.
    const clock = await client.query<{ now: Date }>(
      "SELECT clock_timestamp() AS now FROM (SELECT lock_device($1, 'UPDATE') AS ok) l WHERE l.ok",
      [device.deviceId],
    );
    if (!clock.rows[0]) throw new ProblemException('NOT_FOUND');
    const occurredAt = clock.rows[0].now;
    const actor = await this.counter.authorize(client, args.req);
    progress.audit = actor.audit;
    progress.eventId = actor.eventId;
    assertDeviceMode(actor.device, ['TOPUP_DESK']);
    if (input.currency !== actor.currency)
      throw invalid('currency : la devise de l’événement de ce terminal est attendue.');
    // L'opération débite le portefeuille : époque obligatoire, et jamais quand la passerelle détient l'autorité
    // (la garde SQL `CL006` reste le dernier recours).
    const ledger = await client.query<{ authority_epoch: number }>(
      'SELECT authority_epoch FROM ledger WHERE id = $1',
      [actor.ledgerId],
    );
    assertAuthorityEpoch(args.authorityEpoch, Number(ledger.rows[0]!.authority_epoch));
    if (actor.debitAuthority === 'EDGE') throw new ProblemException('DEBIT_AUTHORITY_EDGE');
    // 2. La session de caisse : celle, ouverte, de ce terminal ET de cette personne.
    const session = requireCashSession(actor, language, input.cashSessionId);
    if (!session.code.startsWith(CASH_ACCOUNT_PREFIX))
      throw new Error('compte de la session de caisse : code inattendu');
    await client.query('SELECT lock_own_cash_session($1, $2)', [session.id, actor.userId]);
    // 3. Le bracelet relu : portefeuille verrouillé avant le bracelet (ordre unique, ADR-441).
    await this.fees.lockPresented(
      client,
      input.tap ? { tokenHash: input.tap.tokenHash } : { tapId: input.tapId! },
    );
    const presented = input.tap
      ? await this.taps.registerOrRefuse(client, actor.device, input.tap)
      : await this.taps.byId(client, actor.device, input.tapId!);
    const mediaId = presented.mediaId;
    if (!mediaId) throw new TapRefused('UNKNOWN');
    progress.mediaId = mediaId;
    await lockCounterMedia(client, actor, mediaId);
    // 4. Le jeton du superviseur : consommé ici, annulé avec la transaction si la suite échoue.
    const trail = new DeferredAudit();
    const approval = (args.req as OnsiteRequest).onsiteApproval!;
    const approverId = await consumeOnsiteApproval(client, args.req, trail);
    // 5. La preuve de correction, que seule la base écrit ; elle juge toutes les règles.
    const begun = await client.query<{ id: string }>(
      'SELECT begin_cash_topup_correction($1, $2, $3, $4, $5, $6, $7, $8, $9) AS id',
      [
        wrongTxId,
        input.correctedAmount === null ? null : input.correctedAmount.toString(),
        input.reason,
        session.id,
        device.deviceId,
        mediaId,
        actor.userId,
        approval.jti,
        approval.actHash,
      ],
    );
    const correctionId = begun.rows[0]!.id;
    const wrong = await client.query<{ amount: string; wallet_id: string }>(
      `SELECT (SELECT sum(amount)::text FROM posting WHERE transaction_id = $1 AND account_id = $2) AS amount,
              wallet_id FROM media WHERE id = $3`,
      [wrongTxId, session.accountId, mediaId],
    );
    const oldAmount = BigInt(wrong.rows[0]!.amount);
    const walletId = wrong.rows[0]!.wallet_id;
    progress.walletId = walletId;
    const command = {
      source: 'ONLINE',
      occurredAt,
      ledgerId: actor.ledgerId,
      eventId: actor.eventId,
      currency: actor.currency,
      deviceId: device.deviceId,
      mediaId,
      createdBy: actor.userId,
      approvedBy: approverId,
      metadata: {
        correction_id: correctionId,
        wrong_tx_id: wrongTxId,
        cash_session_id: session.id,
        device_occurred_at: input.occurredAt.toISOString(),
      },
    } as const;
    // 6. La bonne recharge, sans frais d'activation ni caution.
    let correctedTxId: string | null = null;
    if (input.correctedAmount !== null) {
      correctedTxId = this.written(
        await this.engine.execute(client, {
          ...command,
          type: 'TOPUP_CASH',
          idempotencyKey: `cash-topup-correction:${correctionId}:topup`,
          payload: {
            walletId,
            cashDesk: session.code.slice(CASH_ACCOUNT_PREFIX.length),
            amount: input.correctedAmount,
          },
        }),
      );
    }
    // 7. L'annulation : inverse exact de la recharge erronée.
    const reversalId = this.written(
      await this.engine.execute(client, {
        ...command,
        type: 'REVERSAL',
        idempotencyKey: `cash-topup-correction:${correctionId}:reversal`,
        reversesId: wrongTxId,
        payload: {},
      }),
    );
    for (const id of [correctedTxId, reversalId])
      if (id) await client.query('SELECT attach_cash_tx($1, $2)', [session.id, id]);
    await client.query('SELECT finish_cash_topup_correction($1, $2, $3)', [
      correctionId,
      reversalId,
      correctedTxId,
    ]);
    if (presented.tapId) await this.taps.consume(client, presented.tapId, reversalId);
    // 8. Le numéro, dans la même transaction que les écritures.
    const content = correctionContent(args.seq, args.transactionId, args.body);
    if (content === null) throw new Error('contenu du registre : corps non objet après validation');
    await this.registry.accept(client, {
      deviceId: device.deviceId,
      seq: args.seq,
      content,
      transactionId: reversalId,
    });
    const wallet = await this.activation.walletSummary(client, walletId);
    // La caution encore due se prend après le COMMIT (`afterCorrection`) : la réponse, rangée ici pour le
    // rejeu, la retire déjà. Après une annulation, rien n'est pris.
    const due = correctedTxId === null ? 0 : await this.dueDeposit(client, mediaId, wallet.paid);
    // 9. Message au festivalier, liste et alertes (WP06, ADR-475, ADR-476) : mis en file dans la
    // même transaction ; l'envoi a lieu après, hors de l'API, et ne touche jamais l'argent.
    await client.query('SELECT enqueue_cash_correction_message($1)', [correctionId]);
    // 10. Audit en dernier (la chaîne verrouille le partenaire jusqu'au COMMIT).
    await trail.flush(client, this.audit);
    const newAmount = input.correctedAmount === null ? null : Number(input.correctedAmount);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: newAmount === null ? 'CASH_TOPUP_CANCELLED' : 'CASH_TOPUP_CORRECTED',
      objectType: 'cash_topup_correction',
      objectId: correctionId,
      approverId,
      after: {
        cashier_id: actor.userId,
        supervisor_id: approverId,
        device_id: device.deviceId,
        cash_session_id: session.id,
        media_id: mediaId,
        wrong_transaction_id: wrongTxId,
        reversal_transaction_id: reversalId,
        corrected_transaction_id: correctedTxId,
        old_amount: Number(oldAmount),
        new_amount: newAmount,
        currency: actor.currency,
        reason: input.reason,
      },
    });
    return {
      correction_id: correctionId,
      reversal_transaction_id: reversalId,
      corrected_transaction_id: correctedTxId,
      old_amount: Number(oldAmount),
      new_amount: newAmount,
      currency: actor.currency,
      balance_after: {
        spendable: wallet.spendable - due,
        paid: wallet.paid - due,
        promo: wallet.promo,
      },
    };
  }

  /** Montant que `take_deposit` prendra : caution `DUE` de mode C que le solde payé couvre, sinon 0. */
  private async dueDeposit(client: TxClient, mediaId: string, paid: number): Promise<number> {
    const { rows } = await client.query<{ amount: string }>(
      `SELECT b.deposit_amount::text AS amount FROM media m JOIN media_batch b ON b.id = m.batch_id
        WHERE m.id = $1 AND m.deposit_status = 'DUE' AND b.deposit_mode = 'FROM_BALANCE'`,
      [mediaId],
    );
    const amount = Number(rows[0]?.amount ?? 0);
    return paid >= amount ? amount : 0;
  }

  /** Écriture neuve exigée : une clé déjà prise ne lie rien. */
  private written(result: { transactionId?: string | null; replayed?: boolean }): string {
    if (!result.transactionId || result.replayed)
      throw new Error('correction de recharge : écriture non faite');
    return result.transactionId;
  }

  // ------------------------------------------------------------------------------ le refus

  /**
   * Transaction annulée : refus définitif rangé au registre, refus tracé à l'audit (FR-017), puis effets
   * durables d'une lecture suspecte ; l'erreur repart.
   */
  private async refuse(error: unknown, args: CorrectionArgs, progress: Progress): Promise<never> {
    const visible = await this.visibleError(error, args, progress);
    const problem = resolveProblem(visible);
    const content = correctionContent(args.seq, args.transactionId, args.body);
    if (content !== null && isRegistrable(problem, visible))
      await this.registry.reject(
        args.device.operatorId,
        { deviceId: args.device.deviceId, seq: args.seq, content, reason: problem.code },
        'ONLINE',
      );
    if (problem.status < 500) await this.auditRefusal(args, progress, problem.code);
    if (error instanceof TapRefused) await this.settle(error, args.device, progress);
    throw visible;
  }

  private async settle(
    error: TapRefused,
    device: DeviceContext,
    progress: Progress,
  ): Promise<void> {
    const tap: TapInput | null = progress.input?.tap ?? null;
    try {
      await this.taps.settleRefusal(error, device, tap);
    } catch (settled) {
      if (!(settled instanceof ProblemException)) throw settled;
    }
  }

  private async visibleError(
    error: unknown,
    args: CorrectionArgs,
    progress: Progress,
  ): Promise<unknown> {
    if (error instanceof TapRefused)
      return error.alreadyActive
        ? conflict('Ce bracelet est déjà actif.')
        : tapProblem(error.result);
    const { input, walletId, eventId } = progress;
    if (!(isSqlError(error) && error.code === 'CL007') || !input || !walletId) return error;
    const possible = await this.tenant.run(args.device.operatorId, async (client) => {
      const wallet = await this.activation.walletSummary(client, walletId);
      const event = await client.query<{ status: string }>(
        'SELECT status FROM event WHERE id = $1',
        [eventId],
      );
      return wallet.paid > 0 && event.rows[0]?.status === 'LIVE';
    });
    return new ProblemException('INSUFFICIENT_FUNDS', {
      detail: SHORT_BALANCE[possible ? input.mode : 'NONE'][args.language],
    });
  }

  /** Aucun jeton ni PIN : le code du refus, les personnes et ce qui a été demandé. */
  private async auditRefusal(
    args: CorrectionArgs,
    progress: Progress,
    code: string,
  ): Promise<void> {
    const actor = progress.audit;
    if (!actor) return;
    const { input } = progress;
    const approverId = (args.req as OnsiteRequest).onsiteApproval?.approverId ?? null;
    try {
      await this.tenant.run(args.device.operatorId, (client) =>
        this.audit.record(client, {
          ...actor,
          operatorId: args.device.operatorId,
          action: 'CASH_TOPUP_CORRECTION_REFUSED',
          objectType: 'journal_transaction',
          objectId: isUuid(args.transactionId) ? args.transactionId : undefined,
          approverId,
          after: {
            code,
            cashier_id: actor.actorId,
            supervisor_id: approverId,
            device_id: args.device.deviceId,
            ...(input
              ? {
                  mode: input.mode,
                  cash_session_id: input.cashSessionId,
                  corrected_amount:
                    input.correctedAmount === null ? null : Number(input.correctedAmount),
                  reason: input.reason,
                }
              : {}),
          },
        }),
      );
    } catch (failure) {
      this.log.error(`refus de correction non tracé : ${resolveProblem(failure).code}`);
    }
  }
}
