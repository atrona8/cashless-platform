// Activation d'un bracelet au guichet (SPECIFICATION §7.8 ; FR-021 ; contrat `activateMedia`) : remise et rattachement
// à un portefeuille par `activate_media`, qui pose aussi les crédits offerts du lot, une seule fois. Tout se fait dans
// la transaction de la requête : lecture du bracelet, portefeuille créé au besoin, activation, caution, audit.
// Un bracelet jamais activé répond `NOT_ACTIVATED` à `register_tap`, AVANT les contrôles d'UID et de signature : ils
// sont donc refaits ici, pour qu'une autre puce ne soit pas activée à la place de celle qui a été personnalisée.
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ActivationFeeService } from '../../activation-fee/activation-fee.service';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import type { DeviceContext } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import type { Language } from '../../http/language';
import { conflict, notFound } from '../../organization/platform/platform.dto';
import { DURABLE_RESULTS, type TapInput, type TapResult } from '../taps/taps.dto';
import { TapService } from '../taps/tap.service';
import type { CounterActor } from './counter-access';
import type { AuditSink } from './deferred-audit';
import { DepositService } from './deposit.service';
import { counterRefusal, type ActivationInput, type DepositState } from './lifecycle.dto';

interface Target {
  status: string;
  nfc_uid: Buffer | null;
  originality_sig_sha256: Buffer | null;
  batch_status: string | null;
  batch_organizer: string | null;
  batch_event: string | null;
  deposit_amount: bigint | null;
  deposit_mode: string | null;
}

export interface WalletSummary {
  wallet_id: string;
  status: string;
  currency: string;
  spendable: number;
  paid: number;
  promo: number;
}

/** La lecture rejouée pour la trace n'est pas jugée suspecte par la base : la transaction de la trace est annulée. */
export class TraceNotConfirmed extends Error {}

@Injectable()
export class ActivationService {
  constructor(
    private readonly taps: TapService,
    private readonly deposits: DepositService,
    private readonly audit: AuditService,
    private readonly fees: ActivationFeeService,
  ) {}

  /**
   * La recharge au guichet peut-elle activer ce bracelet neuf (FR-028, plan P12) ? Il faut le
   * mode `FIRST_TOPUP` à l'événement, et pas de caution à payer à part : la recharge ne porte pas
   * ce paiement. Les autres contrôles sont ceux d'`activate`.
   */
  async allowsFirstTopup(client: TxClient, actor: CounterActor, mediaId: string): Promise<boolean> {
    if (!actor.activationModes.includes('FIRST_TOPUP')) return false;
    const media = await this.target(client, mediaId);
    return !(media.deposit_mode === 'SEPARATE' && Number(media.deposit_amount ?? 0n) > 0);
  }

  /**
   * Trace d'une lecture suspecte d'un bracelet neuf, à la première recharge (SPEC §7.6, frontières de transaction,
   * point 3), dans une transaction à part ouverte APRÈS l'annulation de la recharge. `register_tap` rend
   * `NOT_ACTIVATED` sans rien juger tant que le bracelet n'a pas servi : il est d'abord mis en liste noire
   * (`blacklist_media`, passage permis depuis `ISSUED` et `PERSONALIZED`), puis `register_tap` rejoue la lecture et
   * pose son anomalie. Il doit confirmer la lecture suspecte, sinon tout est annulé. Ni activation ni recharge.
   */
  async traceSuspectRead(
    client: TxClient,
    device: DeviceContext,
    userId: string,
    mediaId: string,
    tap: TapInput,
    result: TapResult,
  ): Promise<void> {
    // Terminal avant bracelet : l'ordre de toutes les lectures.
    await client.query('SELECT assert_device_active($1)', [device.deviceId]);
    const { status } = await this.target(client, mediaId);
    if (status === 'PERSONALIZED' || status === 'ISSUED')
      await client.query('SELECT blacklist_media($1, $2, $3)', [
        mediaId,
        `FIRST_TOPUP:${result}`,
        userId,
      ]);
    const replayed = await this.taps.registerEmbedded(client, device, tap);
    if (!DURABLE_RESULTS.includes(replayed.result)) throw new TraceNotConfirmed();
  }

  async activate(
    client: TxClient,
    actor: CounterActor,
    input: ActivationInput & { tap: TapInput },
    language: Language,
    audit: AuditSink = this.audit,
  ) {
    const registered = await this.taps.registerOrRefuse(client, actor.device, input.tap, [
      'NOT_ACTIVATED',
    ]);
    const mediaId = registered.mediaId;
    if (!mediaId) throw new ProblemException('MEDIA_UNKNOWN');
    const media = await this.target(client, mediaId);
    assertSameChip(media, input.tap);
    // Le lot doit pouvoir servir à l'événement du terminal, et être en service (§7.7 : seul un lot ACTIVE paie).
    if (
      media.batch_organizer !== actor.organizerId ||
      (media.batch_event !== null && media.batch_event !== actor.eventId)
    )
      throw new ProblemException('MEDIA_WRONG_EVENT');
    if (media.batch_status !== 'ACTIVE') throw new ProblemException('MEDIA_BATCH_INACTIVE');
    if (!actor.activationModes.includes(input.channel))
      throw new ProblemException('ACTIVATION_MODE_NOT_ALLOWED');
    // Pendant que la passerelle a l'autorité, une caution ne se prélève pas sur le solde (ADR-52).
    if (
      actor.debitAuthority === 'EDGE' &&
      Number(media.deposit_amount ?? 0n) > 0 &&
      media.deposit_mode === 'FROM_BALANCE'
    )
      throw new ProblemException('DEBIT_AUTHORITY_EDGE');

    const walletId = await this.wallet(client, actor, input, language);
    // Avant le rattachement : un portefeuille n'est complété que sous ses verrous (ADR-441).
    await this.fees.lock(client, walletId);
    await client.query('SELECT media_set_actor($1, $2)', [
      actor.userId,
      `ACTIVATION:${input.channel}`,
    ]);
    await client.query('SELECT activate_media($1, $2, $3, $4)', [
      mediaId,
      walletId,
      input.channel,
      actor.eventId,
    ]);
    // Caution payée à part (mode D) : au guichet, maintenant. Mode C et frais d'activation : pris
    // ici seulement si le solde payé du portefeuille couvre les deux (ADR-441).
    if (media.deposit_mode === 'SEPARATE')
      await this.deposits.take(
        client,
        {
          operatorId: actor.operatorId,
          cashSessionId: actor.cashSession?.id ?? null,
          userId: actor.userId,
          deviceId: actor.device.deviceId,
          audit: actor.audit,
          language,
        },
        mediaId,
        input.depositPayment,
        input.occurredAt,
        audit,
      );
    await this.fees.onAttachment(client, {
      operatorId: actor.operatorId,
      walletId,
      ledgerId: actor.ledgerId,
      eventId: actor.eventId,
      currency: actor.currency,
      source: 'ONLINE',
      occurredAt: new Date(),
      createdBy: actor.userId,
      deviceId: actor.device.deviceId,
      audit: actor.audit,
      sink: audit,
    });
    const deposit: DepositState = await this.deposits.state(client, mediaId);
    const wallet = await this.walletSummary(client, walletId);
    await audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'MEDIA_ACTIVATED',
      objectType: 'media',
      objectId: mediaId,
      after: {
        channel: input.channel,
        event_id: actor.eventId,
        wallet_id: walletId,
        wallet_created: input.walletId === null,
        deposit_status: deposit.status,
        promo: wallet.promo,
      },
    });
    return { media_id: mediaId, media_status: 'ACTIVE' as const, wallet, deposit };
  }

  private async target(client: TxClient, mediaId: string): Promise<Target> {
    const { rows } = await client.query<Target>(
      `SELECT m.status, m.nfc_uid, m.originality_sig_sha256, b.status AS batch_status, b.organizer_id AS batch_organizer, b.event_id AS batch_event,
              b.deposit_amount, b.deposit_mode
         FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id WHERE m.id = $1 FOR UPDATE OF m`,
      [mediaId],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  /** Portefeuille donné (du grand livre de l'événement, actif) ou portefeuille neuf, anonyme si l'événement le permet. */
  private async wallet(
    client: TxClient,
    actor: CounterActor,
    input: ActivationInput,
    language: Language,
  ): Promise<string> {
    if (input.walletId !== null) {
      const { rows } = await client.query<{ ledger_id: string; status: string }>(
        'SELECT ledger_id, status FROM wallet WHERE id = $1',
        [input.walletId],
      );
      if (!rows[0]) throw notFound();
      if (rows[0].ledger_id !== actor.ledgerId || rows[0].status !== 'ACTIVE')
        throw counterRefusal('activation.wallet_ledger', language);
      return input.walletId;
    }
    if (actor.identityMode === 'ACCOUNT_REQUIRED' && input.customerId === null)
      throw new ProblemException('ACCOUNT_REQUIRED');
    if (input.customerId !== null) {
      const customer = await client.query(
        `SELECT 1 FROM party WHERE id = $1 AND kind = 'CUSTOMER'`,
        [input.customerId],
      );
      if (customer.rowCount !== 1) throw counterRefusal('activation.customer_unknown', language);
    }
    const opened = await client.query<{ id: string }>('SELECT open_event_wallet($1, $2) AS id', [
      actor.eventId,
      input.customerId,
    ]);
    return opened.rows[0]!.id;
  }

  async walletSummary(client: TxClient, walletId: string): Promise<WalletSummary> {
    const { rows } = await client.query<{
      wallet_id: string;
      status: string;
      currency: string;
      spendable: bigint;
      paid: bigint;
      promo: bigint;
    }>(
      `SELECT w.id AS wallet_id, w.status, l.currency, wallet_spendable(w.id) AS spendable,
              coalesce((SELECT -sum(ab.balance) FROM account a JOIN account_balance ab ON ab.account_id = a.id WHERE a.wallet_id = w.id AND a.purpose = 'WALLET_PAID'), 0)::bigint AS paid,
              coalesce((SELECT -sum(ab.balance) FROM account a JOIN account_balance ab ON ab.account_id = a.id WHERE a.wallet_id = w.id AND a.purpose = 'WALLET_PROMO'), 0)::bigint AS promo
         FROM wallet w JOIN ledger l ON l.id = w.ledger_id WHERE w.id = $1`,
      [walletId],
    );
    const w = rows[0];
    if (!w) throw conflict('Portefeuille introuvable.');
    return {
      wallet_id: w.wallet_id,
      status: w.status,
      currency: w.currency.trim(),
      spendable: Number(w.spendable),
      paid: Number(w.paid),
      promo: Number(w.promo),
    };
  }
}

/**
 * UID et signature d'originalité de la puce présentée : ceux de la personnalisation, ou refus. À faire pour tout
 * bracelet jamais activé (activation, remplacement) : `register_tap` répond `NOT_ACTIVATED` avant ces contrôles.
 */
export function assertSameChip(
  media: { nfc_uid: Buffer | null; originality_sig_sha256: Buffer | null },
  tap: TapInput,
): void {
  if (media.nfc_uid !== null && !media.nfc_uid.equals(tap.uid))
    throw new ProblemException('MEDIA_UID_MISMATCH');
  if (media.originality_sig_sha256 !== null) {
    if (tap.signature === null) throw new ProblemException('MEDIA_SIGNATURE_MISSING');
    if (!createHash('sha256').update(tap.signature).digest().equals(media.originality_sig_sha256))
      throw new ProblemException('MEDIA_SIGNATURE_MISMATCH');
  }
}
