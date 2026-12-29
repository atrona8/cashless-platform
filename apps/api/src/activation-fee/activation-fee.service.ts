// Prélèvement des frais d'activation, puis de la caution de mode C, sur le premier crédit payé du
// rattachement, dans la transaction de ce crédit (ADR-441 ; SPECIFICATION §5.4, §7.8, §7.9).
//
// Ordre : `open` (verrous du portefeuille et des bracelets, marque relue) AVANT l'écriture du
// crédit ; puis `assertCovers` ; puis `apply` après le crédit : une ligne `ACTIVATION_FEE` par
// bracelet (clé `activation-fee:<bracelet>:<rang>`), marque posée, puis la caution par
// `DepositService`. Tout ou rien : l'appelant tient la transaction.
import { Injectable } from '@nestjs/common';
import type { AuditContext } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { readTopupHeadroom } from '../ledger/db/ledger-queries';
import type { Source } from '../ledger/types';
import type { AuditSink } from '../media/lifecycle/deferred-audit';
import { DepositService } from '../media/lifecycle/deposit.service';
import type { DepositState } from '../media/lifecycle/lifecycle.dto';
import { chargeMode, readPending, totalDue, type ChargeMode, type PendingSupport } from './pending';

export interface Due {
  mode: ChargeMode;
  items: PendingSupport[];
  /** Net que le crédit doit couvrir : 0 hors `CHARGE`. */
  total: bigint;
}

export interface ChargeContext {
  operatorId: string;
  walletId: string;
  ledgerId: string;
  eventId: string;
  currency: string;
  source: Source;
  occurredAt: Date;
  createdBy?: string;
  deviceId?: string;
  audit: AuditContext;
  sink: AuditSink;
}

export interface Charged {
  /** Total des frais pris. */
  fee: bigint;
  /** Caution prise, par bracelet. */
  deposits: Map<string, DepositState>;
}

/** Refus d'un crédit sous le minimum : rien n'est écrit, le montant minimal est rendu. */
export function belowMinimum(minimum: bigint): ProblemException {
  return new ProblemException('TOPUP_BELOW_MINIMUM', {
    status: 422,
    extensions: { minimum_amount: Number(minimum) },
  });
}

@Injectable()
export class ActivationFeeService {
  constructor(
    private readonly engine: LedgerEngineService,
    private readonly deposits: DepositService,
  ) {}

  /**
   * Verrous du portefeuille, à prendre AVANT de lire un de ses bracelets ou d'en rattacher un : un
   * seul ordre pour tous les chemins (bracelets par identifiant, verrou du portefeuille, soldes).
   */
  async lock(client: TxClient, walletId: string): Promise<void> {
    await client.query('SELECT lock_activation($1)', [walletId]);
  }

  /** Portefeuille du bracelet présenté, verrouillé avant que la lecture ne verrouille ce bracelet. */
  async lockPresented(
    client: TxClient,
    presented: { tokenHash: Buffer } | { tapId: number },
  ): Promise<string | null> {
    const { rows } = await client.query<{ wallet_id: string | null }>(
      'tokenHash' in presented
        ? 'SELECT wallet_id FROM media WHERE token_hash = $1'
        : 'SELECT m.wallet_id FROM media_tap t JOIN media m ON m.id = t.media_id WHERE t.id = $1',
      ['tokenHash' in presented ? presented.tokenHash : presented.tapId],
    );
    const walletId = rows[0]?.wallet_id ?? null;
    if (walletId !== null) await this.lock(client, walletId);
    return walletId;
  }

  /** Verrouille et relit ce qui reste à prendre. */
  async open(
    client: TxClient,
    wallet: { walletId: string; ledgerId: string; eventId: string; at: Date },
  ): Promise<Due> {
    const items = await readPending(client, wallet.walletId, wallet.eventId, wallet.at, true);
    if (items.length === 0) return { mode: 'CHARGE', items, total: 0n };
    const mode = await chargeMode(client, wallet.ledgerId);
    return { mode, items, total: mode === 'CHARGE' ? totalDue(items) : 0n };
  }

  assertCovers(due: Due, credited: bigint): void {
    if (credited < due.total) throw belowMinimum(due.total);
  }

  /** Après un crédit payé : prend ce qui est dû et pose la marque. */
  async apply(client: TxClient, due: Due, context: ChargeContext): Promise<Charged> {
    const charged: Charged = { fee: 0n, deposits: new Map() };
    if (due.mode === 'DEFER' || due.items.length === 0) return charged;
    const taken = due.mode === 'CHARGE' ? due.items : [];
    for (const item of taken) {
      if (item.fee === 0n) continue;
      await this.engine.execute(client, {
        type: 'ACTIVATION_FEE',
        source: context.source,
        idempotencyKey: `activation-fee:${item.mediaId}:${item.seq}`,
        occurredAt: context.occurredAt,
        ledgerId: context.ledgerId,
        eventId: context.eventId,
        currency: context.currency,
        mediaId: item.mediaId,
        ...(context.deviceId ? { deviceId: context.deviceId } : {}),
        ...(context.createdBy ? { createdBy: context.createdBy } : {}),
        payload: { walletIds: [context.walletId] },
      });
      charged.fee += item.fee;
    }
    // Marque avant la caution : `DepositService.take` ne prend rien sur un rattachement à payer.
    await client.query('SELECT settle_activation($1, $2)', [
      context.walletId,
      due.items.map((item) => item.mediaId),
    ]);
    for (const item of taken) {
      if (item.deposit === 0n) continue;
      const { state } = await this.deposits.take(
        client,
        {
          operatorId: context.operatorId,
          cashSessionId: null,
          ...(context.deviceId ? { deviceId: context.deviceId } : {}),
          audit: context.audit,
          language: 'fr',
        },
        item.mediaId,
        null,
        context.occurredAt,
        context.sink,
      );
      if (state.status !== 'HELD') throw new Error('frais d’activation : caution non prise');
      charged.deposits.set(item.mediaId, state);
    }
    return charged;
  }

  /**
   * Rattachement à un portefeuille déjà chargé : tout est pris si le solde PAYÉ couvre frais et
   * cautions ensemble ; sinon rien, et la recharge suivante devra les couvrir.
   */
  async onAttachment(client: TxClient, context: ChargeContext): Promise<void> {
    const due = await this.open(client, { ...context, at: context.occurredAt });
    if (due.mode !== 'CHARGE' || due.total === 0n) return;
    // Solde payé verrouillé avant sa lecture : aucune dépense ne passe entre les deux.
    await readTopupHeadroom(client, context.walletId, context.occurredAt);
    const { rows } = await client.query<{ paid: string }>(
      `SELECT coalesce(-sum(b.balance), 0)::text AS paid
         FROM account a JOIN account_balance b ON b.account_id = a.id
        WHERE a.wallet_id = $1 AND a.purpose = 'WALLET_PAID'`,
      [context.walletId],
    );
    if (BigInt(rows[0]!.paid) < due.total) return;
    await this.apply(client, due, context);
  }
}
