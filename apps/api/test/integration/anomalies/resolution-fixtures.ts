// Jeu d'essai de la résolution d'une anomalie par les ROUTES (mission AL, lot WP08) : les anomalies
// naissent par la route des lots hors ligne et le vrai processeur ; demande, approbation et lecture
// passent par HTTPS avec les jetons des personnes. Accès direct à la base : montage et lectures.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { ProcessingWorld, type OfflineTerminal } from '../offline/processing-fixtures';
import type { PayMedia } from '../payments/payments-fixtures';

export const REASON = 'Ecart vérifié avec le commerçant';
export type Op = Record<string, unknown> & { type: string; occurred_at: string };

export class ResolutionApiWorld {
  pw!: ProcessingWorld;
  author!: TestPerson;
  approver!: TestPerson;

  static async create(): Promise<ResolutionApiWorld> {
    const r = new ResolutionApiWorld();
    r.pw = await ProcessingWorld.create();
    r.author = r.pw.pw.w.operatorAdminA;
    r.approver = await r.person('OPERATOR_ADMIN');
    return r;
  }

  close(): Promise<void> {
    return this.pw.close();
  }
  get op(): string {
    return this.pw.operatorId;
  }
  get eventId(): string {
    return this.pw.pw.w.ids.eventA;
  }

  /** Personne du prestataire A (ou B) avec ce rôle sur sa portée habituelle. */
  person(
    role: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'SUPERVISOR' | 'CASHIER',
    of: 'a' | 'b' = 'a',
  ): Promise<TestPerson> {
    const { w } = this.pw.pw;
    const operatorId = w.ops[of];
    const scope =
      role === 'OPERATOR_ADMIN'
        ? { scopeType: 'OPERATOR' as const, scopeId: operatorId }
        : role === 'ORGANIZER_ADMIN'
          ? {
              scopeType: 'ORGANIZER' as const,
              scopeId: of === 'a' ? w.ids.organizerA : w.ids.organizerB,
            }
          : { scopeType: 'EVENT' as const, scopeId: w.ids.eventA };
    return withOwner((db) => w.idp.createPerson(db, { operatorId, roles: [{ role, ...scope }] }));
  }

  /** Même personne, connexion trop ancienne. */
  async stale(person: TestPerson): Promise<TestPerson> {
    const token = await this.pw.pw.w.idp.accessToken(person.subject, { auth_time: 1 });
    return { ...person, token };
  }

  call(
    method: 'GET' | 'POST',
    path: string,
    who: TestPerson,
    body?: unknown,
    key: string = randomUUID(),
  ): Promise<TerminalResponse> {
    return send(
      {
        url: new URL(`${this.pw.pw.api.baseUrl}${path}`),
        method,
        headers: {
          authorization: `Bearer ${who.token}`,
          ...(method === 'GET'
            ? {}
            : { 'content-type': 'application/json', 'idempotency-key': key }),
        },
        body: method === 'GET' ? '' : JSON.stringify(body ?? {}),
        cert: null,
        key: null,
      },
      this.pw.pw.api.tls.serverCaPem,
    );
  }

  request(anomalyId: string, who = this.author, body: unknown = { reason: REASON }) {
    return this.call('POST', `/anomalies/${anomalyId}/resolution/approval-requests`, who, body);
  }

  /** Demande créée (202) ; rend son identifiant. */
  async requested(anomalyId: string, body?: unknown): Promise<string> {
    const res = await this.request(anomalyId, this.author, body ?? { reason: REASON });
    if (res.status !== 202) throw new Error(`demande : ${res.status} ${res.text}`);
    return res.body.approval_request_id as string;
  }

  approve(id: string, who = this.approver, key: string = randomUUID()) {
    return this.call('POST', `/approval-requests/${id}/approve`, who, {}, key);
  }

  /** Demande puis approbation par une seconde personne ; rend la demande exécutée. */
  async resolve(anomalyId: string, body?: unknown): Promise<Record<string, unknown>> {
    const done = await this.approve(await this.requested(anomalyId, body));
    if (done.status !== 200 || done.body.status !== 'EXECUTED')
      throw new Error(`résolution : ${done.status} ${done.text}`);
    return done.body;
  }

  /** Anomalie telle que la liste du back-office la montre. */
  async listed(anomalyId: string, who = this.author): Promise<Record<string, unknown>> {
    const res = await this.call('GET', '/anomalies?limit=200', who);
    if (res.status !== 200) throw new Error(`liste : ${res.status} ${res.text}`);
    const found = (res.body.data as Array<Record<string, unknown>>).find(
      (a) => a.anomaly_id === anomalyId,
    );
    if (!found) throw new Error('anomalie absente de la liste');
    return found;
  }

  async force(sql: string, params: unknown[]): Promise<void> {
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(sql, params);
    });
  }

  eventStatus(status: string): Promise<void> {
    return this.force('UPDATE event SET status = $2 WHERE id = $1', [this.eventId, status]);
  }

  async terminalAndMedia(funds: number, policy: Record<string, number> = {}) {
    const t = await this.pw.terminal({ max_snapshot_age_seconds: 7200, ...policy });
    const media = await this.pw.pw.media(1, funds);
    const version = await this.pw.snapshot(t, media, { generatedAgo: 600 });
    return { t, m: media[0]!, version };
  }

  async submit(t: OfflineTerminal, ops: Array<Record<string, unknown>>) {
    return this.pw.results(await this.pw.submit(t, ops as Op[]));
  }

  /** Manque hors ligne : vente de `amount` pour `funds` au portefeuille. */
  async shortfall(funds = 6000, amount = 9000) {
    const ctx = await this.terminalAndMedia(funds);
    const [r] = await this.submit(ctx.t, [this.pw.sale(ctx.t, ctx.m, amount, ctx.version)]);
    return { ...ctx, anomalyId: r!.anomaly_id as string, saleTx: r!.transaction_id as string };
  }

  /** Ventes arrivées après la date limite (événement en `SETTLING` à la réception). */
  async lateSales(funds: number, amounts: number[], keepSettling = false) {
    const ctx = await this.terminalAndMedia(funds);
    const sales = amounts.map((amount) => this.pw.sale(ctx.t, ctx.m, amount, ctx.version));
    await this.eventStatus('SETTLING');
    const results = await this.submit(ctx.t, sales);
    if (!keepSettling) await this.eventStatus('LIVE');
    return { ...ctx, anomalyIds: results.map((r) => r.anomaly_id as string) };
  }

  async lateSale(funds = 5000, amount = 9000, keepSettling = false) {
    const ctx = await this.lateSales(funds, [amount], keepSettling);
    return { ...ctx, anomalyId: ctx.anomalyIds[0]! };
  }

  /** Vente refusée pour non-conformité (plafond par vente du terminal dépassé). */
  async nonCompliant(amount = 2000, providedBy?: 'MERCHANT' | 'ORGANIZER') {
    const ctx = await this.terminalAndMedia(20_000, { max_per_sale: 1000 });
    if (providedBy)
      await this.force('UPDATE device SET provided_by = $2 WHERE id = $1', [
        ctx.t.t.deviceId,
        providedBy,
      ]);
    const [r] = await this.submit(ctx.t, [this.pw.sale(ctx.t, ctx.m, amount, ctx.version)]);
    return { ...ctx, anomalyId: r!.anomaly_id as string };
  }

  spendable(m: PayMedia): Promise<number> {
    return this.pw.spendable(m.walletId);
  }

  async anomaly(id: string) {
    const [row] = await ownerRows<{
      status: string;
      amount: string;
      resolution_tx_id: string | null;
    }>('SELECT status, amount::text, resolution_tx_id FROM anomaly WHERE id = $1', [id]);
    return row!;
  }

  async requestStatus(id: string) {
    const [row] = await ownerRows<{
      status: string;
      failure_code: string | null;
      failure_reason: string | null;
    }>('SELECT status, failure_code, failure_reason FROM approval_request WHERE id = $1', [id]);
    return row!;
  }

  lines(txId: string): Promise<string[]> {
    return ownerRows<{ l: string }>(
      `SELECT a.purpose || ':' || p.amount AS l FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 ORDER BY p.line_no`,
      [txId],
    ).then((rows) => rows.map((r) => r.l));
  }

  /** Écritures manuelles du grand livre. */
  async manualCount(): Promise<number> {
    const [row] = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM journal_transaction
        WHERE ledger_id = $1 AND type IN ('ADJUSTMENT', 'ANOMALY_RESOLUTION')`,
      [this.pw.ledgerId],
    );
    return row!.n;
  }

  async requestCount(anomalyId: string): Promise<number> {
    const [row] = await ownerRows<{ n: number }>(
      'SELECT count(*)::int AS n FROM approval_request WHERE target_id = $1',
      [anomalyId],
    );
    return row!.n;
  }
}
