// Achat d'UV au guichet (`createDeskTopup` ; mission 6 WP09, mission RS WP08 ; FR-004 à FR-008, FR-101 à FR-117 ;
// ADR-351, ADR-352, ADR-417). Ordre dans UNE transaction : terminal FOR UPDATE (en tête), autorisation, mode
// `TOPUP_DESK`, devise, SESSION ouverte (avant toute écriture), lecture du bracelet (neuf et admis
// par l’événement : activation `FIRST_TOPUP`, AL WP17, FR-028), jeton du superviseur s’il est
// présenté, écriture par le moteur (source `ONLINE` fixée ici : jamais lue du corps, jamais de découpage),
// rattachement à la session (`attach_cash_tx` en espèces, `record_other_payment` sinon), lecture consommée, numéro au
// registre (`accept`), audit.
//
// Moyen `CASH` : `TOPUP_CASH`, comme avant. Moyen `OTHER` : `TOPUP_OTHER`, modèle `PLATFORM` seul (CL093) ; preuve et
// superviseur exigés par la base aux seuils de l'événement à l'instant de l'écriture (CL094, CL095). L'auteur
// enregistré est la personne authentifiée ; le valideur, celui du jeton, consommé une seule fois.
//
// Photo du reçu : envoyée AVANT la transaction (`prepare`), rattachée dedans (`attach`). Pour qu'aucune requête
// refusée n'atteigne le stockage, la même écriture est d'abord jouée à blanc puis annulée (`rehearse`).
//
// Le portefeuille crédité est celui de l'attribution ouverte du bracelet (jamais un champ du corps) ; la caisse
// est celle de la session (jamais un champ du corps). `occurred_at` du terminal est informatif : l'heure écrite est
// celle de la base. Aucune réponse ne porte le solde ou le théorique de la caisse (A27).
//
// Registre des numéros : réussite rangée dans la transaction (`accept`), refus définitif 4xx en transaction
// séparée (`reject`). `content_sha256` : `seq`, `type`, `occurred_at`, `amount`, `currency`, `tap` (jamais
// `tap_id`, champ d'état : §3.3), à l'image de `purchaseContent`. Le moyen et la preuve n'y entrent pas : c'est
// l'empreinte de la requête entière (idempotence) qui refuse leur changement sous la même clé.
//
// Frais d'activation et caution de mode C : sur le premier crédit payé du rattachement, dans la transaction du
// crédit (ADR-441, `ActivationFeeService`) ; un crédit qui ne les couvre pas est refusé, sans rien écrire.
// Ancienne caution `DUE` (R-06) : prise par `afterCredit`, APRÈS le COMMIT du crédit, dans une transaction
// distincte. Un échec de cette caution n'altère jamais le crédit ni la réponse.
import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';
import { ActivationFeeService } from '../../activation-fee/activation-fee.service';
import { checkApprovalGrant } from '../../approval/issue/approval-binding';
import { consumeOnsiteApproval, type OnsiteRequest } from '../../approval/onsite/onsite-approval';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { CascadeService } from '../../configuration/cascade.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { assertDeviceMode, type DeviceContext } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import { resolveProblem } from '../../errors/problem.filter';
import type { Language } from '../../http/language';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { LedgerEngineService } from '../../ledger/ledger-engine.service';
import { ActivationService, TraceNotConfirmed } from '../../media/lifecycle/activation.service';
import {
  CounterAccess,
  requireCashSession,
  type CounterActor,
} from '../../media/lifecycle/counter-access';
import { DeferredAudit } from '../../media/lifecycle/deferred-audit';
import { DepositService } from '../../media/lifecycle/deposit.service';
import { counterRefusal, type DepositState } from '../../media/lifecycle/lifecycle.dto';
import { lockCounterMedia } from '../../media/lifecycle/release.service';
import { TapRefused, TapService, type RegisteredTap } from '../../media/taps/tap.service';
import {
  DURABLE_RESULTS,
  tapProblem,
  type TapInput,
  type TapResult,
} from '../../media/taps/taps.dto';
import { conflict, invalid } from '../../organization/platform/platform.dto';
import { chainedContent, contentSha256 } from '@cashless/shared-rules';
import { DeviceSeqRegistry, isRegistrable } from '../../payments/device-seq-registry';
import { checkReceipt, ReceiptRejectedError } from '../../receipts/receipt-format';
import {
  ReceiptsService,
  ReceiptStorageError,
  type PreparedReceipt,
} from '../../receipts/receipts.service';
import type { OtherMethod } from '../../ledger/builders/festival/topup';
import { parseDeskTopup, type DeskTopupInput } from './desk-topup.dto';

const CASH_ACCOUNT_PREFIX = 'A-CAISSE-';

export interface DeskTopupArgs {
  req: Request;
  device: DeviceContext;
  seq: bigint;
  key: string;
  body: unknown;
  language: Language;
}

export interface DeskTopupResult {
  transaction_id: string;
  idempotency_key: string;
  type: 'TOPUP_CASH' | 'TOPUP_OTHER';
  method: 'CASH' | 'OTHER';
  other_method: OtherMethod | null;
  other_payment_id: string | null;
  status: 'SUCCEEDED';
  amount: number;
  currency: string;
  wallet_id: string;
  balance_after: { spendable: number; paid: number; promo: number };
  deposit: DepositState | null;
  activation_fee?: number;
  cash_session_id: string;
  media_activated: boolean;
}

/** Lecture suspecte d'un bracelet neuf : sa trace se valide autrement (`traceSuspectRead`). */
class SuspectUnactivatedRead extends TapRefused {
  constructor(
    result: Exclude<TapResult, 'OK'>,
    readonly mediaId: string,
    readonly userId: string,
  ) {
    super(result);
  }
}

/** Refus d'`activate` sur la puce ou sa signature, que `register_tap` n'a pas encore pu juger. */
const CHIP_REFUSALS: Partial<Record<string, Exclude<TapResult, 'OK'>>> = {
  MEDIA_UID_MISMATCH: 'UID_MISMATCH',
  MEDIA_SIGNATURE_MISMATCH: 'SIGNATURE_MISMATCH',
};

/** Le bracelet tel que le guichet le relit sous verrou. */
interface CounterBracelet {
  status: string;
  wallet_id: string | null;
  ledger_id: string | null;
}

interface Progress {
  tap: TapInput | null;
  mediaId: string | null;
  audit: AuditContext | null;
}

/** Annule la répétition à blanc : levée après la dernière écriture, attrapée aussitôt. */
class Rehearsed extends Error {}

/** Contenu chaîné de la recharge, calculé sur le corps TEL QUE REÇU (un corps mal formé a aussi un contenu). */
function topupContent(seq: bigint, body: unknown): Buffer | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const raw = body as Record<string, unknown>;
  return contentSha256(
    chainedContent({
      seq,
      type: raw.method === 'OTHER' ? 'TOPUP_OTHER' : 'TOPUP_CASH',
      occurred_at: raw.occurred_at,
      amount: raw.amount,
      currency: raw.currency,
      tap: raw.tap,
    }),
  );
}

@Injectable()
export class DeskTopupService {
  private readonly log = new Logger(DeskTopupService.name);

  constructor(
    private readonly counter: CounterAccess,
    private readonly taps: TapService,
    private readonly engine: LedgerEngineService,
    private readonly deposits: DepositService,
    private readonly activation: ActivationService,
    private readonly audit: AuditService,
    private readonly registry: DeviceSeqRegistry,
    private readonly receipts: ReceiptsService,
    private readonly tenant: TenantTx,
    private readonly cascade: CascadeService,
    private readonly fees: ActivationFeeService,
  ) {}

  async create(
    args: DeskTopupArgs,
    tx: IdempotentTx,
  ): Promise<{
    result: DeskTopupResult;
    operatorId: string;
    mediaId: string;
    audit: AuditContext;
  }> {
    const progress: Progress = { tap: null, mediaId: null, audit: null };
    try {
      const input = parseDeskTopup(args.body);
      progress.tap = input.tap;
      // Identifiant de l'achat « Autre » choisi ici : la photo chiffrée y est liée avant l'écriture.
      const purchaseId = randomUUID();
      let receipt: PreparedReceipt | null = null;
      if (input.method === 'OTHER' && input.proof?.kind === 'PHOTO') {
        await this.rehearse(args, input, progress, purchaseId);
        receipt = await this.receipts.prepare(
          args.device.operatorId,
          purchaseId,
          input.proof.base64,
        );
      }
      const result = await tx.run((client) =>
        this.write(client, args, input, progress, purchaseId, receipt),
      );
      return {
        result,
        operatorId: args.device.operatorId,
        mediaId: progress.mediaId!,
        audit: progress.audit!,
      };
    } catch (error) {
      return this.refuse(error, args, progress);
    }
  }

  /**
   * Caution due du bracelet, APRÈS la validation du crédit (transaction distincte). Toute erreur est attrapée et
   * journalisée sans donnée personnelle : la caution reste `DUE`, le crédit et la réponse sont intacts.
   */
  async afterCredit(operatorId: string, mediaId: string, audit: AuditContext): Promise<void> {
    try {
      await this.deposits.takeDueDeposit(operatorId, mediaId, audit);
    } catch (error) {
      const problem = resolveProblem(error);
      this.log.warn(`caution due non prise : media_id=${mediaId} code=${problem.code}`);
    }
  }

  // ------------------------------------------------------------------------------ l'écriture

  /**
   * L'écriture entière, sans la photo, puis annulée : rôle, session, bracelet, plafonds, seuils et jeton sont jugés
   * par le code et la base mêmes qui écriront, avant tout envoi au stockage. Rien n'est validé, le jeton n'est pas
   * consommé. Le contrôle différé « photo obligatoire » ne joue qu'à la validation : elle n'a pas lieu.
   */
  private async rehearse(
    args: DeskTopupArgs,
    input: DeskTopupInput,
    progress: Progress,
    purchaseId: string,
  ): Promise<void> {
    try {
      await this.tenant.run(args.device.operatorId, async (client) => {
        await this.write(client, args, input, progress, purchaseId, null);
        throw new Rehearsed();
      });
    } catch (error) {
      if (!(error instanceof Rehearsed)) throw error;
    }
  }

  private async enforceCappedThresholds(
    client: TxClient,
    eventId: string,
    input: Extract<DeskTopupInput, { method: 'OTHER' }>,
    approver: string | null,
  ): Promise<void> {
    const config = await this.cascade.resolveForEvent(client, eventId);
    const { rows } = await client.query<{ proof: string; supervisor: string }>(
      `SELECT other_payment_proof_threshold::text AS proof,
              other_payment_supervisor_threshold::text AS supervisor FROM event WHERE id = $1`,
      [eventId],
    );
    const applied = (own: string, capKey: string): bigint => {
      const cap = config[capKey]?.value;
      return typeof cap === 'number' && BigInt(cap) < BigInt(own) ? BigInt(cap) : BigInt(own);
    };
    const event = rows[0]!;
    if (
      input.amount > applied(event.proof, 'other_payment_proof_threshold_cap') &&
      input.proof === null
    )
      throw new ProblemException('OTHER_PAYMENT_PROOF_REQUIRED');
    if (
      input.amount > applied(event.supervisor, 'other_payment_supervisor_threshold_cap') &&
      approver === null
    )
      throw new ProblemException('APPROVAL_REQUIRED');
  }

  private async write(
    client: TxClient,
    args: DeskTopupArgs,
    input: DeskTopupInput,
    progress: Progress,
    purchaseId: string,
    receipt: PreparedReceipt | null,
  ): Promise<DeskTopupResult> {
    const { device, language } = args;
    // 1. Terminal pris FOR UPDATE en première instruction (ordre global des verrous) ; heure de la base.
    const clock = await client.query<{ now: Date }>(
      // lock_device (DEFINER) : cashless_app n'a aucun UPDATE sur device ; faux = introuvable (aucune ligne).
      "SELECT clock_timestamp() AS now FROM (SELECT lock_device($1, 'UPDATE') AS ok) l WHERE l.ok",
      [device.deviceId],
    );
    if (!clock.rows[0]) throw new ProblemException('NOT_FOUND');
    const occurredAt = clock.rows[0].now;
    // 2. Autorisation, mode, devise, session ouverte : AVANT toute écriture et toute lecture consommée.
    const actor = await this.counter.authorize(client, args.req);
    progress.audit = actor.audit;
    assertDeviceMode(actor.device, ['TOPUP_DESK']);
    if (input.currency !== actor.currency)
      throw invalid('currency : la devise de l’événement de ce terminal est attendue.');
    // « Autre » crédite : jamais quand la passerelle détient l'autorité de débit (contrat).
    if (input.method === 'OTHER' && actor.debitAuthority === 'EDGE')
      throw new ProblemException('OTHER_PAYMENT_NOT_ALLOWED');
    const session = requireCashSession(actor, language, input.cashSessionId);
    if (!session.code.startsWith(CASH_ACCOUNT_PREFIX))
      throw new Error('compte de la session de caisse : code inattendu');
    // La session est celle de la personne authentifiée, ligne verrouillée : jamais celle d'un autre caissier
    // (SPEC §3.3, FR-102). Avant toute écriture, toute photo envoyée et tout jeton consommé.
    await client.query('SELECT lock_own_cash_session($1, $2)', [session.id, actor.userId]);
    // Format et taille de la photo, et type annoncé égal au type reconnu à ses octets.
    if (input.method === 'OTHER' && input.proof?.kind === 'PHOTO') {
      if (checkReceipt(input.proof.base64).mediaType !== input.proof.mediaType)
        throw new ReceiptRejectedError();
    }
    // Les lignes d'audit posées avant le grand livre sont retenues, puis écrites après lui (ordre des verrous).
    const trail = new DeferredAudit();
    // 3. Le bracelet : lecture embarquée ou citée, visible de l'organisateur, actif, portefeuille de l'attribution.
    //    Neuf et admis à la première recharge : activé ici, dans cette transaction.
    const { presented, activated, mediaId, row } = await this.lockedBracelet(
      client,
      actor,
      input,
      occurredAt,
      language,
      trail,
      progress,
    );
    if (row.status !== 'ACTIVE')
      throw counterRefusal('cash_due.media_blocked', language, 'MEDIA_STATE_INVALID', 409, {
        media_status: row.status,
      });
    if (!row.wallet_id) throw new ProblemException('MEDIA_NOT_ACTIVATED');
    if (row.ledger_id !== actor.ledgerId)
      throw conflict(
        'Le portefeuille de ce bracelet n’appartient pas à l’événement de ce terminal.',
      );
    const walletId = row.wallet_id;
    // Frais d'activation et caution de mode C : sur ce crédit, qui doit les couvrir (ADR-441).
    // Vérifié avant le jeton, la photo (répétition à blanc) et toute écriture ; les verrous
    // (portefeuille, bracelets) sont pris avant les soldes.
    const due = await this.fees.open(client, {
      walletId,
      ledgerId: actor.ledgerId,
      eventId: actor.eventId,
      at: occurredAt,
    });
    this.fees.assertCovers(due, input.amount);
    // 4. Le jeton présenté : consommé ici (usage unique, avec le travail), et émis pour CE terminal.
    const approval = (args.req as OnsiteRequest).onsiteApproval;
    let approver: string | null = null;
    if (approval) {
      approver = await consumeOnsiteApproval(client, args.req, trail);
      await checkApprovalGrant(
        client,
        approval.jti,
        approval.operationId,
        approval.actHash,
        device.deviceId,
      );
    }
    // Seuils « Autre » : le plus petit de l'événement et du plafond du prestataire à cet instant. La base ne juge
    // que ceux de l'événement ; un plafond abaissé après le réglage s'applique ici.
    if (input.method === 'OTHER')
      await this.enforceCappedThresholds(client, actor.eventId, input, approver);
    // 5. Le crédit : source `ONLINE` fixée ici, caisse = celle de la session.
    const command = {
      source: 'ONLINE',
      idempotencyKey: args.key,
      occurredAt,
      ledgerId: actor.ledgerId,
      eventId: actor.eventId,
      currency: actor.currency,
      deviceId: device.deviceId,
      mediaId,
      createdBy: actor.userId,
      metadata: {
        cash_session_id: session.id,
        device_occurred_at: input.occurredAt.toISOString(),
      },
    } as const;
    // Le compte `A-AUTRE-<moyen>` doit exister avant l'écriture ; hors `PLATFORM` : CL093.
    if (input.method === 'OTHER') {
      await client.query('SELECT ensure_other_payment_account($1, $2)', [
        actor.ledgerId,
        input.otherMethod,
      ]);
    }
    const result = await this.engine.execute(
      client,
      input.method === 'CASH'
        ? {
            ...command,
            type: 'TOPUP_CASH',
            payload: {
              walletId,
              cashDesk: session.code.slice(CASH_ACCOUNT_PREFIX.length),
              amount: input.amount,
            },
          }
        : {
            ...command,
            type: 'TOPUP_OTHER',
            approvedBy: approver ?? undefined,
            payload: { walletId, otherMethod: input.otherMethod, amount: input.amount },
          },
    );
    const transactionId = result.transactionId;
    if (!transactionId) throw new Error('recharge au guichet : transaction non écrite');
    let otherPaymentId: string | null = null;
    if (input.method === 'CASH') {
      await client.query('SELECT attach_cash_tx($1, $2)', [session.id, transactionId]);
    } else {
      const proof = input.proof;
      const recorded = await client.query<{ id: string }>(
        'SELECT record_other_payment($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AS id',
        [
          purchaseId,
          transactionId,
          session.id,
          input.otherMethod,
          input.amount.toString(),
          proof?.kind ?? null,
          proof?.kind === 'REFERENCE_SUFFIX' ? proof.referenceSuffix : null,
          approver,
          approver ? approval!.jti : null,
          actor.userId,
        ],
      );
      otherPaymentId = recorded.rows[0]!.id;
      // Rejeu au grand livre : l'achat existant garde sa photo, l'envoi en trop sera effacé.
      if (receipt && otherPaymentId === purchaseId)
        await this.receipts.attach(client, otherPaymentId, receipt);
    }
    if (presented.tapId) await this.taps.consume(client, presented.tapId, transactionId);
    const charged = await this.fees.apply(client, due, {
      operatorId: actor.operatorId,
      walletId,
      ledgerId: actor.ledgerId,
      eventId: actor.eventId,
      currency: actor.currency,
      source: 'ONLINE',
      occurredAt,
      createdBy: actor.userId,
      deviceId: device.deviceId,
      audit: actor.audit,
      sink: trail,
    });
    // 6. Le numéro, dans la même transaction que l'écriture.
    const content = topupContent(args.seq, args.body);
    if (content === null) throw new Error('contenu du registre : corps non objet après validation');
    await this.registry.accept(client, {
      deviceId: device.deviceId,
      seq: args.seq,
      content,
      transactionId,
    });
    // 7. Réponse : soldes du portefeuille et état de la caution, lus dans CETTE transaction.
    const wallet = await this.activation.walletSummary(client, walletId);
    const deposit = await this.deposits.state(client, mediaId);
    // Soldes verrouillés et écrits : la chaîne d'audit peut l'être (dernier verrou pris).
    await trail.flush(client, this.audit);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'CASH_TOPUP',
      objectType: 'journal_transaction',
      objectId: transactionId,
      after: {
        amount: Number(input.amount),
        currency: actor.currency,
        cash_session_id: session.id,
        device_id: device.deviceId,
        media_id: mediaId,
        ...(charged.fee > 0n ? { activation_fee: Number(charged.fee) } : {}),
        ...(input.method === 'OTHER'
          ? {
              method: input.method,
              other_method: input.otherMethod,
              other_payment_id: otherPaymentId,
              proof_kind: input.proof?.kind ?? null,
            }
          : {}),
      },
    });
    return {
      transaction_id: transactionId,
      idempotency_key: args.key,
      type: input.method === 'CASH' ? 'TOPUP_CASH' : 'TOPUP_OTHER',
      method: input.method,
      other_method: input.method === 'OTHER' ? input.otherMethod : null,
      other_payment_id: otherPaymentId,
      status: 'SUCCEEDED',
      amount: Number(input.amount),
      currency: actor.currency,
      wallet_id: walletId,
      balance_after: { spendable: wallet.spendable, paid: wallet.paid, promo: wallet.promo },
      // Caution prise sur cette recharge, ou ancienne caution encore due.
      deposit: deposit.status === 'DUE' || charged.deposits.has(mediaId) ? deposit : null,
      ...(charged.fee > 0n ? { activation_fee: Number(charged.fee) } : {}),
      cash_session_id: session.id,
      media_activated: activated,
    };
  }

  /**
   * Le bracelet présenté, verrouillé avec ceux de son portefeuille (ordre unique avec le PSP,
   * ADR-441). S'il a été rattaché entre la lecture et les verrous (deux premières recharges
   * simultanées), le point de reprise rend les verrous et tout est refait dans le bon ordre.
   */
  private async lockedBracelet(
    client: TxClient,
    actor: CounterActor,
    input: DeskTopupInput,
    occurredAt: Date,
    language: Language,
    trail: DeferredAudit,
    progress: Progress,
  ): Promise<{
    presented: RegisteredTap;
    activated: boolean;
    mediaId: string;
    row: CounterBracelet;
  }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await client.query('SAVEPOINT counter_bracelet');
      const locked = await this.fees.lockPresented(
        client,
        input.tap ? { tokenHash: input.tap.tokenHash } : { tapId: input.tapId! },
      );
      const { presented, activated } = input.tap
        ? await this.presentedOrActivated(client, actor, input.tap, occurredAt, language, trail)
        : {
            presented: await this.taps.byId(client, actor.device, input.tapId!),
            activated: false,
          };
      if (!presented.mediaId) throw new TapRefused('UNKNOWN');
      const mediaId = presented.mediaId;
      progress.mediaId = mediaId;
      await lockCounterMedia(client, actor, mediaId);
      const media = await client.query<CounterBracelet>(
        `SELECT m.status, ma.wallet_id, w.ledger_id
           FROM media m
           LEFT JOIN media_assignment ma ON ma.media_id = m.id AND ma.released_at IS NULL
                                        AND ma.wallet_id = m.wallet_id AND ma.currency = $2
           LEFT JOIN wallet w ON w.id = ma.wallet_id
          WHERE m.id = $1`,
        [mediaId, actor.currency],
      );
      const row = media.rows[0]!;
      if (activated || row.wallet_id === null || row.wallet_id === locked)
        return { presented, activated, mediaId, row };
      await client.query('ROLLBACK TO SAVEPOINT counter_bracelet');
    }
    throw conflict('Ce bracelet vient de changer de portefeuille : présentez-le à nouveau.');
  }

  /**
   * Lecture embarquée. Un bracelet jamais activé (`NOT_ACTIVATED`, qui n'enregistre aucune
   * lecture) est activé par `activateMedia`, canal `FIRST_TOPUP`, puis sa lecture est rejouée :
   * elle s'enregistre alors, avec tous les contrôles d'un bracelet actif, et la recharge la
   * consomme. Non admis : le refus d'un bracelet non activé.
   */
  private async presentedOrActivated(
    client: TxClient,
    actor: CounterActor,
    tap: TapInput,
    occurredAt: Date,
    language: Language,
    trail: DeferredAudit,
  ): Promise<{ presented: RegisteredTap; activated: boolean }> {
    const first = await this.taps.registerOrRefuse(client, actor.device, tap, [
      'OK',
      'NOT_ACTIVATED',
    ]);
    if (first.result === 'OK') return { presented: first, activated: false };
    if (!first.mediaId || !(await this.activation.allowsFirstTopup(client, actor, first.mediaId)))
      throw new TapRefused('NOT_ACTIVATED');
    const mediaId = first.mediaId;
    try {
      // Sans portefeuille ni client cités : `activateMedia` en ouvre un anonyme, ou refuse
      // (`ACCOUNT_REQUIRED`).
      await this.activation.activate(
        client,
        actor,
        {
          tap,
          channel: 'FIRST_TOPUP',
          walletId: null,
          customerId: null,
          depositPayment: null,
          occurredAt,
        },
        language,
        trail,
      );
      return {
        presented: await this.taps.registerOrRefuse(client, actor.device, tap),
        activated: true,
      };
    } catch (error) {
      const result =
        error instanceof TapRefused
          ? error.result
          : error instanceof ProblemException
            ? CHIP_REFUSALS[error.code]
            : undefined;
      if (result && DURABLE_RESULTS.includes(result))
        throw new SuspectUnactivatedRead(result, mediaId, actor.userId);
      throw error;
    }
  }

  // ------------------------------------------------------------------------------ le refus

  /**
   * Transaction annulée : le refus définitif 4xx est rangé au registre (transaction séparée, validée), puis les
   * effets durables d'une lecture suspecte sont rejoués seuls (`settleRefusal`), et l'erreur repart.
   */
  private async refuse(error: unknown, args: DeskTopupArgs, progress: Progress): Promise<never> {
    const visible = this.visibleError(error);
    const problem = resolveProblem(visible);
    const content = topupContent(args.seq, args.body);
    let registryError: { error: unknown } | null = null;
    if (content !== null && isRegistrable(problem, visible)) {
      try {
        await this.registry.reject(
          args.device.operatorId,
          { deviceId: args.device.deviceId, seq: args.seq, content, reason: problem.code },
          'ONLINE',
        );
      } catch (registry) {
        registryError = { error: registry };
      }
    }
    if (error instanceof TapRefused) {
      try {
        if (error instanceof SuspectUnactivatedRead)
          await this.traceSuspectRead(error, args.device, progress.tap!);
        else await this.taps.settleRefusal(error, args.device, progress.tap);
      } catch (settled) {
        throw registryError ? registryError.error : settled;
      }
    }
    throw registryError ? registryError.error : visible;
  }

  /** Transaction à part, validée : liste noire et anomalie restent, la recharge et l'activation sont annulées. */
  private async traceSuspectRead(
    error: SuspectUnactivatedRead,
    device: DeviceContext,
    tap: TapInput,
  ): Promise<void> {
    try {
      await this.tenant.run(device.operatorId, (client) =>
        this.activation.traceSuspectRead(
          client,
          device,
          error.userId,
          error.mediaId,
          tap,
          error.result,
        ),
      );
    } catch (failure) {
      if (!(failure instanceof TraceNotConfirmed)) throw failure;
    }
  }

  private visibleError(error: unknown): unknown {
    if (error instanceof TapRefused) return this.tapError(error);
    if (error instanceof ReceiptRejectedError) return new ProblemException('RECEIPT_INVALID');
    // Stockage des photos en panne : rien n'est écrit, la clé est relâchée (503, rejouable).
    if (error instanceof ReceiptStorageError) {
      this.log.error(error.message); // raison seule, sans clé d'objet
      return new ProblemException('SERVICE_UNAVAILABLE');
    }
    return error;
  }

  private tapError(error: TapRefused): ProblemException {
    return error.alreadyActive
      ? new ProblemException('MEDIA_STATE_INVALID', { status: 409 })
      : tapProblem(error.result);
  }
}
