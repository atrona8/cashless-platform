// Appels des stands (mission 14i, lot WP03 ; spec US1, FR-001 à FR-006 ; data-model « stand_call » ; ADR-328).
// Toute écriture passe par les quatre fonctions SECURITY DEFINER de la migration 0112 (`stand_call_create`,
// `_cancel`, `_take`, `_close`) : le rôle applicatif n'a que SELECT sur la table. Le terminal et le prestataire
// viennent du contexte authentifié ; le superviseur est borné à ses événements `EVENT` (jamais à un identifiant
// reçu). Lecture : mêmes périmètres que les terminaux (`deviceScope`, ADR-326). Hors périmètre : 404 neutre.
// Aucune écriture au grand livre ; aucune donnée de PIN ni chaîne d'audit lue.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import type { DeviceContext } from '../device-identity/device-identity.port';
import { deviceScope as staffScope } from '../devices/admin/device-admin.service';
import { ProblemException } from '../errors/problem';
import type { IdempotentTx } from '../idempotency/idempotent.decorator';
import {
  conflict,
  pageOf,
  unprocessable,
  type PageRequest,
} from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import {
  STAND_CALL_FROM,
  STAND_CALL_SELECT,
  standCallDeviceDto,
  standCallDto,
  type StandCallCloseOutcome,
  type StandCallCreateInput,
  type StandCallRow,
  type StandCallStatus,
} from './stand-calls.dto';

/** Un appel clos depuis moins de 10 minutes reste rendu au terminal (il lit « clos »), puis disparaît. */
const CLOSED_VISIBLE_MINUTES = 10;

/** Portée du personnel sur `c` : prestataire $1, organisateurs $2 (NULL : tout), événements de superviseur $3. */
const SCOPE = `c.operator_id = $1 AND ($2::uuid[] IS NULL
  OR c.event_id IN (SELECT e2.id FROM event e2 WHERE e2.operator_id = $1 AND e2.organizer_id = ANY($2::uuid[]))
  OR c.event_id = ANY($3::uuid[]))`;

interface Scope {
  organizers: string[] | null;
  events: string[];
}

/** Écriture : le seul rattachement `SUPERVISOR`/`EVENT`, jamais une portée plus large. */
const writeScope = (actor: TenantActor): Scope => ({
  organizers: [],
  events: scopesHeld(actor.principal, 'SUPERVISOR', 'EVENT'),
});

const pgCode = (error: unknown): string | undefined => (error as { code?: string } | null)?.code;

@Injectable()
export class StandCallsService {
  constructor(
    private readonly tx: TenantTx,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------------ Terminal

  private async deviceView(client: TxClient, operatorId: string, callId: string) {
    const { rows } = await client.query<StandCallRow>(
      `SELECT ${STAND_CALL_SELECT} ${STAND_CALL_FROM} WHERE c.operator_id = $1 AND c.id = $2`,
      [operatorId, callId],
    );
    return standCallDeviceDto(rows[0]!);
  }

  /** Création : terminal sans point de vente ou événement non `LIVE` → 422 ; appel déjà ouvert → 409 (base). */
  async create(device: DeviceContext, input: StandCallCreateInput, tx: IdempotentTx) {
    return tx.run(async (client) => {
      if (!device.posId || !device.eventId)
        throw unprocessable('Ce terminal n’est rattaché à aucun point de vente.');
      const ev = await client.query<{ status: string }>(
        'SELECT status FROM event WHERE id = $1 AND operator_id = $2',
        [device.eventId, device.operatorId],
      );
      if (ev.rows[0]?.status !== 'LIVE')
        throw unprocessable('L’événement de ce terminal n’est pas en cours.');
      const { rows } = await client.query<{ id: string }>(
        'SELECT (stand_call_create($1, $2, $3)).id AS id',
        [device.deviceId, input.reason, input.note],
      );
      return this.deviceView(client, device.operatorId, rows[0]!.id);
    });
  }

  /** Appel non clos du terminal, ou clos depuis moins de 10 minutes ; sinon 404. */
  async current(device: DeviceContext) {
    return this.tx.run(device.operatorId, async (client) => {
      const { rows } = await client.query<StandCallRow>(
        `SELECT ${STAND_CALL_SELECT} ${STAND_CALL_FROM}
          WHERE c.operator_id = $1 AND c.device_id = $2
            AND (c.status <> 'CLOSED' OR c.closed_at > clock_timestamp() - make_interval(mins => $3))
          ORDER BY c.created_at DESC, c.id LIMIT 1`,
        [device.operatorId, device.deviceId, CLOSED_VISIBLE_MINUTES],
      );
      if (!rows[0]) throw new ProblemException('NOT_FOUND');
      return standCallDeviceDto(rows[0]);
    });
  }

  /** Annulation par le terminal : acteur nul, origine terminal ; aucun appel non clos : 404 (base). */
  async cancel(device: DeviceContext, tx: IdempotentTx, audit: AuditContext) {
    return tx.run(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        'SELECT (stand_call_cancel($1)).id AS id',
        [device.deviceId],
      );
      const id = rows[0]!.id;
      await this.audit.record(client, {
        ...audit,
        operatorId: device.operatorId,
        action: 'STAND_CALL_CANCELLED',
        objectType: 'stand_call',
        objectId: id,
        after: { status: 'CLOSED', outcome: 'CANCELLED_BY_STAND', device_id: device.deviceId },
      });
      return this.deviceView(client, device.operatorId, id);
    });
  }

  // ------------------------------------------------------------------ Personnel

  /** Appels de l'événement (404 si l'événement est hors de la portée de la personne). */
  async list(
    client: TxClient,
    actor: TenantActor,
    eventId: string,
    status: StandCallStatus | undefined,
    page: PageRequest,
  ) {
    const scope = staffScope(actor, 'read');
    const visible = await client.query(
      `SELECT 1 FROM event e WHERE e.id = $4 AND e.operator_id = $1 AND ($2::uuid[] IS NULL
         OR e.organizer_id = ANY($2::uuid[]) OR e.id = ANY($3::uuid[]))`,
      [actor.operatorId, scope.organizers, scope.events, eventId],
    );
    if (visible.rowCount === 0) throw new ProblemException('NOT_FOUND');
    const { rows } = await client.query<StandCallRow>(
      `SELECT ${STAND_CALL_SELECT} ${STAND_CALL_FROM}
        WHERE ${SCOPE} AND c.event_id = $4 AND ($5::text IS NULL OR c.status = $5)
        ORDER BY CASE c.status WHEN 'OPEN' THEN 0 WHEN 'TAKEN' THEN 1 ELSE 2 END,
                 CASE WHEN c.status <> 'CLOSED' THEN c.created_at END ASC,
                 CASE WHEN c.status = 'CLOSED' THEN c.closed_at END DESC, c.id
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
    return pageOf(rows, page, standCallDto);
  }

  async detail(client: TxClient, actor: TenantActor, callId: string) {
    const scope = staffScope(actor, 'read');
    return standCallDto(await this.find(client, actor, scope, callId));
  }

  private async find(
    client: TxClient,
    actor: TenantActor,
    scope: Scope,
    callId: string,
  ): Promise<StandCallRow> {
    const { rows } = await client.query<StandCallRow>(
      `SELECT ${STAND_CALL_SELECT} ${STAND_CALL_FROM} WHERE ${SCOPE} AND c.id = $4`,
      [actor.operatorId, scope.organizers, scope.events, callId],
    );
    if (!rows[0]) throw new ProblemException('NOT_FOUND');
    return rows[0];
  }

  private async eventClosed(client: TxClient, eventId: string): Promise<boolean> {
    const { rows } = await client.query<{ status: string }>(
      'SELECT status FROM event WHERE id = $1',
      [eventId],
    );
    return rows[0]?.status === 'CLOSED';
  }

  /** « Pris par <nom> à <HH:MM> » (heure de l'événement) : 409 `CONFLICT_STATE`. */
  private takenConflict(row: StandCallRow): ProblemException {
    const who = row.taken_by_name ?? 'une autre personne';
    const at = row.taken_hhmm ?? '';
    return conflict(`Pris par ${who} à ${at}`.trim());
  }

  /** Prendre : `OPEN` → `TAKEN`. Événement `CLOSED` : 403 ; déjà pris : 409 qui nomme qui et quand. */
  async take(client: TxClient, actor: TenantActor, callId: string) {
    const scope = writeScope(actor);
    const before = await this.find(client, actor, scope, callId);
    if (await this.eventClosed(client, before.event_id)) throw new ProblemException('FORBIDDEN');
    if (before.status !== 'OPEN') throw this.currentConflict(before, 'take');
    await this.guarded(client, actor, scope, callId, 'take', () =>
      client.query('SELECT stand_call_take($1, $2)', [callId, actor.principal.userId]),
    );
    const after = await this.find(client, actor, scope, callId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'STAND_CALL_TAKEN',
      objectType: 'stand_call',
      objectId: callId,
      before: { status: before.status },
      after: { status: after.status, taken_by: after.taken_by },
    });
    return standCallDto(after);
  }

  /** Clore : seul celui qui a pris (409 sinon, qui et quand) ; événement `CLOSED` : 403. */
  async close(
    client: TxClient,
    actor: TenantActor,
    callId: string,
    outcome: StandCallCloseOutcome,
  ) {
    const scope = writeScope(actor);
    const before = await this.find(client, actor, scope, callId);
    if (await this.eventClosed(client, before.event_id)) throw new ProblemException('FORBIDDEN');
    if (before.status !== 'TAKEN' || before.taken_by !== actor.principal.userId)
      throw this.currentConflict(before, 'close');
    await this.guarded(client, actor, scope, callId, 'close', () =>
      client.query('SELECT stand_call_close($1, $2, $3)', [
        callId,
        actor.principal.userId,
        outcome,
      ]),
    );
    const after = await this.find(client, actor, scope, callId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'STAND_CALL_CLOSED',
      objectType: 'stand_call',
      objectId: callId,
      before: { status: before.status },
      after: { status: after.status, outcome: after.outcome, closed_by: after.closed_by },
    });
    return standCallDto(after);
  }

  /** Conflit d'état lu sur la ligne : pris (qui, quand), non pris, ou déjà clos. */
  private currentConflict(row: StandCallRow, verb: 'take' | 'close'): ProblemException {
    if (row.status === 'TAKEN') return this.takenConflict(row);
    if (row.status === 'CLOSED') return conflict('Cet appel est déjà clos.');
    return conflict(verb === 'close' ? 'Cet appel n’a pas encore été pris.' : 'Appel déjà pris.');
  }

  /**
   * Appel de la fonction de la base derrière un point de sauvegarde : si un autre superviseur l'a emporté entre la
   * lecture et l'écriture (CL029/CL041), on relit sous le point de sauvegarde et on rend le même conflit nommé.
   */
  private async guarded(
    client: TxClient,
    actor: TenantActor,
    scope: Scope,
    callId: string,
    verb: 'take' | 'close',
    run: () => Promise<unknown>,
  ): Promise<void> {
    await client.query('SAVEPOINT stand_call_write');
    try {
      await run();
      await client.query('RELEASE SAVEPOINT stand_call_write');
    } catch (error) {
      if (pgCode(error) !== 'CL029' && pgCode(error) !== 'CL041') throw error;
      await client.query('ROLLBACK TO SAVEPOINT stand_call_write');
      throw this.currentConflict(await this.find(client, actor, scope, callId), verb);
    }
  }
}
