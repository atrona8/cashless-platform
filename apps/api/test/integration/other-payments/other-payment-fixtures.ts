// Monde de test des écarts et de la perte « Autre » (mission RS, WP10) : achats écrits par la vraie
// route du guichet sur un événement `PLATFORM`, chacun dans sa session de caisse, fermée par les vraies
// routes quand l'essai le demande ; lignes de relevé écrites en base puis rapprochées par la
// vraie route.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TenantTx } from '../../../src/db/tenant-tx';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import type { LedgerCommand, Line } from '../../../src/ledger/types';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import { createTestDevice, FAKE_DEVICE_MARKER, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import { openCashSession, ownerRows as rows } from '../../support/media-fixtures';
import { executeScenarioCommand } from '../../support/manual-entry';

export interface Purchase {
  id: string;
  txId: string;
  amount: number;
  /** Session de caisse de l'achat (une neuve par achat, sur un terminal neuf). */
  sessionId: string;
  device: TestDevice;
}

export interface OtherPaymentWorld {
  c: CashWorld;
  /** Achat « Autre » Wave (preuve par suffixe au-delà de 10 000). */
  buy(amount: number): Promise<Purchase>;
  /** Compte (`declared` en Wave) puis ferme la session de l'achat, par les routes (WP09). */
  closeSession(purchase: Purchase, declared?: number): Promise<void>;
  /** Met `amount` en transit, comme la fermeture de caisse (débit A-TRANSIT). */
  fundTransit(amount: number): Promise<void>;
  /** Vide A-TRANSIT, comme un dépôt déjà fait. */
  drainTransit(): Promise<void>;
  balance(code: string): Promise<number>;
  command<T extends LedgerCommand['type']>(
    type: T,
    extra: Record<string, unknown>,
  ): Promise<string>;
  /** Ligne de relevé neuve sur le compte Wave « Autre » ; rend son identifiant. */
  statementLine(amount: number): Promise<string>;
  match(lineId: string, target: Record<string, string>): Promise<request.Response>;
  get(path: string, who: TestPerson | null): Promise<request.Response>;
  post(
    path: string,
    who: TestPerson | null,
    body: unknown,
    key?: string,
  ): Promise<request.Response>;
  requestLoss(
    purchase: Purchase,
    body?: unknown,
    who?: TestPerson | null,
    key?: string,
  ): Promise<request.Response>;
  approve(requestId: string, who?: TestPerson): Promise<request.Response>;
  gaps(who?: TestPerson | null, query?: string): Promise<request.Response>;
  status(
    requestId: string,
  ): Promise<{ status: string; failure_code: string | null; reason: string | null }>;
  /** Écritures d'ajustement qui nomment l'achat. */
  lossesOf(
    purchase: Purchase,
  ): Promise<Array<{ id: string; source: string; created_by: string; approved_by: string }>>;
  close(): Promise<void>;
}

export async function createOtherPaymentWorld(): Promise<OtherPaymentWorld> {
  const c = await createCashWorld({ eventStaff: true });
  const { w } = c;
  const engine = c.app.get(LedgerEngineService, { strict: false });
  const tx = c.app.get(TenantTx, { strict: false });
  let media: Awaited<ReturnType<CashWorld['fresh']>> | undefined;
  const balance = (code: string) => c.balance(code);

  const command: OtherPaymentWorld['command'] = async (type, extra) => {
    const full = {
      type,
      source: 'BACKOFFICE',
      idempotencyKey: `test-wp10:${randomUUID()}`,
      occurredAt: new Date(),
      ledgerId: w.ids.ledgerA,
      eventId: w.ids.eventA,
      currency: 'XOF',
      createdBy: w.operatorAdminA.userId,
      approvedBy: w.organizerAdminA.userId,
      ...extra,
    } as LedgerCommand;
    const written = await executeScenarioCommand(engine, tx, w.ops.a, full);
    return written.transactionId!;
  };
  const adjust = (lines: Line[]) =>
    command('ADJUSTMENT', { payload: { lines }, metadata: { reason: 'Amorçage de test.' } });
  const transitLines = (amount: bigint): Line[] => [
    { account: { code: 'A-TRANSIT' }, amount },
    { account: { code: 'L-OPE-FRAIS' }, amount: -amount },
  ];

  const bearer = async (who: TestPerson | null) =>
    who ? `Bearer ${await w.idp.accessToken(who.subject)}` : undefined;
  const get: OtherPaymentWorld['get'] = async (path, who) => {
    const req = request(c.app.getHttpServer()).get(`/v1${path}`);
    const auth = await bearer(who);
    return await (auth ? req.set('Authorization', auth) : req);
  };
  const post: OtherPaymentWorld['post'] = async (path, who, body, key = randomUUID()) => {
    const req = request(c.app.getHttpServer()).post(`/v1${path}`).set('Idempotency-Key', key);
    const auth = await bearer(who);
    return await (auth ? req.set('Authorization', auth) : req).send(body as object);
  };

  return {
    c,
    balance,
    command,
    get,
    post,
    buy: async (amount) => {
      // Un bracelet par achat : aucun plafond ni compteur partagé entre les cas.
      media = await c.fresh(c.batches.plain);
      const activated = await c.activate(media);
      if (activated.status !== 201) throw new Error(`activation : ${activated.status}`);
      const proof =
        amount > 10_000 ? { proof: { kind: 'REFERENCE_SUFFIX', reference_suffix: '7K2P' } } : {};
      const { device, sessionId } = await withOwner(async (db) => {
        const device = await createTestDevice(db, {
          operatorId: w.ops.a,
          eventId: w.ids.eventA,
          kind: 'TOPUP',
        });
        const session = await openCashSession(db, {
          operatorId: w.ops.a,
          deviceId: device.deviceId,
          userId: w.cashierA.userId,
        });
        return { device, sessionId: session.sessionId };
      });
      const res = await c.topup(c.otherBody(media, amount, proof), { device });
      if (res.status !== 201) throw new Error(`achat : ${res.status} ${res.body.code}`);
      return {
        id: res.body.other_payment_id,
        txId: res.body.transaction_id,
        amount,
        sessionId,
        device,
      };
    },
    closeSession: async (purchase, declared = purchase.amount) => {
      const counted = await request(c.app.getHttpServer())
        .post(`/v1/cash-sessions/${purchase.sessionId}/counts`)
        .set(purchase.device.headers)
        .set(FAKE_DEVICE_MARKER)
        .set(
          'X-Staff-Authorization',
          `Bearer ${await w.idp.staffToken(w.cashierA, purchase.device.deviceId)}`,
        )
        .set('Idempotency-Key', c.seqKey(purchase.device))
        .send({
          counted_amount: 0,
          counted_at: new Date().toISOString(),
          other_totals: [{ other_method: 'WAVE', amount: declared }],
        });
      if (counted.status >= 300) throw new Error(`comptage : ${counted.status} ${counted.text}`);
      const closedRes = await post(`/cash-sessions/${purchase.sessionId}/close`, w.supervisorA, {});
      if (closedRes.status !== 200)
        throw new Error(`fermeture : ${closedRes.status} ${closedRes.text}`);
    },
    fundTransit: async (amount) => {
      await adjust(transitLines(BigInt(amount)));
    },
    drainTransit: async () => {
      const held = await balance('A-TRANSIT');
      if (held !== 0)
        await adjust([
          { account: { code: 'A-TRANSIT' }, amount: BigInt(-held) },
          { account: { code: 'A-BANQUE' }, amount: BigInt(held) },
        ]);
    },
    statementLine: async (amount) => {
      const [line] = await rows<{ id: string }>(
        `INSERT INTO external_statement_line (operator_id, ledger_id, account_id,
                                              source, external_ref,
                                              value_date, amount, currency)
         SELECT operator_id, ledger_id, id, 'wave', $2, '2026-01-10', $3, 'XOF'
           FROM account WHERE ledger_id = $1 AND code = 'A-AUTRE-WAVE' RETURNING id::text`,
        [w.ids.ledgerA, randomUUID(), amount],
      );
      return line!.id;
    },
    match: (lineId, target) => post(`/statement-lines/${lineId}/match`, w.operatorAdminA, target),
    requestLoss: (purchase, body, who = w.operatorAdminA, key) =>
      post(
        `/ledgers/${w.ids.ledgerA}/other-payments/${purchase.id}/loss/approval-requests`,
        who,
        body ?? { amount: purchase.amount, reason: 'Paiement jamais reçu.' },
        key,
      ),
    approve: (requestId, who = w.organizerAdminA) =>
      post(`/approval-requests/${requestId}/approve`, who, {}),
    gaps: (who = w.operatorAdminA, query = '') =>
      get(`/ledgers/${w.ids.ledgerA}/other-payments/gaps${query}`, who),
    status: async (requestId) =>
      (
        await rows<{ status: string; failure_code: string | null; reason: string | null }>(
          `SELECT status, failure_code, failure_reason AS reason
             FROM approval_request WHERE id = $1`,
          [requestId],
        )
      )[0]!,
    lossesOf: (purchase) =>
      withOwner(
        async (db) =>
          (
            await db.query(
              `SELECT t.id, t.source, t.created_by, t.approved_by FROM journal_transaction t
                WHERE t.type = 'ADJUSTMENT' AND t.idempotency_key LIKE 'other-payment-loss:%'
                  AND EXISTS (SELECT 1 FROM approval_request r
                               WHERE t.idempotency_key = 'other-payment-loss:' || r.id
                                 AND r.payload->>'other_payment_id' = $1)`,
              [purchase.id],
            )
          ).rows,
      ),
    close: () => c.close(),
  };
}
