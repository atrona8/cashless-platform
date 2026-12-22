// Action à deux personnes `OTHER_PAYMENT_LOSS` (mission RS, WP10 ; ADR-351, ADR-74 ; FR-113 à
// FR-115). FICHIER À FAIRE RELIRE PAR UNE PERSONNE : écriture d'argent à deux. `ORGANIZER_ADMIN` ou
// `OPERATOR_ADMIN` de l'événement demande, une AUTRE personne du même rôle approuve : `ADJUSTMENT`
// source `BACKOFFICE` (payeur des écarts du contrat au débit, `A-TRANSIT` au crédit), puis
// `record_other_payment_loss` dans la MÊME transaction. La base refait ses gardes (CL082, CL007,
// deux personnes) : celles d'ici donnent le motif lisible, aucune ne remplace l'autre. La portée et
// l'achat sont lus en base, jamais du corps.
import { Injectable } from '@nestjs/common';
import { ApprovalActionRegistry, type ApprovalActionDefinition } from '../approval/action-registry';
import type { ApprovalRequestDto } from '../approval/approval.mapper';
import { ApprovalService } from '../approval/approval.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { resolveProblem } from '../errors/problem.filter';
import { isSqlError } from '../errors/sqlstate-map';
import type { StaffRole } from '../identity/roles.decorator';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { loadOtherPaymentLedger } from './other-payment-gaps.service';

/**
 * Rôles qui demandent et approuvent : le contrat nomme ceux-là, jamais d'autres (test de bornage).
 */
export const OTHER_PAYMENT_LOSS_ROLES = ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN'] as const;

export const LOSS_REASON_MIN = 3;
export const LOSS_REASON_MAX = 500;

export interface OtherPaymentLossPayload {
  other_payment_id: string;
  amount: number;
  reason: string;
  /** Portée figée à la demande : l'événement du grand livre de l'achat, lu en base. */
  scope_type: 'EVENT';
  scope_id: string;
}

const FIELDS = new Set(['other_payment_id', 'amount', 'reason', 'scope_type', 'scope_id']);

/** Le plafond est le solde d'`A-TRANSIT` du grand livre entier, pas la dette d'un seul guichet. */
const OVER_DEBT = 'Perte supérieure à l’argent en transit de l’événement.';
const ALREADY_SETTLED = 'Achat déjà rapproché, contre-passé ou passé en perte.';
/**
 * La dette du guichet que la perte réduit naît à la fermeture (SPEC §11.3). Avant, une perte couverte
 * par d'autres fonds d'`A-TRANSIT`, puis un montant non déclaré à la fermeture, chargeraient deux
 * fois le payeur.
 */
const SESSION_NOT_CLOSED = 'La session de caisse de l’achat n’est pas fermée.';

/**
 * La fermeture a déjà imputé au payeur ce que le caissier n'a pas déclaré : une perte ne porte que
 * sur l'argent déclaré et jamais rapproché (ADR-426).
 */
const ALREADY_CHARGED =
  'Le manque de ce moyen est déjà imputé au payeur à la fermeture de la caisse : ' +
  'la perte dépasse le total déclaré et non rapproché.';

/** Refus de l'exécution : la demande passe FAILED avec ce motif lisible. */
const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL007: OVER_DEBT,
  CL082: 'Achat déjà soldé, ou manque déjà imputé au payeur à la fermeture de la caisse.',
  CL003: 'Grand livre verrouillé : perte impossible.',
  CL004: 'Événement en clôture : perte impossible.',
  CL005: 'Période close : perte impossible.',
};

interface Purchase {
  id: string;
  ledger_id: string;
  event_id: string;
  currency: string;
  amount: string;
  settled: boolean;
  session_closed: boolean;
  /** Reste qu'une perte peut prendre sur la session fermée ; `null` si elle ne l'est pas. */
  loss_room: string | null;
  now: Date;
}

@Injectable()
export class OtherPaymentLossActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  /** Demande : contrôles avant création ; rien n'est écrit au grand livre. */
  async request(
    client: TxClient,
    actor: TenantActor,
    input: { ledgerId: string; otherPaymentId: string; amount: number; reason: string },
  ): Promise<ApprovalRequestDto> {
    // La portée d'abord : hors portée, aucun état de l'achat ne se devine.
    const ledger = await loadOtherPaymentLedger(client, actor, input.ledgerId);
    if (ledger.fundsModel !== 'PLATFORM') throw new ProblemException('OTHER_PAYMENT_NOT_ALLOWED');
    // Deux demandes simultanées sur le même achat : la seconde attend et voit la première.
    await client.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `other-payment-loss:${input.otherPaymentId}`,
    ]);
    const purchase = await this.purchase(client, input.otherPaymentId);
    if (!purchase || purchase.ledger_id !== input.ledgerId) throw notFound();
    if (purchase.settled) throw conflict(ALREADY_SETTLED);
    if (!purchase.session_closed) throw conflict(SESSION_NOT_CLOSED);
    if (input.amount > Number(purchase.amount))
      throw unprocessable('amount : au plus le montant de l’achat.');
    if (input.amount > Number(purchase.loss_room)) throw conflict(ALREADY_CHARGED);
    const pending = await client.query(
      `SELECT 1 FROM approval_request
        WHERE operator_id = $1 AND action = 'OTHER_PAYMENT_LOSS' AND target_id = $2
          AND status = 'PENDING' AND expires_at >= clock_timestamp()`,
      [actor.operatorId, purchase.id],
    );
    if (pending.rowCount) throw conflict('Une demande est déjà en attente sur cet achat.');
    // La dette que l'écriture peut réduire est le solde de A-TRANSIT ; la base le refait à
    // l'exécution (CL007).
    const transit = await client.query<{ balance: string }>(
      `SELECT coalesce(sum(b.balance), 0)::text AS balance
         FROM account a JOIN account_balance b ON b.account_id = a.id
        WHERE a.ledger_id = $1 AND a.code = 'A-TRANSIT'`,
      [input.ledgerId],
    );
    if (input.amount > Number(transit.rows[0]!.balance)) throw conflict(OVER_DEBT);
    const payload: OtherPaymentLossPayload = {
      other_payment_id: purchase.id,
      amount: input.amount,
      reason: input.reason,
      scope_type: 'EVENT',
      scope_id: purchase.event_id,
    };
    return this.approvals.request(
      client,
      actor.operatorId,
      { action: 'OTHER_PAYMENT_LOSS', targetId: purchase.id, payload },
      { principal: actor.principal, audit: actor.audit },
    );
  }

  /** Achat du prestataire (RLS), avec ses trois issues possibles. */
  private async purchase(client: TxClient, id: string): Promise<Purchase | undefined> {
    const { rows } = await client.query<Purchase>(
      `SELECT o.id, o.ledger_id, l.scope_id AS event_id, trim(l.currency) AS currency,
              o.amount::text,
              (o.loss_tx_id IS NOT NULL
               OR EXISTS (SELECT 1 FROM external_statement_line x WHERE x.matched_tx_id = o.tx_id)
               OR EXISTS (SELECT 1 FROM journal_transaction r
                           WHERE r.reverses_id = o.tx_id)) AS settled,
              EXISTS (SELECT 1 FROM cash_session cs
                       WHERE cs.cash_session_id = o.cash_session_id
                         AND cs.status = 'CLOSED') AS session_closed,
              other_payment_loss_room(o.id)::text AS loss_room,
              clock_timestamp() AS now
         FROM other_payment o JOIN ledger l ON l.id = o.ledger_id AND l.scope_type = 'EVENT'
        WHERE o.id = $1`,
      [id],
    );
    return rows[0];
  }

  private definition(): ApprovalActionDefinition<OtherPaymentLossPayload> {
    return {
      action: 'OTHER_PAYMENT_LOSS',
      requiredRole: OTHER_PAYMENT_LOSS_ROLES as readonly StaffRole[],
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      // Avant `decide` (approuver comme refuser) : le valideur est une AUTRE personne que le
      // demandeur. Un refus laisse la demande PENDING.
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'La perte est approuvée par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.other_payment_id)
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: 'L’achat visé par la demande n’est pas celui de sa charge utile.',
          });
        try {
          // Tout est relu sous la transaction de l'approbation.
          const purchase = await this.purchase(client, payload.other_payment_id);
          if (!purchase || purchase.event_id !== payload.scope_id)
            throw new ProblemException('VALIDATION_FAILED', {
              status: 422,
              detail: 'La portée de la demande n’est pas l’événement de l’achat.',
            });
          if (purchase.settled) throw conflict(ALREADY_SETTLED);
          if (!purchase.session_closed) throw conflict(SESSION_NOT_CLOSED);
          if (payload.amount > Number(purchase.amount))
            throw conflict('Perte supérieure au montant de l’achat.');
          if (payload.amount > Number(purchase.loss_room)) throw conflict(ALREADY_CHARGED);
          const written = await this.engine.execute(client, {
            type: 'ADJUSTMENT',
            source: 'BACKOFFICE',
            // Une perte par demande.
            idempotencyKey: `other-payment-loss:${request.id}`,
            occurredAt: purchase.now,
            ledgerId: purchase.ledger_id,
            eventId: purchase.event_id,
            currency: purchase.currency,
            createdBy: requestedBy,
            approvedBy,
            payload: { kind: 'OTHER_PAYMENT_LOSS', amount: BigInt(payload.amount) },
            metadata: {
              approval_request_id: request.id,
              other_payment_id: purchase.id,
              reason: payload.reason,
            },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà écrit une perte.',
            });
          await client.query('SELECT record_other_payment_loss($1, $2)', [
            purchase.id,
            written.transactionId,
          ]);
          return {
            result: { transaction_id: written.transactionId, amount: payload.amount },
            executedTxId: written.transactionId,
          };
        } catch (error) {
          throw failure(error);
        }
      },
    };
  }
}

const conflict = (detail: string) => new ProblemException('CONFLICT_STATE', { detail });

/**
 * Refus SQL connu → erreur métier avec un motif lisible (la demande passe FAILED) ; le reste repart
 * tel quel.
 */
function failure(error: unknown): unknown {
  if (!isSqlError(error) || !(error.code in SQL_FAILURES)) return error;
  const problem = resolveProblem(error);
  return new ProblemException(problem.code, {
    status: problem.status,
    detail: SQL_FAILURES[error.code]!,
  });
}

/**
 * Corps de la demande : `amount` et `reason`, rien d'autre (ni achat, ni grand livre, ni compte de
 * pertes).
 */
export function parseLossBody(raw: unknown): { amount: number; reason: string } {
  const body = objectOf(raw);
  const foreign = Object.keys(body).filter((key) => key !== 'amount' && key !== 'reason');
  if (foreign.length > 0) throw unprocessable(`Champ inconnu : ${foreign.join(', ')}.`);
  return { amount: amountOf(body.amount), reason: reasonOf(body.reason) };
}

function objectOf(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw unprocessable('Corps JSON (objet) attendu.');
  return raw as Record<string, unknown>;
}

function amountOf(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0)
    throw unprocessable('amount : entier strictement positif attendu.');
  return value;
}

function reasonOf(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (
    text.length < LOSS_REASON_MIN ||
    text.length > LOSS_REASON_MAX ||
    /[\r\n\u2028\u2029]|\p{Cs}/u.test(value as string) ||
    (value as string).includes('\u0000')
  )
    throw unprocessable(
      `reason : texte d’une ligne de ${LOSS_REASON_MIN} à ${LOSS_REASON_MAX} caractères.`,
    );
  return text;
}

function validatePayload(raw: unknown): OtherPaymentLossPayload {
  const p = objectOf(raw);
  const foreign = Object.keys(p).filter((key) => !FIELDS.has(key));
  if (foreign.length > 0) throw unprocessable(`Champ hors de l’action : ${foreign.join(', ')}.`);
  if (!isUuid(p.other_payment_id) || !isUuid(p.scope_id) || p.scope_type !== 'EVENT')
    throw unprocessable('other_payment_id, scope_type (EVENT) et scope_id attendus.');
  return {
    other_payment_id: p.other_payment_id,
    amount: amountOf(p.amount),
    reason: reasonOf(p.reason),
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
