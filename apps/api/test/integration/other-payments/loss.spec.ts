// Intégration : perte confirmée d'un achat « Autre » (`requestOtherPaymentLoss`, action à deux
// `OTHER_PAYMENT_LOSS` ; mission RS, WP10 ; FR-113 à FR-115, NFR-001, C-001 ; ADR-351).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { TenantTx } from '../../../src/db/tenant-tx';
import { resolveProblem } from '../../../src/errors/problem.filter';
import { OTHER_PAYMENT_LOSS_ROLES } from '../../../src/other-payments/other-payment-loss-action';
import { REVERSAL_REASONS } from '../../../src/reversals/reversal.dto';
import { SaleReversalActions } from '../../../src/reversals/sale-reversal-action';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows } from '../../support/media-fixtures';
import {
  createOtherPaymentWorld,
  type OtherPaymentWorld,
  type Purchase,
} from './other-payment-fixtures';

jest.setTimeout(300_000);

let x: OtherPaymentWorld;
let strangerOrganizer: TestPerson;
let otherOperatorAdmin: TestPerson;

const ALREADY = 'Achat déjà rapproché, contre-passé ou passé en perte.';
const OVER = 'Perte supérieure à l’argent en transit de l’événement.';

beforeAll(async () => {
  x = await createOtherPaymentWorld();
  const { w } = x.c;
  await withOwner(async (db) => {
    const organizer = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur voisin', 'SN')`,
      [organizer, w.ops.a],
    );
    strangerOrganizer = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
    });
    otherOperatorAdmin = await w.idp.createPerson(db, {
      operatorId: w.ops.b,
      roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
    });
  });
});

/** NFR-001, après chaque parcours : grand livre équilibré, caches justes, couverture sans écart. */
afterEach(async () => {
  const [sum] = await rows<{ s: string }>(
    `SELECT coalesce(sum(p.amount), 0)::text AS s FROM posting p
       JOIN account a ON a.id = p.account_id WHERE a.ledger_id = $1`,
    [x.c.w.ids.ledgerA],
  );
  expect(sum!.s).toBe('0');
  const drift = await rows(
    `SELECT a.code FROM account a LEFT JOIN account_balance b ON b.account_id = a.id
      WHERE a.ledger_id = $1 AND NOT a.hot
        AND coalesce(b.balance, 0) <> (SELECT coalesce(sum(p.amount), 0) FROM posting p
                                        WHERE p.account_id = a.id)`,
    [x.c.w.ids.ledgerA],
  );
  expect(drift).toEqual([]);
  const [coverage] = await rows<{ gap: string; credited_other: string }>(
    'SELECT gap::text, credited_other::text FROM issuance_coverage WHERE ledger_id = $1',
    [x.c.w.ids.ledgerA],
  );
  expect(coverage).toEqual({ gap: '0', credited_other: '0' });
});
afterAll(async () => {
  await x?.close();
});

const author = () => x.c.w.operatorAdminA;
const validator = () => x.c.w.organizerAdminA;
/** Achat dont la session est fermée : son montant est en transit. */
const closed = async (amount: number): Promise<Purchase> => {
  const purchase = await x.buy(amount);
  await x.closeSession(purchase);
  return purchase;
};
const asked = async (purchase: Purchase, amount = purchase.amount): Promise<string> => {
  const res = await x.requestLoss(purchase, { amount, reason: 'Paiement jamais reçu.' });
  expect(res.status).toBe(202);
  return res.body.approval_request_id;
};
const refusedRequest = async (
  send: () => Promise<{ status: number; body: { code?: string } }>,
  status: number,
  code: string,
) => {
  const count = async () =>
    (
      await rows<{ n: number }>(
        'SELECT count(*)::int AS n FROM approval_request WHERE operator_id = $1',
        [x.c.w.ops.a],
      )
    )[0]!.n;
  const before = await count();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([status, code]);
  expect(await count()).toBe(before);
};
const lossTx = async (p: Purchase) =>
  (
    await rows<{ t: string | null }>('SELECT loss_tx_id AS t FROM other_payment WHERE id = $1', [
      p.id,
    ])
  )[0]!.t;
const lines = (txId: string) =>
  rows<{ code: string; amount: string }>(
    `SELECT a.code, p.amount::text FROM posting p JOIN account a ON a.id = p.account_id
      WHERE p.transaction_id = $1 ORDER BY p.amount DESC`,
    [txId],
  );
/** Refus de l'exécution : FAILED, motif lisible, rien d'écrit. */
const failed = async (requestId: string, purchase: Purchase, code: string, reason: string) => {
  const transit = await x.balance('A-TRANSIT');
  const res = await x.approve(requestId);
  expect([res.status, res.body.status]).toEqual([200, 'FAILED']);
  expect(await x.status(requestId)).toEqual({ status: 'FAILED', failure_code: code, reason });
  expect(await x.lossesOf(purchase)).toEqual([]);
  expect(await x.balance('A-TRANSIT')).toBe(transit);
};

it('rôles de la demande et de l’approbation : bornés', () => {
  expect([...OTHER_PAYMENT_LOSS_ROLES].sort()).toEqual(['OPERATOR_ADMIN', 'ORGANIZER_ADMIN']);
});

describe('demande puis approbation', () => {
  it('202 sans écriture ; une autre approuve : ADJUSTMENT à deux, loss_tx_id posé', async () => {
    const purchase = await closed(5000);
    const transit = await x.balance('A-TRANSIT');
    const payer = await x.balance('L-ORG-PERTES');
    const key = randomUUID();
    const res = await x.requestLoss(purchase, undefined, author(), key);
    expect(res.status).toBe(202);
    expect(contractViolations('ApprovalRequest', res.body)).toEqual([]);
    expect(res.body).toMatchObject({
      action: 'OTHER_PAYMENT_LOSS',
      status: 'PENDING',
      target_id: purchase.id,
      requested_by: author().userId,
      payload: {
        other_payment_id: purchase.id,
        amount: 5000,
        reason: 'Paiement jamais reçu.',
        scope_type: 'EVENT',
        scope_id: x.c.w.ids.eventA,
      },
    });
    expect(await x.lossesOf(purchase)).toEqual([]);
    expect(await x.balance('A-TRANSIT')).toBe(transit);
    // Rejeu de la clé : même demande, aucune seconde.
    const again = await x.requestLoss(purchase, undefined, author(), key);
    expect([again.status, again.body]).toEqual([202, res.body]);

    const approved = await x.approve(res.body.approval_request_id);
    expect([approved.status, approved.body.status]).toEqual([200, 'EXECUTED']);
    const [loss] = await x.lossesOf(purchase);
    expect(loss).toMatchObject({
      source: 'BACKOFFICE',
      created_by: author().userId,
      approved_by: validator().userId,
    });
    expect(await lossTx(purchase)).toBe(loss!.id);
    expect(await lines(loss!.id)).toEqual([
      { code: 'L-ORG-PERTES', amount: '5000' },
      { code: 'A-TRANSIT', amount: '-5000' },
    ]);
    expect(await x.balance('A-TRANSIT')).toBe(transit - 5000);
    expect(await x.balance('L-ORG-PERTES')).toBe(payer + 5000);
    expect(
      (await x.gaps()).body.data.map((g: { other_payment_id: string }) => g.other_payment_id),
    ).not.toContain(purchase.id);
    await refusedRequest(() => x.requestLoss(purchase), 409, 'CONFLICT_STATE');
  });

  it('auto-approbation : 403, demande en attente, rien d’écrit', async () => {
    const purchase = await closed(5100);
    const id = await asked(purchase);
    const res = await x.approve(id, author());
    expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    expect((await x.status(id)).status).toBe('PENDING');
    expect(await x.lossesOf(purchase)).toEqual([]);
    await refusedRequest(() => x.requestLoss(purchase), 409, 'CONFLICT_STATE');
  });

  it('une caissière ou un superviseur n’approuve pas', async () => {
    const purchase = await closed(5200);
    const id = await asked(purchase);
    for (const who of [x.c.w.cashierA, x.c.w.supervisorA, strangerOrganizer])
      expect((await x.approve(id, who)).status).toBeGreaterThanOrEqual(403);
    expect((await x.status(id)).status).toBe('PENDING');
  });

  it('montant partiel accepté une fois, puis refusé : une perte par achat', async () => {
    const purchase = await closed(5300);
    const id = await asked(purchase, 1000);
    expect((await x.approve(id)).body.status).toBe('EXECUTED');
    const [loss] = await x.lossesOf(purchase);
    expect(await lines(loss!.id)).toEqual([
      { code: 'L-ORG-PERTES', amount: '1000' },
      { code: 'A-TRANSIT', amount: '-1000' },
    ]);
    await refusedRequest(
      () => x.requestLoss(purchase, { amount: 100, reason: 'Encore.' }),
      409,
      'CONFLICT_STATE',
    );
  });
});

describe('session de l’achat non fermée (la dette n’est pas encore née, SPEC §11.3)', () => {
  const NOT_CLOSED = 'La session de caisse de l’achat n’est pas fermée.';

  it('de bout en bout : la perte puis la fermeture ne chargent pas deux fois le payeur', async () => {
    const purchase = await x.buy(5050);
    // D'autres fonds en transit couvriraient la perte.
    await x.fundTransit(5050);
    const payer = await x.balance('L-ORG-PERTES');
    const res = await x.requestLoss(purchase);
    if (res.status === 202) await x.approve(res.body.approval_request_id);
    // Montant non déclaré à la fermeture : le manque va au payeur (WP09).
    await x.closeSession(purchase, 0);
    expect(await x.balance('L-ORG-PERTES')).toBe(payer + 5050);
    expect([res.status, res.body.code, res.body.detail]).toEqual([
      409,
      'CONFLICT_STATE',
      NOT_CLOSED,
    ]);
  });

  it('exécution : la session est relue, demande FAILED, rien d’écrit', async () => {
    const purchase = await x.buy(5060);
    await x.fundTransit(5060);
    // L'API refuse la demande : elle est posée en base.
    const id = randomUUID();
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       VALUES ($1, $2, 'OTHER_PAYMENT_LOSS', $3, $4, $5)`,
      [
        id,
        x.c.w.ops.a,
        purchase.id,
        {
          other_payment_id: purchase.id,
          amount: 5060,
          reason: 'Jamais reçu.',
          scope_type: 'EVENT',
          scope_id: x.c.w.ids.eventA,
        },
        author().userId,
      ],
    );
    await failed(id, purchase, 'CONFLICT_STATE', NOT_CLOSED);
  });
});

describe('manque déjà imputé à la fermeture (ADR-426)', () => {
  const CHARGED = /déjà imputé au payeur à la fermeture/;
  const forced = async (purchase: Purchase, amount: number) => {
    // L'API refuse la demande : elle est posée en base.
    const id = randomUUID();
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       VALUES ($1, $2, 'OTHER_PAYMENT_LOSS', $3, $4, $5)`,
      [
        id,
        x.c.w.ops.a,
        purchase.id,
        {
          other_payment_id: purchase.id,
          amount,
          reason: 'Jamais reçu.',
          scope_type: 'EVENT',
          scope_id: x.c.w.ids.eventA,
        },
        author().userId,
      ],
    );
    return id;
  };

  it('déclaré 0 : la fermeture charge le payeur, la perte est refusée, demande et exécution', async () => {
    const purchase = await x.buy(5070);
    // D'autres sessions laissent assez d'argent en transit pour couvrir la perte.
    await x.fundTransit(5070);
    const payer = await x.balance('L-ORG-PERTES');
    await x.closeSession(purchase, 0);
    expect(await x.balance('L-ORG-PERTES')).toBe(payer + 5070);
    const res = await x.requestLoss(purchase);
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(res.body.detail).toMatch(CHARGED);
    const id = await forced(purchase, 5070);
    await x.approve(id);
    expect(await x.status(id)).toMatchObject({
      status: 'FAILED',
      reason: expect.stringMatching(CHARGED),
    });
    expect(await x.lossesOf(purchase)).toEqual([]);
    expect(await x.balance('L-ORG-PERTES')).toBe(payer + 5070);
  });

  it('déclaré en partie : la perte ne porte que sur ce qui a été déclaré', async () => {
    const purchase = await x.buy(5080);
    await x.fundTransit(5080);
    const payer = await x.balance('L-ORG-PERTES');
    await x.closeSession(purchase, 2000);
    const over = await x.requestLoss(purchase, { amount: 2001, reason: 'Jamais reçu.' });
    expect(over.status).toBe(409);
    expect((await x.approve(await asked(purchase, 2000))).body.status).toBe('EXECUTED');
    // Au total, une seule fois le montant de l'achat.
    expect(await x.balance('L-ORG-PERTES')).toBe(payer + 5080);
  });

  it('deux achats, un seul déclaré : rapproché, l’autre ne se perd pas une seconde fois', async () => {
    const missing = await x.buy(5090);
    const media = await x.c.fresh(x.c.batches.plain);
    expect((await x.c.activate(media)).status).toBe(201);
    const res = await x.c.topup(x.c.otherBody(media, 5091), { device: missing.device });
    expect(res.status).toBe(201);
    await x.fundTransit(10_181);
    await x.closeSession(missing, 5091);
    const line = await x.statementLine(5091);
    const matched = await x.match(line, { transaction_id: res.body.transaction_id });
    expect(matched.status).toBe(200);
    const refusal = await x.requestLoss(missing);
    expect([refusal.status, refusal.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(refusal.body.detail).toMatch(CHARGED);
  });

  it('la base seule refuse aussi (CL082), même si l’API laissait passer', async () => {
    const purchase = await x.buy(5095);
    await x.fundTransit(5095);
    await x.closeSession(purchase, 0);
    const txId = await x.command('ADJUSTMENT', {
      payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 5095n },
      metadata: { reason: 'Écriture directe de test.' },
    });
    await expect(
      x.c.app
        .get(TenantTx, { strict: false })
        .run(x.c.w.ops.a, (client) =>
          client.query('SELECT record_other_payment_loss($1, $2)', [purchase.id, txId]),
        ),
    ).rejects.toMatchObject({ code: 'CL082' });
    expect(await lossTx(purchase)).toBeNull();
  });
});

describe('refus à la demande', () => {
  it('corps : champ inconnu, compte choisi par l’appelant, montant, motif', async () => {
    const purchase = await closed(5400);
    const ok = { amount: 5400, reason: 'Jamais reçu.' };
    for (const body of [
      { ...ok, account: 'L-OPE-PERTES' },
      { ...ok, payer: 'OPERATOR' },
      { ...ok, scope_id: randomUUID() },
      { ...ok, amount: 0 },
      { ...ok, amount: -1 },
      { ...ok, amount: 1.5 },
      { ...ok, amount: 5401 },
      { reason: ok.reason },
      { amount: 5400 },
      { ...ok, reason: '  ab  ' },
      { ...ok, reason: 'x'.repeat(501) },
      { ...ok, reason: 'deux\nlignes' },
      // Ni caractère NUL ni moitié de paire : la base les refuserait par un 500.
      { ...ok, reason: 'nul\u0000ici' },
      { ...ok, reason: 'moitié\ud800ici' },
    ])
      await refusedRequest(() => x.requestLoss(purchase, body), 422, 'VALIDATION_FAILED');
    for (const reason of ['abc', 'x'.repeat(500)]) {
      const res = await x.requestLoss(purchase, { amount: 5400, reason });
      expect(res.status).toBe(202);
      // Refusée : elle ne barre plus la demande suivante.
      const rejected = await x.post(
        `/approval-requests/${res.body.approval_request_id}/reject`,
        validator(),
        { note: 'Essai de borne.' },
      );
      expect(rejected.status).toBe(200);
    }
  });

  it('achat rapproché ou contre-passé : 409', async () => {
    const matched = await closed(5500);
    const line = await x.statementLine(5500);
    expect((await x.match(line, { transaction_id: matched.txId })).status).toBe(200);
    await refusedRequest(() => x.requestLoss(matched), 409, 'CONFLICT_STATE');

    // Session ouverte : après la fermeture, `A-AUTRE-*` est soldé et ne se contre-passe plus.
    const reversed = await x.buy(5600);
    await x.command('REVERSAL', {
      source: 'ONLINE',
      reversesId: reversed.txId,
      approvedBy: undefined,
      payload: {},
    });
    const res = await x.requestLoss(reversed);
    expect([res.status, res.body.detail]).toEqual([409, ALREADY]);
  });

  it('au-delà de la dette : 409', async () => {
    const purchase = await closed(5700);
    await x.drainTransit();
    await x.fundTransit(5699);
    await refusedRequest(() => x.requestLoss(purchase), 409, 'CONFLICT_STATE');
    expect((await x.requestLoss(purchase, { amount: 5699, reason: 'Jamais reçu.' })).status).toBe(
      202,
    );
  });

  it('autres rôles 403, sans jeton 401, hors portée 404, achat inconnu 404', async () => {
    const purchase = await closed(5800);
    const { w } = x.c;
    for (const who of [w.cashierA, w.supervisorA])
      await refusedRequest(() => x.requestLoss(purchase, undefined, who), 403, 'FORBIDDEN');
    await refusedRequest(() => x.requestLoss(purchase, undefined, null), 401, 'UNAUTHENTICATED');
    for (const who of [strangerOrganizer, otherOperatorAdmin])
      await refusedRequest(() => x.requestLoss(purchase, undefined, who), 404, 'NOT_FOUND');
    await refusedRequest(() => x.requestLoss({ ...purchase, id: randomUUID() }), 404, 'NOT_FOUND');
  });

  it('achat d’un autre grand livre PLATFORM du même prestataire : 404', async () => {
    const purchase = await closed(5910);
    const event = randomUUID();
    const ledger = await withOwner(async (db) => {
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder, funds_model)
         SELECT $1, operator_id, organizer_id, 'Autre événement', currency, timezone,
                jurisdiction_id, funds_holder, 'PLATFORM' FROM event WHERE id = $2`,
        [event, x.c.w.ids.eventA],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      const opened = await db.query<{ id: string }>('SELECT open_event_ledger($1) AS id', [event]);
      return opened.rows[0]!.id;
    });
    await refusedRequest(
      () =>
        x.post(
          `/ledgers/${ledger}/other-payments/${purchase.id}/loss/approval-requests`,
          author(),
          { amount: 100, reason: 'Jamais reçu.' },
        ),
      404,
      'NOT_FOUND',
    );
  });

  it('achat « Autre » jamais annulé comme une vente (OP-N379, ADR-419)', async () => {
    const purchase = await closed(5920);
    const actions = x.c.app.get(SaleReversalActions, { strict: false });
    const tx = x.c.app.get(TenantTx, { strict: false });
    await expect(
      tx.run(x.c.w.ops.a, (client) =>
        actions.request(
          client,
          x.c.w.ops.a,
          { transactionId: purchase.txId, reason: REVERSAL_REASONS[0]! },
          { principal: { userId: author().userId }, audit: {} } as never,
        ),
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    // Vendeur, superviseur et demande du terminal passent tous par cette garde de la base.
    await expect(
      tx.run(x.c.w.ops.a, (client) =>
        client.query(`SELECT * FROM assert_reversible($1, 'VENDOR', $2, $3)`, [
          purchase.txId,
          purchase.device.deviceId,
          randomUUID(),
        ]),
      ),
    ).rejects.toMatchObject({ code: 'CL036' });
    expect(
      await rows('SELECT id FROM journal_transaction WHERE reverses_id = $1', [purchase.txId]),
    ).toEqual([]);
  });

  it('grand livre LEGACY : 409', async () => {
    const purchase = await closed(5900);
    const [legacy] = await rows<{ id: string }>(
      `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND operator_id = $1
          AND funds_model = 'LEGACY' LIMIT 1`,
      [x.c.w.ops.a],
    );
    await refusedRequest(
      () =>
        x.post(
          `/ledgers/${legacy!.id}/other-payments/${purchase.id}/loss/approval-requests`,
          author(),
          { amount: 100, reason: 'Jamais reçu.' },
        ),
      409,
      'OTHER_PAYMENT_NOT_ALLOWED',
    );
  });
});

describe('exécution : tout est relu', () => {
  it('rapproché entre la demande et l’approbation : FAILED, rien d’écrit', async () => {
    const purchase = await closed(6000);
    const id = await asked(purchase);
    const line = await x.statementLine(6000);
    expect((await x.match(line, { transaction_id: purchase.txId })).status).toBe(200);
    await failed(id, purchase, 'CONFLICT_STATE', ALREADY);
  });

  /** Demande gelée en base : modifiée en propriétaire, gardes suspendues, comme une donnée falsifiée. */
  const tamper = (id: string, set: string, params: unknown[] = []) =>
    withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query(`UPDATE approval_request SET ${set} WHERE id = $1`, [id, ...params]);
      await db.query('COMMIT');
    });

  it('portée ou cible falsifiée : refus, rien d’écrit', async () => {
    const purchase = await closed(6010);
    const other = await closed(6020);
    const scope = await asked(purchase);
    await tamper(scope, `payload = jsonb_set(payload, '{scope_id}', to_jsonb($2::text))`, [
      randomUUID(),
    ]);
    expect((await x.approve(scope)).body.status).not.toBe('EXECUTED');
    const target = await asked(other);
    await tamper(target, 'target_id = $2', [purchase.id]);
    expect((await x.approve(target)).body.status).not.toBe('EXECUTED');
    expect([await x.lossesOf(purchase), await x.lossesOf(other)]).toEqual([[], []]);
  });

  it('demande échue : 409 APPROVAL_INVALID, rien d’écrit ; une nouvelle demande est admise', async () => {
    const purchase = await closed(6030);
    const id = await asked(purchase);
    await tamper(
      id,
      `requested_at = now() - interval '2 days', expires_at = now() - interval '1 day'`,
    );
    const res = await x.approve(id);
    expect([res.status, res.body.code]).toEqual([409, 'APPROVAL_INVALID']);
    expect(await x.lossesOf(purchase)).toEqual([]);
    await asked(purchase);
  });

  it('dette déposée entre la demande et l’approbation : FAILED (CL007)', async () => {
    const purchase = await closed(6100);
    const id = await asked(purchase);
    await x.drainTransit();
    await failed(id, purchase, 'INSUFFICIENT_FUNDS', OVER);
  });

  it('deux demandes, deux approbations simultanées : une seule perte', async () => {
    const purchase = await closed(6200);
    await x.fundTransit(6200);
    const first = await asked(purchase);
    // L'API refuse une seconde demande : elle est posée en base.
    const second = randomUUID();
    await rows(
      `INSERT INTO approval_request (id, operator_id, action, target_id, payload, requested_by)
       SELECT $2, operator_id, action, target_id, payload, requested_by
         FROM approval_request WHERE id = $1`,
      [first, second],
    );
    const results = await Promise.all([x.approve(first), x.approve(second)]);
    expect(results.map((r) => r.body.status).sort()).toEqual(['EXECUTED', 'FAILED']);
    expect(await x.lossesOf(purchase)).toHaveLength(1);
  });

  it('deux demandes simultanées sur un achat : une seule en attente', async () => {
    const purchase = await closed(6300);
    const results = await Promise.all([x.requestLoss(purchase), x.requestLoss(purchase)]);
    expect(results.map((r) => r.status).sort()).toEqual([202, 409]);
  });
});

describe('payeur du contrat', () => {
  it('cash_diff_bearer = OPERATOR : L-OPE-PERTES au débit', async () => {
    const { w } = x.c;
    const purchase = await closed(6400);
    const [old] = await rows<{ id: string }>('SELECT contract_id AS id FROM event WHERE id = $1', [
      w.ids.eventA,
    ]);
    const [contract] = await rows<{ id: string }>(
      `INSERT INTO contract (operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                             cash_diff_bearer, breakage_organizer_bps)
       VALUES ($1, 'OPERATOR_ORGANIZER', $2, '2026-01-01', 'ORGANIZER', 'OPERATOR', 10000)
       RETURNING id`,
      [w.ops.a, w.ids.organizerA],
    );
    await rows('UPDATE event SET contract_id = $2 WHERE id = $1', [w.ids.eventA, contract!.id]);
    try {
      const id = await asked(purchase);
      expect((await x.approve(id)).body.status).toBe('EXECUTED');
      const [loss] = await x.lossesOf(purchase);
      expect(await lines(loss!.id)).toEqual([
        { code: 'L-OPE-PERTES', amount: '6400' },
        { code: 'A-TRANSIT', amount: '-6400' },
      ]);
    } finally {
      await rows('UPDATE event SET contract_id = $2 WHERE id = $1', [w.ids.eventA, old!.id]);
    }
  });
});

describe('perte et contre-passation s’excluent (CL082)', () => {
  const lose = async (amount: number, loss = amount) => {
    const purchase = await closed(amount);
    expect((await x.approve(await asked(purchase, loss))).body.status).toBe('EXECUTED');
    return purchase;
  };

  it('contre-passation après la perte : 409 CONFLICT_STATE', async () => {
    const purchase = await lose(6500);
    const error = await x
      .command('REVERSAL', {
        source: 'ONLINE',
        reversesId: purchase.txId,
        approvedBy: undefined,
        payload: {},
      })
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect((error as { code?: string }).code).toBe('CL082');
    expect(resolveProblem(error)).toMatchObject({ code: 'CONFLICT_STATE', status: 409 });
  });

  it('contre-passation partielle après une perte partielle : refusée de même', async () => {
    const purchase = await lose(6600, 100);
    const error = await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      return db
        .query(
          `SELECT post_transaction($1, 'REVERSAL', $2, clock_timestamp(), 'ONLINE',
                    (SELECT jsonb_agg(jsonb_build_object('account_id', account_id,
                                                         'amount', -sign(amount) * 50))
                       FROM posting WHERE transaction_id = $3), NULL, $3)`,
          [x.c.w.ids.ledgerA, `partial:${purchase.id}`, purchase.txId],
        )
        .then(
          () => null,
          (e: unknown) => e,
        );
    });
    expect((error as { code?: string }).code).toBe('CL082');
    expect(resolveProblem(error)).toMatchObject({ code: 'CONFLICT_STATE', status: 409 });
  });
});
