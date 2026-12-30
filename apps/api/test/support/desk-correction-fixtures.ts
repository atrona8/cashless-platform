// Aide des suites de `correctDeskTopup` (mission RE, lot WP04) : sur le monde des caisses, de quoi recharger,
// dépenser, faire valider par le superviseur et appeler la route de correction.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { actHash } from '../../src/approval/onsite/act-hash';
import { createCashWorld, type CashSession, type CashWorld } from './cash-fixtures';
import { withOwner } from './db';
import type { TestDevice } from './fake-device';
import type { TestPerson } from './fake-idp';
import { ownerRows as rows, tapBody, type SeededMedia } from './media-fixtures';
import { issueApproval } from './terminal-realm-tokens';

export interface Recharge {
  media: SeededMedia;
  walletId: string;
  txId: string;
}

export interface CorrectOptions {
  device?: TestDevice;
  person?: TestPerson;
  key?: string;
  /** Jeton à présenter ; `null` : aucun ; absent : un jeton neuf du superviseur, lié à cette requête. */
  approval?: string | null;
  /** `X-Authority-Epoch` ; `null` : en-tête absent. */
  epoch?: string | null;
  language?: string;
}

export interface CorrectionWorld {
  c: CashWorld;
  path(txId: string): string;
  body(media: SeededMedia, amount: number | null, extra?: Record<string, unknown>): object;
  approve(
    txId: string,
    body: object,
    options?: {
      approver?: TestPerson;
      device?: TestDevice;
      act?: string;
      ttlSeconds?: number;
      jti?: string;
    },
  ): Promise<string>;
  correct(txId: string, body: object, options?: CorrectOptions): Promise<request.Response>;
  /** Recharge en espèces par l'API sur un bracelet (neuf : activé par la première recharge). */
  recharge(
    amount: number,
    on?: SeededMedia,
    options?: { device?: TestDevice; batchId?: string },
  ): Promise<Recharge>;
  /** Achat écrit au grand livre (le portefeuille paie). */
  spend(walletId: string, amount: number): Promise<void>;
  paid(walletId: string): Promise<number>;
  /** Théorique de la caisse (lu en base : aucune réponse ne le donne). */
  cash(session?: CashSession): Promise<number>;
  /** Tout ce qu'un refus ne doit pas changer. */
  footprint(): Promise<Record<string, number>>;
}

export async function createCorrectionWorld(): Promise<CorrectionWorld> {
  const c = await createCashWorld({ eventStaff: true });
  const { w } = c;
  const path = (txId: string) => `/v1/topups/desk/${txId}/correction`;
  const body: CorrectionWorld['body'] = (media, amount, extra = {}) => ({
    mode: amount === null ? 'CANCEL' : 'CORRECT',
    ...(amount === null ? {} : { corrected_amount: amount }),
    currency: 'XOF',
    reason: 'AMOUNT_ERROR',
    tap: tapBody(media, c.next()),
    cash_session_id: c.session.sessionId,
    occurred_at: new Date().toISOString(),
    ...extra,
  });
  const approve: CorrectionWorld['approve'] = (txId, sent, options = {}) =>
    withOwner((db) =>
      issueApproval(w.idp.terminal, db, {
        approver: options.approver ?? w.supervisorA,
        operatorId: w.ops.a,
        deviceId: (options.device ?? c.device).deviceId,
        act: options.act ?? 'correctDeskTopup',
        ttlSeconds: options.ttlSeconds,
        jti: options.jti,
        actHash: actHash('POST', path(txId), sent),
      }),
    );
  const correct: CorrectionWorld['correct'] = async (txId, sent, options = {}) => {
    const device = options.device ?? c.device;
    const person = options.person ?? w.cashierA;
    const approval =
      options.approval === undefined ? await approve(txId, sent, { device }) : options.approval;
    let req = request(c.app.getHttpServer())
      .post(path(txId))
      .set(device.headers)
      .set('Idempotency-Key', options.key ?? c.seqKey(device))
      .set('X-Staff-Authorization', `Bearer ${await w.idp.staffToken(person, device.deviceId)}`);
    if (options.epoch !== null) req = req.set('X-Authority-Epoch', options.epoch ?? '0');
    if (approval) req = req.set('X-Approval-Token', approval);
    if (options.language) req = req.set('Accept-Language', options.language);
    return await req.send(sent);
  };
  const walletOf = async (txId: string) =>
    (
      await rows<{ wallet_id: string }>(
        `SELECT a.wallet_id FROM posting p JOIN account a ON a.id = p.account_id
          WHERE p.transaction_id = $1 AND a.purpose = 'WALLET_PAID' LIMIT 1`,
        [txId],
      )
    )[0]!.wallet_id;
  return {
    c,
    path,
    body,
    approve,
    correct,
    recharge: async (amount, on, options = {}) => {
      const media = on ?? (await c.fresh(options.batchId ?? c.batches.plain));
      const device = options.device ?? c.device;
      if (!on) await c.activate(media, device);
      const res = await c.topup(c.topupBody(media, amount), { device });
      if (res.status !== 201) throw new Error(`recharge : ${res.status} ${res.body.code}`);
      const txId = String(res.body.transaction_id);
      return { media, walletId: await walletOf(txId), txId };
    },
    spend: async (walletId, amount) => {
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
        await db.query(
          `SELECT post_transaction($1, 'PURCHASE', $2, clock_timestamp(), 'ONLINE',
             jsonb_build_array(
               jsonb_build_object('account_id', (SELECT id FROM account
                  WHERE wallet_id = $3 AND purpose = 'WALLET_PAID'), 'amount', $4::bigint),
               jsonb_build_object('account_id', (SELECT id FROM account
                  WHERE ledger_id = $1 AND family = 'CLAIM' AND wallet_id IS NULL
                    AND purpose LIKE 'ORG%' ORDER BY code LIMIT 1), 'amount', -$4::bigint)),
             $5)`,
          [w.ids.ledgerA, `spend:${randomUUID()}`, walletId, amount, w.ids.eventA],
        );
      });
    },
    paid: (walletId) =>
      rows<{ b: string }>(
        `SELECT coalesce(-sum(p.amount), 0)::text AS b FROM posting p JOIN account a ON a.id = p.account_id
          WHERE a.wallet_id = $1 AND a.purpose = 'WALLET_PAID'`,
        [walletId],
      ).then((r) => Number(r[0]!.b)),
    cash: (session = c.session) =>
      rows<{ b: string }>(
        'SELECT coalesce(sum(amount), 0)::text AS b FROM posting WHERE account_id = $1',
        [session.accountId],
      ).then((r) => Number(r[0]!.b)),
    footprint: async () => {
      const [r] = await rows<{ corrections: number; uses: number }>(
        `SELECT (SELECT count(*)::int FROM cash_topup_correction WHERE operator_id = $1) AS corrections,
                (SELECT count(*)::int FROM approval_token_use WHERE operator_id = $1) AS uses`,
        [w.ops.a],
      );
      return { ...(await c.counts()), ...r! };
    },
  };
}
