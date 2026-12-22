// Restitution d'un bracelet au guichet de retour (SPECIFICATION §7.8, §7.9 ; FR-025, FR-015 à FR-017 ; contrat
// `releaseMedia`, `reassignPoolMedia`). Aucun solde ne ressort vers le festivalier (ADR-302, ADR-307) : le serveur
// enchaîne, dans la transaction de l'appel et dans cet ordre, la caution rendue (`refund_deposit_by`, seule somme
// qui sort), les crédits offerts expirés, le solde payé versé en casse (clé `breakage:<portefeuille>:<n°>`, rien si le
// portefeuille est à zéro), puis `release_media` à solde nul. L'appel vaut confirmation. Chaque étape a sa clé ; un
// refus à n'importe quelle étape annule tout.
import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { Language } from '../../http/language';
import { lockWalletPaidBalance } from '../../ledger/db/ledger-queries';
import { LedgerEngineService } from '../../ledger/ledger-engine.service';
import { requireCashSession, type CounterActor } from './counter-access';
import { DepositService } from './deposit.service';
import { counterRefusal, type Payment } from './lifecycle.dto';

/** Bracelet d'un lot de l'organisateur du terminal, verrouillé (404 sinon : il n'existe pas pour ce guichet). */
export async function lockCounterMedia(
  client: TxClient,
  actor: CounterActor,
  mediaId: string,
): Promise<void> {
  const { rows } = await client.query<{ organizer_id: string | null }>(
    'SELECT b.organizer_id FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id WHERE m.id = $1 FOR UPDATE OF m',
    [mediaId],
  );
  if (!rows[0] || rows[0].organizer_id !== actor.organizerId)
    throw new ProblemException('NOT_FOUND');
}

/** Enchaînement demandé par le corps (`refund_deposit_by`) et ce que la route sait de la requête. */
export interface ReleaseChain {
  refundDepositBy: Payment | null;
  /** Consomme le jeton d'approbation sur place présenté et rend le valideur ; `null` : aucun jeton présenté. */
  approve: ((client: TxClient) => Promise<string>) | null;
  /** `cash_session_id` du corps, s'il y en a un : doit être la session ouverte du terminal. */
  cashSessionId: string | null;
  /** Casse confirmée par le guichet (UV, ADR-412) : `null` si le corps n'en porte pas. */
  confirmedBreakage: number | null;
}

export interface ReleaseResult {
  media_id: string;
  media_status: string;
  deposit_refund_transaction_id: string | null;
  promo_expiry_transaction_id: string | null;
  cash_to_hand_back: number;
  cash_session_id?: string;
}

/** Résultat interne : porte aussi les écritures de casse (audit seulement, jamais dans la réponse). */
interface ReleaseWork extends ReleaseResult {
  breakageIds: string[];
}

interface WalletRow {
  wallet_id: string;
  currency: string;
  ledger_id: string;
  spendable: bigint;
  debit_authority: string;
}

@Injectable()
export class ReleaseService {
  constructor(
    private readonly audit: AuditService,
    private readonly engine: LedgerEngineService,
    private readonly deposits: DepositService,
  ) {}

  private async mediaRow(client: TxClient, mediaId: string) {
    const { rows } = await client.query<{
      status: string;
      deposit_status: string;
      deposit_held: bigint;
      deposit_mode: string | null;
      assignments: number;
    }>(
      `SELECT m.status, m.deposit_status, m.deposit_held, b.deposit_mode,
              (SELECT count(*)::int FROM media_assignment x WHERE x.media_id = m.id) AS assignments
         FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id WHERE m.id = $1`,
      [mediaId],
    );
    return rows[0]!;
  }

  private async wallets(client: TxClient, mediaId: string): Promise<WalletRow[]> {
    const { rows } = await client.query<WalletRow>(
      `SELECT ma.wallet_id, ma.currency, w.ledger_id, wallet_spendable(ma.wallet_id) AS spendable, l.debit_authority
         FROM media_assignment ma JOIN wallet w ON w.id = ma.wallet_id JOIN ledger l ON l.id = w.ledger_id
        WHERE ma.media_id = $1 AND ma.released_at IS NULL ORDER BY ma.currency`,
      [mediaId],
    );
    return rows;
  }

  /** Somme des soldes payés (`WALLET_PAID`) des portefeuilles donnés : ce qui passera en casse. */
  private async paidBalance(client: TxClient, wallets: WalletRow[]): Promise<bigint> {
    if (wallets.length === 0) return 0n;
    const { rows } = await client.query<{ paid: bigint }>(
      `SELECT coalesce(-sum(ab.balance), 0)::bigint AS paid
         FROM account a JOIN account_balance ab ON ab.account_id = a.id
        WHERE a.wallet_id = ANY($1::uuid[]) AND a.purpose = 'WALLET_PAID'`,
      [wallets.map((w) => w.wallet_id)],
    );
    return BigInt(rows[0]!.paid);
  }

  async release(
    client: TxClient,
    actor: CounterActor,
    mediaId: string,
    language: Language,
    chain: ReleaseChain,
  ): Promise<ReleaseResult> {
    // La caisse n'est exigée que pour rendre la caution (seule somme qui sort) : avant toute lecture ou écriture.
    const session = chain.refundDepositBy
      ? requireCashSession(actor, language, chain.cashSessionId)
      : null;
    await lockCounterMedia(client, actor, mediaId);
    let media = await this.mediaRow(client, mediaId);
    const done: ReleaseWork = {
      media_id: mediaId,
      media_status: 'RELEASED',
      deposit_refund_transaction_id: null,
      promo_expiry_transaction_id: null,
      cash_to_hand_back: 0,
      breakageIds: [],
      ...(session ? { cash_session_id: session.id } : {}),
    };
    if (media.status === 'RELEASED') return done;

    // Pendant que la passerelle a l'autorité, le solde central n'est pas sûr : avant toute écriture.
    const before = await this.wallets(client, mediaId);
    if (before.some((w) => w.debit_authority === 'EDGE'))
      throw new ProblemException('DEBIT_AUTHORITY_EDGE');
    // Caution de mode C (`FROM_BALANCE`) : le prix du bracelet, jamais rendue (ADR-412) ; le festivalier garde le
    // bracelet (ADR-415) : refus avant toute écriture, avec ou sans demande de rendu, quelle que soit la casse.
    if (media.deposit_status === 'HELD' && media.deposit_mode === 'FROM_BALANCE')
      throw new ProblemException('DEPOSIT_NOT_REFUNDABLE');
    // Caution détenue sans demande de rendu : refus avant toute écriture (rien n'est versé en casse pour rien).
    if (media.deposit_status === 'HELD' && !chain.refundDepositBy)
      throw counterRefusal('release.deposit_held', language, 'DEPOSIT_OUTSTANDING', 409, {
        deposit_held: Number(media.deposit_held),
      });
    const settleable = before.filter((w) => w.ledger_id === actor.ledgerId);
    if (
      media.status !== 'ACTIVE' &&
      (media.deposit_status === 'HELD' || before.some((w) => w.spendable !== 0n))
    )
      throw counterRefusal('release.media_blocked', language, 'MEDIA_STATE_INVALID', 409, {
        media_status: media.status,
      });
    if (media.status === 'ACTIVE')
      await this.chained(client, actor, mediaId, media, settleable, session, chain, done, language);
    media = await this.mediaRow(client, mediaId);

    if (media.deposit_status === 'HELD')
      throw counterRefusal('release.deposit_held', language, 'DEPOSIT_OUTSTANDING', 409, {
        deposit_held: Number(media.deposit_held),
      });
    const wallets = await this.wallets(client, mediaId);
    const unsettled = wallets.filter((w) => w.spendable !== 0n);
    if (unsettled.length > 0) {
      // Portefeuille d'un autre grand livre que celui du terminal : son solde ne passe pas en casse ici.
      throw counterRefusal('release.balance', language, 'BALANCE_OUTSTANDING', 409, {
        balances: unsettled.map((w) => ({
          wallet_id: w.wallet_id,
          currency: w.currency.trim(),
          spendable: Number(w.spendable),
        })),
      });
    }

    await client.query('SELECT media_set_actor($1, $2)', [actor.userId, 'RETURNED']);
    await client.query(`SELECT release_media($1, 'RETURNED')`, [mediaId]);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'MEDIA_RELEASED',
      objectType: 'media',
      objectId: mediaId,
      before: {
        status: before.length > 0 ? 'ACTIVE' : media.status,
        deposit_status: media.deposit_status,
        wallets: wallets.map((w) => w.wallet_id),
      },
      after: {
        status: 'RELEASED',
        deposit_refund_transaction_id: done.deposit_refund_transaction_id,
        promo_expiry_transaction_id: done.promo_expiry_transaction_id,
        breakage_transaction_ids: done.breakageIds,
        cash_to_hand_back: done.cash_to_hand_back,
        ...(session ? { cash_session_id: session.id } : {}),
      },
    });
    const { breakageIds: _internal, ...result } = done;
    return result;
  }

  /**
   * Étapes 2 à 4 de SPECIFICATION §7.9 (ADR-302). Une étape sans objet est sautée (jamais d'écriture de montant
   * nul). Tout refus lève : la transaction est annulée.
   */
  private async chained(
    client: TxClient,
    actor: CounterActor,
    mediaId: string,
    media: { deposit_status: string; deposit_held: bigint; assignments: number },
    settleable: WalletRow[],
    session: { id: string; code: string } | null,
    chain: ReleaseChain,
    done: ReleaseWork,
    language: Language,
  ): Promise<void> {
    // Jeton consommé au plus une fois, et seulement si une étape l'exige (valideur partagé par les étapes).
    let approver: string | null = null;
    const approverFor = async (): Promise<string> => {
      if (approver) return approver;
      if (!chain.approve) throw new ProblemException('APPROVAL_REQUIRED', { status: 403 });
      approver = await chain.approve(client);
      return approver;
    };
    const rank = media.assignments;
    // OP-N128 (b) : le solde payé de chaque portefeuille est verrouillé AVANT la lecture des soldes, dans l'ordre
    // des identifiants et après le verrou du bracelet (ordre : bracelet puis portefeuilles) : une dépense
    // concurrente est attendue, puis le solde lu est le solde réel.
    for (const w of [...settleable].sort((a, b) => (a.wallet_id < b.wallet_id ? -1 : 1)))
      await lockWalletPaidBalance(client, {
        occurredAt: new Date(),
        payload: { walletId: w.wallet_id },
      });

    // Casse confirmée (ADR-412, FR-203) : comparée au solde payé réel, lu sous les verrous ci-dessus, AVANT toute
    // écriture (caution rendue, crédits offerts, casse) : un refus ne laisse rien. Seuls les portefeuilles du grand
    // livre du terminal passent en casse ici ; la caution `SEPARATE` ne touche pas le solde payé et celle de mode C
    // ne se rend plus (`DEPOSIT_NOT_REFUNDABLE`), donc ce solde est celui qui passera en casse.
    const passing = await this.paidBalance(client, settleable);
    if (passing > 0n && chain.confirmedBreakage === null)
      throw new ProblemException('BREAKAGE_CONFIRMATION_REQUIRED');
    if (chain.confirmedBreakage !== null && BigInt(chain.confirmedBreakage) !== passing)
      throw new ProblemException('BREAKAGE_MISMATCH');

    // 1. Caution détenue (`refund_deposit_by`), seule somme qui sort. Seuil de la seconde personne sur les espèces
    // de la caution seule (`deposit_cash_return_single_max`), contrôlé avant l'écriture ; au-delà (`>`), un jeton est exigé.
    if (media.deposit_status === 'HELD') {
      const plan = await client.query<{ mode: string | null; single_max: bigint | null }>(
        `SELECT b.deposit_mode AS mode,
                (SELECT e.deposit_cash_return_single_max FROM ledger l JOIN event e ON l.scope_type = 'EVENT' AND e.id = l.scope_id WHERE l.id = $2) AS single_max
           FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id WHERE m.id = $1`,
        [mediaId, actor.ledgerId],
      );
      const p = plan.rows[0]!;
      const depositCash = p.mode === 'SEPARATE' ? media.deposit_held : 0n;
      if (depositCash > BigInt(p.single_max ?? 0)) await approverFor();
      const refunded = await this.deposits.refund(
        client,
        {
          operatorId: actor.operatorId,
          cashSessionId: session?.id ?? null,
          userId: actor.userId,
          deviceId: actor.device.deviceId,
          audit: actor.audit,
          language,
        },
        mediaId,
        chain.refundDepositBy,
        new Date(),
        // OP-N128 : l'auteur et, au-delà du seuil, le valideur du jeton vont jusqu'à `DEPOSIT_REFUNDED`.
        { actor: actor.userId, approver },
      );
      done.deposit_refund_transaction_id = refunded.transactionId;
      if (refunded.state.mode === 'SEPARATE') done.cash_to_hand_back = refunded.state.amount;
    }

    // Seuls les portefeuilles du grand livre du terminal se soldent ; les autres gardent le refus `release.balance`.
    for (const wallet of settleable) {
      // Soldes lus APRÈS la caution (une caution `FROM_BALANCE` grossit le solde payé, qui part en casse).
      const { rows } = await client.query<{ paid: bigint; promo: bigint }>(
        `SELECT coalesce((SELECT -sum(ab.balance) FROM account a JOIN account_balance ab ON ab.account_id = a.id WHERE a.wallet_id = $1 AND a.purpose = 'WALLET_PAID'), 0)::bigint AS paid,
                coalesce((SELECT -sum(ab.balance) FROM account a JOIN account_balance ab ON ab.account_id = a.id WHERE a.wallet_id = $1 AND a.purpose = 'WALLET_PROMO'), 0)::bigint AS promo`,
        [wallet.wallet_id],
      );
      const { paid, promo } = rows[0]!;
      const base = {
        source: 'ONLINE' as const,
        ledgerId: actor.ledgerId,
        eventId: actor.eventId,
        currency: actor.currency,
        mediaId,
        createdBy: actor.userId,
        occurredAt: new Date(),
      };

      // 2. Crédits offerts restants (jamais de montant nul : le constructeur le refuse).
      if (promo > 0n) {
        const expiry = await this.engine.execute(client, {
          ...base,
          type: 'PROMO_EXPIRY',
          idempotencyKey: `promo-expiry:${wallet.wallet_id}:${rank}`,
          payload: { walletId: wallet.wallet_id },
        });
        done.promo_expiry_transaction_id = expiry.transactionId ?? null;
      }

      // 3. Solde payé en casse, partagé comme à l'étape de clôture (`breakageOrganizerBps`, destination). Un
      // portefeuille à zéro n'écrit rien. La clé rend l'appel rejouable sans seconde écriture.
      if (paid > 0n) {
        const breakage = await this.engine.execute(client, {
          ...base,
          type: 'BREAKAGE',
          idempotencyKey: `breakage:${wallet.wallet_id}:${rank}`,
          deviceId: actor.device.deviceId,
          payload: { wallets: [{ walletId: wallet.wallet_id, paid }] },
        });
        if (!breakage.transactionId) throw new Error('restitution : casse du solde non écrite');
        done.breakageIds.push(breakage.transactionId);
      }
    }
  }

  /** Lot `POOL` : le bracelet rendu reçoit une nouvelle identité ; l'ancienne rejoint l'historique (copie suspectée). */
  async reassign(
    client: TxClient,
    actor: CounterActor,
    mediaId: string,
    newTokenHash: Buffer,
    language: Language,
  ) {
    await lockCounterMedia(client, actor, mediaId);
    const { rows } = await client.query<{ status: string; reuse_policy: string | null }>(
      'SELECT m.status, b.reuse_policy FROM media m LEFT JOIN media_batch b ON b.id = m.batch_id WHERE m.id = $1',
      [mediaId],
    );
    const media = rows[0]!;
    if (media.reuse_policy !== 'POOL')
      throw counterRefusal('reassign.not_pool', language, 'MEDIA_STATE_INVALID', 409);
    if (media.status !== 'RELEASED')
      throw counterRefusal('reassign.not_released', language, 'MEDIA_STATE_INVALID', 409, {
        media_status: media.status,
      });
    const known = await client.query(
      'SELECT 1 FROM media WHERE token_hash = $1 UNION ALL SELECT 1 FROM media_identity_history WHERE token_hash = $1',
      [newTokenHash],
    );
    if ((known.rowCount ?? 0) > 0)
      throw counterRefusal('reassign.identity_known', language, 'CONFLICT_STATE', 409);
    await client.query('SELECT media_set_actor($1, $2)', [actor.userId, 'REASSIGNED']);
    try {
      await client.query('SELECT reassign_pool_media($1, $2)', [mediaId, newTokenHash]);
    } catch (error) {
      // Identité posée entre la lecture et l'écriture (index unique de la base).
      if (isSqlError(error) && error.code === '23505')
        throw counterRefusal('reassign.identity_known', language, 'CONFLICT_STATE', 409);
      throw error;
    }
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'MEDIA_REASSIGNED',
      objectType: 'media',
      objectId: mediaId,
      before: { status: 'RELEASED' },
      after: { status: 'ISSUED' },
    });
    return { media_id: mediaId, media_status: 'ISSUED' as const };
  }
}
