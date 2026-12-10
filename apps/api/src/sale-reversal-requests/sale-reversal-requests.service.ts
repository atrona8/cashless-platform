// Demandes d'annulation hors délai (mission 14m, lot WP03 ; SUP-08, ADR-333 ; research R1 ; FR-001 à FR-003).
// Toute règle est en base (migration 0116) : `sale_reversal_request_create` (terminal), `_decide` (superviseur),
// `assert_reversible` en mode SUPERVISOR_REQUEST et `record_reversal_request_attribution`. Le rôle applicatif n'a que
// SELECT sur la table. Le terminal, le prestataire et le superviseur viennent du contexte authentifié, jamais d'un
// corps. Hors périmètre : 404 neutre. Aucune demande hors ligne (absente du protocole de synchronisation).
//
// Validation : décision (verrou de la ligne), écriture d'annulation par le moteur (`REVERSAL`, `ONLINE`,
// `approvedBy` = superviseur, clé `sale-reversal-request:<id>`) et attribution, en UNE transaction. Vente annulée entre
// la demande et la décision : la transaction est annulée, puis la demande est fermée `REFUSED/ALREADY_REVERSED`
// dans une transaction séparée validée (modèle `ReversalService.refuse`), et la réponse est `409 ALREADY_REVERSED`.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import type { DeviceContext } from '../device-identity/device-identity.port';
import { deviceScope as staffScope } from '../devices/admin/device-admin.service';
import { ProblemException } from '../errors/problem';
import { UNIQUE_CONSTRAINTS } from '../errors/sqlstate-map';
import type { IdempotentTx } from '../idempotency/idempotent.decorator';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { reduceShortfallOfReversedSale } from '../offline/processing/shortfall-reduction';
import { pageOf, type PageRequest } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import { VendorSessionGuard } from '../vendors/vendor-session-guard';
import {
  SALE_REVERSAL_FROM,
  SALE_REVERSAL_SELECT,
  saleReversalDeviceDto,
  saleReversalDto,
  type SaleReversalCreateInput,
  type SaleReversalRow,
  type SaleReversalStatus,
} from './sale-reversal-requests.dto';

/** Une demande décidée reste visible du terminal 24 h, puis seulement par filtre explicite. */
const DECIDED_VISIBLE_HOURS = 24;

/** Portée du personnel sur `r` : prestataire $1, organisateurs $2 (NULL : tout), événements de superviseur $3. */
const SCOPE = `r.operator_id = $1 AND ($2::uuid[] IS NULL
  OR r.event_id IN (SELECT e2.id FROM event e2 WHERE e2.operator_id = $1 AND e2.organizer_id = ANY($2::uuid[]))
  OR r.event_id = ANY($3::uuid[]))`;

const pgCode = (error: unknown): string | undefined => (error as { code?: string } | null)?.code;
const pgConstraint = (error: unknown): string | undefined =>
  (error as { constraint?: string } | null)?.constraint;

/** Vente déjà annulée au moment de la décision : la transaction est annulée, la demande est refusée à part. */
class AlreadyReversed extends Error {}

function isAlreadyReversed(error: unknown): boolean {
  if (error instanceof AlreadyReversed) return true;
  if (pgCode(error) === 'CL035') return true;
  const constraint = pgConstraint(error);
  return constraint !== undefined && UNIQUE_CONSTRAINTS[constraint]?.code === 'ALREADY_REVERSED';
}

@Injectable()
export class SaleReversalRequestsService {
  constructor(
    private readonly tx: TenantTx,
    private readonly audit: AuditService,
    private readonly sessions: VendorSessionGuard,
    private readonly engine: LedgerEngineService,
  ) {}

  private async byId(client: TxClient, operatorId: string, id: string): Promise<SaleReversalRow> {
    const { rows } = await client.query<SaleReversalRow>(
      `SELECT ${SALE_REVERSAL_SELECT} ${SALE_REVERSAL_FROM} WHERE r.operator_id = $1 AND r.id = $2`,
      [operatorId, id],
    );
    if (!rows[0]) throw new ProblemException('NOT_FOUND');
    return rows[0];
  }

  // ------------------------------------------------------------------ Terminal

  /**
   * Création. Ordre des refus : session du vendeur (409), vente d'un autre terminal ou prestataire (404 neutre),
   * événement non `LIVE` (409 EVENT_CLOSING), puis les règles de la base (vente annulée, déjà demandée, délai non
   * dépassé, autre vendeur).
   */
  async create(
    device: DeviceContext,
    input: SaleReversalCreateInput,
    tx: IdempotentTx,
    audit: AuditContext,
  ) {
    return tx.run(async (client) => {
      if (input.vendorSessionId === null) throw new ProblemException('VENDOR_SESSION_INVALID');
      await this.sessions.assert(client, device, input.vendorSessionId);
      const sale = await client.query<{ status: string }>(
        `SELECT e.status FROM journal_transaction t JOIN event e ON e.id = t.event_id
          WHERE t.id = $1 AND t.operator_id = $2 AND t.device_id = $3`,
        [input.transactionId, device.operatorId, device.deviceId],
      );
      if (!sale.rows[0]) throw new ProblemException('NOT_FOUND');
      if (sale.rows[0].status !== 'LIVE') throw new ProblemException('EVENT_CLOSING');
      let id: string;
      try {
        const { rows } = await client.query<{ id: string }>(
          'SELECT sale_reversal_request_create($1, $2, $3, $4, $5) AS id',
          [device.deviceId, input.vendorSessionId, input.transactionId, input.reason, input.note],
        );
        id = rows[0]!.id;
      } catch (error) {
        // Autre vendeur ou autre session : 409 REVERSAL_NOT_ALLOWED (contrat), la table des codes dit 422.
        if (pgCode(error) === 'CL036')
          throw new ProblemException('REVERSAL_NOT_ALLOWED', { status: 409 });
        throw error;
      }
      await this.audit.record(client, {
        ...audit,
        operatorId: device.operatorId,
        action: 'SALE_REVERSAL_REQUESTED',
        objectType: 'sale_reversal_request',
        objectId: id,
        after: { transaction_id: input.transactionId, reason: input.reason, status: 'PENDING' },
      });
      return saleReversalDeviceDto(await this.byId(client, device.operatorId, id));
    });
  }

  /** Demandes de CE terminal : en attente, et décidées depuis moins de 24 h (sauf filtre d'état explicite). */
  async listForDevice(
    device: DeviceContext,
    status: SaleReversalStatus | undefined,
    transactionId: string | undefined,
    page: PageRequest,
  ) {
    return this.tx.run(device.operatorId, async (client) => {
      const { rows } = await client.query<SaleReversalRow>(
        `SELECT ${SALE_REVERSAL_SELECT} ${SALE_REVERSAL_FROM}
          WHERE r.operator_id = $1 AND r.device_id = $2
            AND ($3::text IS NULL OR r.status = $3)
            AND ($4::uuid IS NULL OR r.transaction_id = $4)
            AND ($3::text IS NOT NULL OR $4::uuid IS NOT NULL OR r.status = 'PENDING'
                 OR r.decided_at > clock_timestamp() - make_interval(hours => $5))
          ORDER BY r.created_at DESC, r.id
          OFFSET $6 LIMIT $7`,
        [
          device.operatorId,
          device.deviceId,
          status ?? null,
          transactionId ?? null,
          DECIDED_VISIBLE_HOURS,
          page.offset,
          page.limit + 1,
        ],
      );
      return pageOf(rows, page, saleReversalDeviceDto);
    });
  }

  // ------------------------------------------------------------------ Personnel

  /** File de l'événement (404 si l'événement est hors de la portée de la personne). */
  async list(
    client: TxClient,
    actor: TenantActor,
    eventId: string,
    status: SaleReversalStatus | undefined,
    page: PageRequest,
  ) {
    const scope = staffScope(actor, 'read');
    const visible = await client.query(
      `SELECT 1 FROM event e WHERE e.id = $4 AND e.operator_id = $1 AND ($2::uuid[] IS NULL
         OR e.organizer_id = ANY($2::uuid[]) OR e.id = ANY($3::uuid[]))`,
      [actor.operatorId, scope.organizers, scope.events, eventId],
    );
    if (visible.rowCount === 0) throw new ProblemException('NOT_FOUND');
    const { rows } = await client.query<SaleReversalRow>(
      `SELECT ${SALE_REVERSAL_SELECT} ${SALE_REVERSAL_FROM}
        WHERE ${SCOPE} AND r.event_id = $4 AND ($5::text IS NULL OR r.status = $5)
        ORDER BY CASE r.status WHEN 'PENDING' THEN 0 ELSE 1 END,
                 CASE WHEN r.status = 'PENDING' THEN r.created_at END ASC,
                 CASE WHEN r.status <> 'PENDING' THEN r.decided_at END DESC, r.id
        OFFSET $6 LIMIT $7`,
      [
        actor.operatorId,
        scope.organizers,
        scope.events,
        eventId,
        status ?? null,
        page.offset,
        page.limit + 1,
      ],
    );
    return pageOf(rows, page, saleReversalDto);
  }

  /** Demande de la portée d'ÉCRITURE : le seul rattachement `SUPERVISOR`/`EVENT`. Sinon 404 neutre. */
  private async writable(
    client: TxClient,
    actor: TenantActor,
    requestId: string,
  ): Promise<SaleReversalRow> {
    const events = scopesHeld(actor.principal, 'SUPERVISOR', 'EVENT');
    const { rows } = await client.query<SaleReversalRow>(
      `SELECT ${SALE_REVERSAL_SELECT} ${SALE_REVERSAL_FROM}
        WHERE r.operator_id = $1 AND r.id = $2 AND r.event_id = ANY($3::uuid[])`,
      [actor.operatorId, requestId, events],
    );
    if (!rows[0]) throw new ProblemException('NOT_FOUND');
    return rows[0];
  }

  /** Décision en base ; `CL076` (déjà décidée) → 409 ; événement ni LIVE ni CLOSING → 409 EVENT_CLOSING. */
  private async decide(
    client: TxClient,
    actor: TenantActor,
    request: SaleReversalRow,
    validate: boolean,
    refusal: string | null,
  ): Promise<{ status: SaleReversalStatus }> {
    const event = await client.query<{ status: string }>('SELECT status FROM event WHERE id = $1', [
      request.event_id,
    ]);
    if (!['LIVE', 'CLOSING'].includes(event.rows[0]?.status ?? ''))
      throw new ProblemException('EVENT_CLOSING');
    const { rows } = await client.query<{ status: SaleReversalStatus }>(
      'SELECT status FROM sale_reversal_request_decide($1, $2, $3, $4)',
      [request.id, actor.principal.userId, validate, refusal],
    );
    return rows[0]!;
  }

  async refuse(client: TxClient, actor: TenantActor, requestId: string, refusal: string) {
    const request = await this.writable(client, actor, requestId);
    await this.decide(client, actor, request, false, refusal);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'SALE_REVERSAL_REFUSED',
      objectType: 'sale_reversal_request',
      objectId: request.id,
      before: { status: 'PENDING' },
      after: { status: 'REFUSED', transaction_id: request.transaction_id },
    });
    return saleReversalDto(await this.byId(client, actor.operatorId, request.id));
  }

  async validate(actor: TenantActor, requestId: string, tx: IdempotentTx) {
    try {
      return await tx.run((client) => this.validateWrite(client, actor, requestId));
    } catch (error) {
      if (!isAlreadyReversed(error)) throw error;
      // Transaction annulée : fermer la demande à part (validée), puis le refus.
      await this.closeAlreadyReversed(actor, requestId);
      throw new ProblemException('ALREADY_REVERSED');
    }
  }

  private async closeAlreadyReversed(actor: TenantActor, requestId: string): Promise<void> {
    try {
      await this.tx.run(actor.operatorId, async (client) => {
        const request = await this.writable(client, actor, requestId);
        await client.query('SELECT sale_reversal_request_decide($1, $2, true, NULL)', [
          request.id,
          actor.principal.userId,
        ]);
        await this.audit.record(client, {
          ...actor.audit,
          operatorId: actor.operatorId,
          action: 'SALE_REVERSAL_REFUSED',
          objectType: 'sale_reversal_request',
          objectId: request.id,
          before: { status: 'PENDING' },
          after: { status: 'REFUSED', refusal_reason: 'ALREADY_REVERSED' },
        });
      });
    } catch (error) {
      // Décidée entre-temps par une autre personne (CL076) ou disparue : la réponse reste le conflit d'origine.
      if (pgCode(error) !== 'CL076' && !(error instanceof ProblemException)) throw error;
    }
  }

  private async validateWrite(client: TxClient, actor: TenantActor, requestId: string) {
    const request = await this.writable(client, actor, requestId);
    const decided = await this.decide(client, actor, request, true, null);
    if (decided.status === 'REFUSED') throw new AlreadyReversed();
    const { rows } = await client.query<{
      ledger_id: string;
      event_id: string;
      media_id: string | null;
    }>("SELECT * FROM assert_reversible($1, 'SUPERVISOR_REQUEST', NULL, NULL, NULL, NULL, $2)", [
      request.transaction_id,
      request.id,
    ]);
    const sale = rows[0]!;
    const ledger = await client.query<{ currency: string }>(
      'SELECT currency FROM ledger WHERE id = $1',
      [sale.ledger_id],
    );
    const written = await this.engine.execute(client, {
      type: 'REVERSAL',
      source: 'ONLINE',
      idempotencyKey: `sale-reversal-request:${request.id}`,
      occurredAt: new Date(),
      ledgerId: sale.ledger_id,
      eventId: sale.event_id,
      currency: ledger.rows[0]!.currency.trim(),
      deviceId: request.device_id,
      ...(sale.media_id ? { mediaId: sale.media_id } : {}),
      reversesId: request.transaction_id,
      approvedBy: actor.principal.userId,
      payload: {},
      metadata: { sale_reversal_request_id: request.id, reason: request.reason },
    });
    if (!written.transactionId || written.replayed)
      throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
        detail: 'Cette clé a déjà servi à une écriture.',
      });
    await client.query('SELECT record_reversal_request_attribution($1, $2)', [
      written.transactionId,
      request.id,
    ]);
    await reduceShortfallOfReversedSale(client, request.transaction_id, written.transactionId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'SALE_REVERSAL_VALIDATED',
      objectType: 'sale_reversal_request',
      objectId: request.id,
      before: { status: 'PENDING' },
      after: { status: 'VALIDATED', reversal_tx_id: written.transactionId },
    });
    return saleReversalDto(await this.byId(client, actor.operatorId, request.id));
  }
}
