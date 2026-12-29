// Caution d'un bracelet (SPECIFICATION §7.9, §5.3 ; FR-022, FR-023). Les écritures passent par le moteur de la
// mission 1, qui délègue à `take_deposit` et `refund_deposit` : aucune ligne n'est construite ici.
//   FROM_BALANCE : prise sur le solde payé avec les frais d'activation, sur le premier crédit payé du rattachement
//                  (`ActivationFeeService`, ADR-441). Aucune nouvelle caution DUE ; une caution déjà DUE se prend après
//                  une recharge (`takeDueDeposit`, transaction distincte de celle qui a crédité le portefeuille).
//   SEPARATE     : payée à part, en espèces seulement dans cette mission (C-007), au compte de caisse du terminal.
// Mission des caisses (lot WP09) : la décision n° 10 (aucun compte de caisse) est levée. Une caution en espèces
// passe par la SESSION de caisse ouverte du terminal (`take_deposit_for_session`, `refund_deposit_for_session`) :
// aucune route ne transmet ni ne choisit un compte de caisse (A8) ; sans session, refus avant toute écriture.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { Language } from '../../http/language';
import { LedgerEngineService } from '../../ledger/ledger-engine.service';
import { conflict, notFound } from '../../organization/platform/platform.dto';
import type { AuditSink } from './deferred-audit';
import { counterRefusal, type DepositState, type Payment } from './lifecycle.dto';

export interface DepositContext {
  operatorId: string;
  /** Session de caisse ouverte du terminal (déjà contrôlée par `requireCashSession`), s'il y en a une. */
  cashSessionId: string | null;
  /** Personne authentifiée au guichet : la session de caisse doit être la sienne (SPEC §3.3). */
  userId?: string;
  deviceId?: string;
  audit: AuditContext;
  language: Language;
}

interface DepositRow {
  deposit_status: DepositState['status'];
  deposit_held: bigint;
  deposit_amount: bigint | null;
  deposit_mode: 'FROM_BALANCE' | 'SEPARATE' | null;
  ledger_id: string | null;
  currency: string | null;
  debit_authority: 'CENTRAL' | 'EDGE' | null;
  event_id: string | null;
  assignments: number;
}

@Injectable()
export class DepositService {
  constructor(
    private readonly tx: TenantTx,
    private readonly engine: LedgerEngineService,
    private readonly audit: AuditService,
  ) {}

  private async row(client: TxClient, mediaId: string): Promise<DepositRow> {
    const { rows } = await client.query<DepositRow>(
      `SELECT m.deposit_status, m.deposit_held, b.deposit_amount, b.deposit_mode, w.ledger_id, l.currency, l.debit_authority,
              CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS event_id,
              (SELECT count(*)::int FROM media_assignment a WHERE a.media_id = m.id) AS assignments
         FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id LEFT JOIN wallet w ON w.id = m.wallet_id LEFT JOIN ledger l ON l.id = w.ledger_id
        WHERE m.id = $1`,
      [mediaId],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  /** État courant de la caution, avec l'écriture qui l'a posée ou rendue pour le détenteur actuel. */
  async state(client: TxClient, mediaId: string): Promise<DepositState> {
    const row = await this.row(client, mediaId);
    const amount =
      row.deposit_status === 'HELD'
        ? row.deposit_held
        : row.deposit_status === 'NONE'
          ? 0n
          : (row.deposit_amount ?? 0n);
    const prefix =
      row.deposit_status === 'REFUNDED'
        ? 'deposit-refund'
        : row.deposit_status === 'FORFEITED'
          ? 'deposit-forfeit'
          : 'deposit';
    const tx = row.ledger_id
      ? await client.query<{ id: string }>(
          'SELECT id FROM journal_transaction WHERE ledger_id = $1 AND idempotency_key = $2',
          [row.ledger_id, `${prefix}:${mediaId}:${row.assignments}`],
        )
      : { rows: [] };
    return {
      status: row.deposit_status,
      amount: Number(amount),
      mode: Number(row.deposit_amount ?? 0n) === 0 ? null : row.deposit_mode,
      transaction_id:
        row.deposit_status === 'NONE' || row.deposit_status === 'DUE'
          ? null
          : (tx.rows[0]?.id ?? null),
    };
  }

  private async firstPaidCreditPending(client: TxClient, mediaId: string): Promise<boolean> {
    const { rowCount } = await client.query(
      `SELECT 1 FROM media_assignment
        WHERE media_id = $1 AND released_at IS NULL AND activation_settled_at IS NULL`,
      [mediaId],
    );
    return rowCount !== 0;
  }

  /** Prend la caution du lot ; rend l'identifiant de l'écriture, s'il y en a eu une. Déjà détenue : rien de plus. */
  async take(
    client: TxClient,
    context: DepositContext,
    mediaId: string,
    payment: Payment | null,
    occurredAt: Date,
    audit: AuditSink = this.audit,
  ): Promise<{ state: DepositState; transactionId: string | null }> {
    const row = await this.row(client, mediaId);
    if (Number(row.deposit_amount ?? 0n) === 0 || row.deposit_status === 'HELD')
      return { state: await this.state(client, mediaId), transactionId: null };
    if (!row.ledger_id || !row.currency) throw new ProblemException('MEDIA_NOT_ACTIVATED');
    const cashSessionId = this.cashSession(context, row, payment);
    await this.ownSession(client, context, cashSessionId);
    if (row.deposit_mode === 'FROM_BALANCE' && row.debit_authority === 'EDGE')
      throw new ProblemException('DEBIT_AUTHORITY_EDGE');
    // Mode C : prise avec les frais sur le premier crédit payé, jamais avant (ADR-441). Seule une
    // caution déjà `DUE` suit l'ancienne règle.
    if (
      row.deposit_mode === 'FROM_BALANCE' &&
      row.deposit_status !== 'DUE' &&
      (await this.firstPaidCreditPending(client, mediaId))
    )
      return { state: await this.state(client, mediaId), transactionId: null };
    const result = await this.engine.execute(client, {
      type: 'DEPOSIT_TAKEN',
      idempotencyKey: `deposit:${mediaId}:${row.assignments}`,
      occurredAt,
      source: 'ONLINE',
      ledgerId: row.ledger_id,
      ...(row.event_id ? { eventId: row.event_id } : {}),
      currency: row.currency.trim(),
      mediaId,
      ...(context.deviceId ? { deviceId: context.deviceId } : {}),
      payload: cashSessionId ? { cashSessionId } : {},
    });
    const state = await this.state(client, mediaId);
    // Solde insuffisant : rien n'est écrit ni marqué, il n'y a rien à tracer.
    if (result.outcome === 'NONE') return { state, transactionId: null };
    await audit.record(client, {
      ...context.audit,
      operatorId: context.operatorId,
      action: 'MEDIA_DEPOSIT_TAKEN',
      objectType: 'media',
      objectId: mediaId,
      after: {
        status: state.status,
        amount: state.amount,
        mode: state.mode,
        transaction_id: result.transactionId,
        cash_session_id: cashSessionId ?? null,
      },
    });
    return { state, transactionId: result.transactionId };
  }

  /** Rend la caution détenue, par le canal de son mode. Déjà rendue : même état, rien de plus. */
  async refund(
    client: TxClient,
    context: DepositContext,
    mediaId: string,
    payment: Payment | null,
    occurredAt: Date,
    /** OP-N128 : auteur et valideur de l'écriture (valideur nul sous le seuil de la seconde personne). */
    by?: { actor: string; approver: string | null },
  ): Promise<{ state: DepositState; transactionId: string | null }> {
    const row = await this.row(client, mediaId);
    if (row.deposit_status === 'REFUNDED')
      return { state: await this.state(client, mediaId), transactionId: null };
    // Mode C (`FROM_BALANCE`) : le prix du bracelet, jamais rendu (ADR-302 point 6, ADR-412) ; refus avant toute écriture.
    if (row.deposit_mode === 'FROM_BALANCE') throw new ProblemException('DEPOSIT_NOT_REFUNDABLE');
    if (row.deposit_status !== 'HELD' && row.deposit_status !== 'DUE')
      throw conflict(`Aucune caution à rendre sur ce bracelet (${row.deposit_status}).`);
    if (!row.ledger_id || !row.currency) throw new ProblemException('MEDIA_NOT_ACTIVATED');
    const held = Number(row.deposit_held);
    const cashSessionId =
      row.deposit_status === 'HELD' ? this.cashSession(context, row, payment) : undefined;
    await this.ownSession(client, context, cashSessionId);
    const result = await this.engine.execute(client, {
      type: 'DEPOSIT_REFUNDED',
      idempotencyKey: `deposit-refund:${mediaId}:${row.assignments}`,
      occurredAt,
      source: 'ONLINE',
      ledgerId: row.ledger_id,
      ...(row.event_id ? { eventId: row.event_id } : {}),
      currency: row.currency.trim(),
      mediaId,
      ...(context.deviceId ? { deviceId: context.deviceId } : {}),
      ...(by ? { createdBy: by.actor, ...(by.approver ? { approvedBy: by.approver } : {}) } : {}),
      payload: cashSessionId ? { cashSessionId } : {},
    });
    const state = await this.state(client, mediaId);
    await this.audit.record(client, {
      ...context.audit,
      operatorId: context.operatorId,
      action: 'MEDIA_DEPOSIT_REFUNDED',
      objectType: 'media',
      objectId: mediaId,
      before: { status: row.deposit_status, amount: held },
      after: {
        status: state.status,
        mode: state.mode,
        transaction_id: result.transactionId,
        cash_session_id: cashSessionId ?? null,
      },
    });
    return {
      state: state.status === 'REFUNDED' ? { ...state, amount: held } : state,
      transactionId: result.transactionId,
    };
  }

  /**
   * Prend une caution restée due, après un crédit payé sur le portefeuille. À appeler par les missions de recharge,
   * APRÈS la validation de la recharge : toujours une transaction distincte (contracts/media-lifecycle.md, règle 4).
   */
  async takeDueDeposit(
    operatorId: string,
    mediaId: string,
    audit: AuditContext,
    language: Language = 'fr',
  ): Promise<DepositState> {
    return this.tx.run(operatorId, async (client) => {
      // Bracelet verrouillé AVANT les soldes, comme les recharges et les achats : sans lui, l'écriture tient les
      // soldes en attendant le bracelet qu'une recharge simultanée tient en attendant les soldes (40P01).
      await client.query('SELECT 1 FROM media WHERE id = $1 FOR UPDATE', [mediaId]);
      const row = await this.row(client, mediaId);
      // Seule une caution prélevée sur le solde se prend ici ; une caution `SEPARATE` reste payée en
      // espèces au guichet (R-06).
      if (row.deposit_status !== 'DUE' || row.deposit_mode !== 'FROM_BALANCE')
        return this.state(client, mediaId);
      return (
        await this.take(
          client,
          { operatorId, cashSessionId: null, audit, language },
          mediaId,
          null,
          new Date(),
        )
      ).state;
    });
  }

  /**
   * Des espèces ne passent que par la caisse de la personne qui l'a ouverte, ligne verrouillée
   * (`lock_own_cash_session`, 0136 ; `CL029` → `409 CONFLICT_STATE`), avant toute écriture.
   */
  private async ownSession(
    client: TxClient,
    context: DepositContext,
    cashSessionId: string | undefined,
  ): Promise<void> {
    if (!cashSessionId) return;
    await client.query('SELECT lock_own_cash_session($1, $2)', [
      cashSessionId,
      context.userId ?? null,
    ]);
  }

  /**
   * Session à laquelle rattacher une caution payée à part : la session ouverte du terminal, en espèces seulement.
   * Aucun compte de caisse ne passe ici (A8).
   */
  private cashSession(
    context: DepositContext,
    row: DepositRow,
    payment: Payment | null,
  ): string | undefined {
    if (row.deposit_mode !== 'SEPARATE') return undefined;
    if (!payment) throw counterRefusal('deposit.payment_required', context.language);
    if (payment.method !== 'CASH') throw counterRefusal('deposit.cash_only', context.language);
    if (!context.cashSessionId)
      throw conflict(
        'Aucune caisse ouverte pour ce terminal : une caution en espèces ne peut être ni prise ni rendue ici.',
      );
    return context.cashSessionId;
  }

  /**
   * Caution due du bracelet actif d'un portefeuille (crédit par un autre canal : PSP). Aucun bracelet actif à
   * caution due : `null`. Le moteur ne reprend pas une caution déjà détenue.
   */
  async takeDueDepositForWallet(
    operatorId: string,
    walletId: string,
    audit: AuditContext,
    language: Language = 'fr',
  ): Promise<DepositState | null> {
    const mediaId = await this.tx.run(operatorId, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `SELECT id FROM media WHERE wallet_id = $1 AND status = 'ACTIVE' AND deposit_status = 'DUE'
          ORDER BY id LIMIT 1`,
        [walletId],
      );
      return rows[0]?.id ?? null;
    });
    return mediaId === null ? null : this.takeDueDeposit(operatorId, mediaId, audit, language);
  }
}
