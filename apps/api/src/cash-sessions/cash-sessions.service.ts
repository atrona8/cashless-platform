// Sessions de caisse : ouverture, comptage à l'aveugle, fermeture (mission 6, lot WP08, T037 à T039 ;
// FR-001, FR-002, FR-003, FR-029, FR-031 ; contracts/cash.md règles 1 à 6). La base fait foi (migration 0036 :
// garde de caisse sur `posting`, `begin_cash_close` sous verrou, `finish_cash_close`) ; l'API refuse AVANT
// d'écrire pour donner le bon code, et la base reste le filet.
//
// Valeurs lues sous verrou, jamais du client : le théorique est celui que `begin_cash_close` rend, le compté
// est le dernier comptage, le compte de caisse vient de la session, `occurredAt` de `clock_timestamp()`.
// Aucun montant de caisse dans un message d'erreur : les problèmes viennent du catalogue.
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../audit/audit-context';
import { AuditService, type AuditContext } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { assertDeviceMode } from '../device-identity/device-identity.port';
import { ProblemException } from '../errors/problem';
import { isSqlError } from '../errors/sqlstate-map';
import { requestPrincipal, type Principal } from '../identity/principal';
import type { RolesRequest } from '../identity/roles.guard';
import { exercisedRole } from '../identity/scope-resolver';
import type { OtherMethod } from '../ledger/builders/festival/topup';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { CounterAccess, type CounterActor } from '../media/lifecycle/counter-access';
import { conflict, notFound, unprocessable } from '../organization/platform/platform.dto';
import { eventChain, loadSession, viewOf } from './cash-session-read.service';
import {
  toDto,
  type CashSessionDto,
  type CashSessionRow,
  type CountInput,
  type OtherTotal,
} from './cash-sessions.dto';

const CASH_DESK_PREFIX = 'A-CAISSE-';
// ADR-421 : sans montant, il ne dit rien du théorique.
const STALE_COUNT =
  'Des opérations ont eu lieu depuis le dernier comptage : recomptez la caisse avant de fermer.';
// ADR-422 : un terminal suspendu se réactive, il n'ouvre pas le comptage au back-office.
const COUNT_AT_TERMINAL =
  'Comptez cette caisse depuis son terminal : le comptage au back-office est réservé à un terminal révoqué.';

interface BeginRow {
  cash_account_id: string;
  account_code: string;
  ledger_id: string;
  event_id: string;
  counted_amount: string;
  expected_amount: string;
}

interface OtherRow {
  method: OtherMethod;
  expected: string;
  declared: string;
}

@Injectable()
export class CashSessionsService {
  constructor(
    private readonly counter: CounterAccess,
    private readonly audit: AuditService,
    private readonly engine: LedgerEngineService,
  ) {}

  /** Chemin terminal + personne commun à l'ouverture et au comptage : mode `TOPUP_DESK`, puis droits. */
  private async terminalActor(client: TxClient, req: Request): Promise<CounterActor> {
    const actor = await this.counter.authorize(client, req);
    assertDeviceMode(actor.device, ['TOPUP_DESK']);
    return actor;
  }

  // ------------------------------------------------------------------ ouverture (T037)

  async open(
    client: TxClient,
    req: Request,
    input: { cashAccountId: string | null },
  ): Promise<CashSessionDto> {
    const actor = await this.terminalActor(client, req);
    if (input.cashAccountId !== null) {
      // Le terminal décide de la caisse : l'identifiant fourni doit être celle de CE terminal. Première
      // ouverture : le compte n'existe pas encore, aucun identifiant ne peut donc le désigner.
      const { rows } = await client.query<{ id: string }>(
        `SELECT a.id FROM account a
          WHERE a.ledger_id = $1 AND a.purpose = 'CASH_DESK' AND a.code = $2`,
        [actor.ledgerId, `${CASH_DESK_PREFIX}${actor.device.serial ?? ''}`],
      );
      if (rows[0]?.id !== input.cashAccountId)
        throw unprocessable('cash_account_id : ce n’est pas la caisse de ce terminal.');
    }
    const { rows } = await client.query<{ cash_session_id: string }>(
      'SELECT cash_session_id FROM open_cash_session($1, $2)',
      [actor.device.deviceId, actor.userId],
    );
    const sessionId = rows[0]!.cash_session_id;
    const row = await this.reload(client, sessionId);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'CASH_SESSION_OPENED',
      objectType: 'cash_session',
      objectId: sessionId,
      after: {
        device_id: actor.device.deviceId,
        cash_account_id: row.cash_account_id,
        opened_by: actor.userId,
      },
    });
    return toDto(row, 'AGENT');
  }

  // ------------------------------------------------------------------ comptage (T038)

  async count(
    client: TxClient,
    req: Request,
    sessionId: string,
    input: CountInput,
  ): Promise<CashSessionDto> {
    const actor = await this.terminalActor(client, req);
    const row = await loadSession(client, sessionId);
    // Absente, d'un autre événement ou d'un autre terminal que celui de l'acteur : neutre.
    if (!row || row.event_id !== actor.eventId || row.device_id !== actor.device.deviceId)
      throw notFound();
    // Une session appartient à qui l'a ouverte (SPEC §3.3, §5.3) ; un SUPERVISOR de l'événement
    // compte celle d'un caissier absent (contrat). La base admet tout CASHIER de l'événement : ce
    // contrôle est ici. `opened_by` ne change jamais : lu sans verrou.
    let role = actor.audit.actorRole;
    if (row.opened_by !== actor.userId) {
      const chain = await eventChain(client, row.event_id);
      if (!exercisedRole(requestPrincipal(req), ['SUPERVISOR'], chain))
        throw new ProblemException('FORBIDDEN');
      (req as RolesRequest).exercisedRole = role = 'SUPERVISOR';
    }
    if (row.status !== 'OPEN') throw conflict('Cette session de caisse n’est pas ouverte.');
    return this.writeCount(client, sessionId, input, {
      userId: actor.userId,
      deviceId: actor.device.deviceId,
      operatorId: actor.operatorId,
      audit: { ...actor.audit, actorRole: role },
    });
  }

  /**
   * Comptage au back-office (ADR-422) : seulement si le terminal de la session est RÉVOQUÉ (il ne
   * comptera plus jamais), par un `SUPERVISOR` de l'événement. Toujours à l'aveugle ; la personne qui a
   * compté ne ferme pas (`close`). La base refait les deux contrôles (0144).
   */
  async countWithoutTerminal(
    client: TxClient,
    req: Request,
    sessionId: string,
    input: CountInput,
  ): Promise<CashSessionDto> {
    const principal = requestPrincipal(req);
    const row = await loadSession(client, sessionId);
    if (!row) throw notFound();
    await this.assertSupervisor(client, req, principal, row.event_id);
    if (row.status !== 'OPEN') throw conflict('Cette session de caisse n’est pas ouverte.');
    const { rows } = await client.query<{ status: string }>(
      'SELECT status FROM device WHERE id = $1',
      [row.device_id],
    );
    if (rows[0]?.status !== 'REVOKED') throw conflict(COUNT_AT_TERMINAL);
    return this.writeCount(client, sessionId, input, {
      userId: principal.userId,
      deviceId: null,
      operatorId: principal.operatorId,
      audit: auditContext(req),
    });
  }

  private async writeCount(
    client: TxClient,
    sessionId: string,
    input: CountInput,
    by: { userId: string; deviceId: string | null; operatorId: string | null; audit: AuditContext },
  ): Promise<CashSessionDto> {
    // L'heure du comptage est celle de la base (`count_cash_session` n'a pas de paramètre d'heure déclarée) :
    // `counted_at` du corps est validé mais non retenu.
    const { rows } = await client.query<{ n: number }>(
      'SELECT count_cash_session($1, $2, $3, $4, $5) AS n',
      [sessionId, input.amount.toString(), by.userId, by.deviceId, input.note],
    );
    // Sous le verrou de session pris par `count_cash_session` : aucun achat ne s'y ajoute en cours
    // de route.
    const declared = await this.declare(client, sessionId, rows[0]!.n, by.userId, input.others);
    await this.audit.record(client, {
      ...by.audit,
      operatorId: by.operatorId,
      action: 'CASH_SESSION_COUNTED',
      objectType: 'cash_session',
      objectId: sessionId,
      // Le montant compté n'est pas le théorique.
      after: {
        count_no: rows[0]!.n,
        counted_amount: input.amount,
        counted_by: by.userId,
        ...(by.deviceId === null ? { terminal_revoked: true } : {}),
        ...(declared.length > 0
          ? {
              other_totals: declared.map((t) => ({ other_method: t.method, amount: t.amount })),
            }
          : {}),
      },
    });
    return toDto(await this.reload(client, sessionId), 'AGENT');
  }

  /**
   * Écrit les déclarations « Autre » du comptage (`record_other_counts`, seul chemin d'écriture).
   * La liste des moyens utilisés est lue SANS montant : aucun théorique sur ce chemin. Un zéro pour
   * un moyen sans achat ne déclare rien ; un total positif est refusé (la base ne l'admet pas).
   * Rend ce qui a été écrit.
   */
  private async declare(
    client: TxClient,
    sessionId: string,
    countNo: number,
    userId: string,
    totals: OtherTotal[],
  ): Promise<OtherTotal[]> {
    if (totals.length === 0) return [];
    const { rows } = await client.query<{ other_method: string }>(
      'SELECT DISTINCT other_method FROM other_payment WHERE cash_session_id = $1',
      [sessionId],
    );
    const used = new Set(rows.map((r) => r.other_method));
    if (totals.some((t) => t.amount > 0n && !used.has(t.method)))
      throw unprocessable('other_totals : aucun achat de ce moyen dans la session.');
    const declared = totals.filter((t) => used.has(t.method));
    if (declared.length > 0)
      await client.query('SELECT record_other_counts($1, $2, $3, $4::jsonb)', [
        sessionId,
        countNo,
        userId,
        JSON.stringify(declared.map((t) => ({ other_method: t.method, amount: Number(t.amount) }))),
      ]);
    return declared;
  }

  // ------------------------------------------------------------------ fermeture (T039)

  /**
   * Fermeture par un `SUPERVISOR` de l'événement n'ayant fait aucun comptage. Chemin terminal
   * (`terminal` vrai : trois preuves + personne, terminal actif relu en base, session de CE terminal) ou
   * chemin back-office (personne seule ; le terminal peut être suspendu ou révoqué).
   */
  async close(
    client: TxClient,
    req: Request,
    sessionId: string,
    terminal: boolean,
  ): Promise<CashSessionDto> {
    const principal = requestPrincipal(req);
    let actor: CounterActor | null = null;
    if (terminal) {
      actor = await this.counter.authorize(client, req);
      assertDeviceMode(actor.device, ['TOPUP_DESK']);
    }
    const found = await loadSession(client, sessionId);
    if (!found || (actor && found.device_id !== actor.device.deviceId)) throw notFound();
    await this.assertSupervisor(client, req, principal, found.event_id);
    // Contrôles d'API, avant tout appel d'écriture (la base les refait sous verrou).
    if (found.status !== 'OPEN') throw conflict('Cette session de caisse n’est pas ouverte.');
    const counts = await client.query<{ counted_by: string }>(
      'SELECT counted_by FROM cash_session_count WHERE cash_session_id = $1',
      [sessionId],
    );
    if (counts.rows.length === 0)
      throw conflict('Aucun comptage n’a été saisi pour cette session.');
    if (counts.rows.some((count) => count.counted_by === principal.userId))
      throw new ProblemException('FORBIDDEN');

    const { rows } = await client
      .query<BeginRow>(
        `SELECT cash_account_id, account_code, ledger_id, event_id, counted_amount::text AS counted_amount,
              expected_amount::text AS expected_amount
         FROM begin_cash_close($1, $2)`,
        [sessionId, principal.userId],
      )
      .catch((error: unknown) => {
        if (isSqlError(error) && error.code === 'CL102') throw conflict(STALE_COUNT);
        throw error;
      });
    const begin = rows[0]!;
    const counted = BigInt(begin.counted_amount);
    const expected = BigInt(begin.expected_amount);
    // Sous le verrou de la session (`begin_cash_close`, qui a déjà refusé par CL096, soit
    // `OTHER_COUNT_MISSING`, un moyen utilisé sans déclaration au dernier comptage).
    const others = (
      await client.query<OtherRow>(
        `SELECT t.other_method AS method, t.expected::text AS expected,
                o.declared_amount::text AS declared
           FROM cash_session_other_totals($1) t
           JOIN cash_session_other_count o
             ON o.cash_session_id = $1 AND o.other_method = t.other_method
            AND o.count_no = (SELECT max(c.count_no) FROM cash_session_count c
                               WHERE c.cash_session_id = $1)
          ORDER BY t.other_method`,
        [sessionId],
      )
    ).rows.map((r) => ({
      method: r.method,
      expected: BigInt(r.expected),
      declared: BigInt(r.declared),
    }));
    let closeTx: string | null = null;
    if (
      counted !== 0n ||
      expected !== 0n ||
      others.some((o) => o.expected !== 0n || o.declared !== 0n)
    ) {
      const { rows: ctx } = await client.query<{ currency: string; now: Date }>(
        `SELECT trim(l.currency) AS currency, clock_timestamp() AS now FROM ledger l WHERE l.id = $1`,
        [begin.ledger_id],
      );
      const written = await this.engine.execute(client, {
        type: 'CASH_CLOSE',
        source: 'ONLINE',
        idempotencyKey: `cash-close:${sessionId}`,
        occurredAt: ctx[0]!.now,
        ledgerId: begin.ledger_id,
        eventId: begin.event_id,
        currency: ctx[0]!.currency,
        createdBy: principal.userId,
        ...(actor ? { deviceId: actor.device.deviceId } : {}),
        payload: {
          cashDesk: begin.account_code.slice(CASH_DESK_PREFIX.length),
          counted,
          expected,
          others,
        },
      });
      if (!written.transactionId || written.replayed)
        throw new ProblemException('IDEMPOTENCY_KEY_REUSED');
      closeTx = written.transactionId;
    }
    // `finish_cash_close` ouvre l'anomalie `CASH_DIFF` (compté ≠ théorique) et rattache la transaction.
    await client.query('SELECT finish_cash_close($1, $2, $3)', [
      sessionId,
      principal.userId,
      closeTx,
    ]);
    const row = await this.reload(client, sessionId);
    await this.audit.record(client, {
      ...this.auditOf(req, actor),
      operatorId: actor?.operatorId ?? principal.operatorId,
      action: 'CASH_SESSION_CLOSED',
      objectType: 'cash_session',
      objectId: sessionId,
      after: {
        closed_by: principal.userId,
        device_id: row.device_id,
        expected_amount: expected,
        counted_amount: counted,
        difference: counted - expected,
        ...(others.length > 0
          ? {
              other_totals: others.map((o) => ({
                other_method: o.method,
                expected_amount: o.expected,
                declared_amount: o.declared,
              })),
            }
          : {}),
        cash_close_transaction_id: closeTx,
        cash_diff_anomaly_id: row.cash_diff_anomaly_id,
      },
    });
    return toDto(row, 'MANAGER');
  }

  /** Contexte d'audit : le terminal pour le chemin terminal, sinon la requête de la personne. */
  private auditOf(req: Request, actor: CounterActor | null) {
    return actor ? { ...actor.audit, actorRole: 'SUPERVISOR' } : auditContext(req);
  }

  /**
   * `SUPERVISOR` de l'événement de la session, contrôlé ici (`CounterAccess` retient `CASHIER` avant
   * `SUPERVISOR` : on ne s'y fie pas). Aucun rôle de caisse sur cet événement : 404 ; un autre rôle : 403.
   */
  private async assertSupervisor(
    client: TxClient,
    req: Request,
    principal: Principal,
    eventId: string,
  ): Promise<void> {
    const chain = await eventChain(client, eventId);
    if (exercisedRole(principal, ['SUPERVISOR'], chain)) {
      (req as RolesRequest).exercisedRole = 'SUPERVISOR';
      return;
    }
    throw viewOf(principal, chain) === null ? notFound() : new ProblemException('FORBIDDEN');
  }

  private async reload(client: TxClient, sessionId: string): Promise<CashSessionRow> {
    const row = await loadSession(client, sessionId);
    if (!row) throw notFound();
    return row;
  }
}
