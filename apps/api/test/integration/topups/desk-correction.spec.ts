// Intégration : correction et annulation d'une recharge en espèces (`correctDeskTopup`, mission RE, WP04 ;
// ADR-471, ADR-475 ; SPEC §11.2, §12.1) — parcours des User Stories 1 à 3 et tous les refus, par l'API réelle.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  IDENTITY_VERIFIER,
  IdentityError,
  type IdentityVerifier,
} from '../../../src/identity/oidc-verifier';
import {
  createCorrectionWorld,
  type CorrectionWorld,
} from '../../support/desk-correction-fixtures';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import {
  createBatch,
  ledgerIsSound,
  openCashSession,
  ownerRows as rows,
} from '../../support/media-fixtures';
import { createTestDevice } from '../../support/fake-device';
import { setActivationFee, takenOn } from '../activation-fee/fixtures';

jest.setTimeout(240_000);

let x: CorrectionWorld;
let deposit1000: string;
let cashierTwo: TestPerson;

beforeAll(async () => {
  x = await createCorrectionWorld();
  const { w } = x.c;
  await withOwner(async (db) => {
    deposit1000 = await createBatch(db, {
      operatorId: w.ops.a,
      organizerId: w.ids.organizerA,
      eventId: w.ids.eventA,
      status: 'ACTIVE',
      depositAmount: 1000,
      depositMode: 'FROM_BALANCE',
    });
    cashierTwo = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.eventA }],
    });
  });
});
afterAll(async () => {
  await x.c.close();
});
afterEach(async () => {
  jest.restoreAllMocks();
  expect(await ledgerIsSound(x.c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
});

/** Refus : statut et code attendus, et rien d'écrit (ni grand livre, ni preuve, ni jeton consommé). */
async function refused(
  send: () => ReturnType<CorrectionWorld['correct']>,
  status: number,
  code: string,
) {
  const before = await x.footprint();
  const res = await send();
  expect([res.status, res.body.code]).toEqual([status, code]);
  expect(await x.footprint()).toEqual(before);
  return res;
}

const audits = (action: string, objectId: string) =>
  rows<{ actor_id: string; approver_id: string | null; after: Record<string, unknown> }>(
    'SELECT actor_id, approver_id, after FROM audit_log WHERE action = $1 AND object_id = $2',
    [action, objectId],
  );

/** Statut de l'événement posé directement (jeu d'essai : les transitions sont prouvées ailleurs). */
async function eventStatus(status: string): Promise<void> {
  await withOwner(async (db) => {
    await db.query('SET session_replication_role = replica');
    await db.query('UPDATE event SET status = $2 WHERE id = $1', [x.c.w.ids.eventA, status]);
  });
}

describe('User Story 1 : corriger un montant trop grand', () => {
  /** Première recharge de 100 000 : 500 de frais et 1 000 de caution pris. */
  async function firstRecharge() {
    await setActivationFee(x.c.w.ops.a, x.c.w.ids.eventA, 500);
    try {
      const cash = await x.cash();
      const r = await x.recharge(100_000, undefined, { batchId: deposit1000 });
      expect(await x.paid(r.walletId)).toBe(98_500);
      return { ...r, cashBefore: cash };
    } finally {
      await setActivationFee(x.c.w.ops.a, x.c.w.ids.eventA, null);
    }
  }

  it('corrigée à 10 000 : solde 8 500, caisse 10 000, frais et caution inchangés', async () => {
    const r = await firstRecharge();
    const taken = await takenOn(r.media.id);
    expect(taken).toEqual(['ACTIVATION_FEE:500', 'DEPOSIT_TAKEN:1000']);
    const body = x.body(r.media, 10_000);
    const approval = await x.approve(r.txId, body);
    const res = await x.correct(r.txId, body, { approval });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      correction_id: expect.any(String),
      reversal_transaction_id: expect.any(String),
      corrected_transaction_id: expect.any(String),
      old_amount: 100_000,
      new_amount: 10_000,
      currency: 'XOF',
      balance_after: { spendable: 8500, paid: 8500, promo: 0 },
    });
    expect(await x.paid(r.walletId)).toBe(8500);
    expect(await x.cash()).toBe(r.cashBefore + 10_000);
    expect(await takenOn(r.media.id)).toEqual(taken);
    const [line] = await rows(
      `SELECT wrong_tx_id, corrected_tx_id, reversal_tx_id, requested_by, approved_by, reason,
              (SELECT count(*)::int FROM cash_session_tx t
                WHERE t.tx_id IN (c.corrected_tx_id, c.reversal_tx_id)) AS attached
         FROM cash_topup_correction c WHERE id = $1`,
      [res.body.correction_id],
    );
    expect(line).toEqual({
      wrong_tx_id: r.txId,
      corrected_tx_id: res.body.corrected_transaction_id,
      reversal_tx_id: res.body.reversal_transaction_id,
      requested_by: x.c.w.cashierA.userId,
      approved_by: x.c.w.supervisorA.userId,
      reason: 'AMOUNT_ERROR',
      attached: 2,
    });
    const [audit] = await audits('CASH_TOPUP_CORRECTED', res.body.correction_id);
    expect(audit).toMatchObject({
      actor_id: x.c.w.cashierA.userId,
      approver_id: x.c.w.supervisorA.userId,
      after: {
        cashier_id: x.c.w.cashierA.userId,
        supervisor_id: x.c.w.supervisorA.userId,
        device_id: x.c.device.deviceId,
        cash_session_id: x.c.session.sessionId,
        wrong_transaction_id: r.txId,
        corrected_transaction_id: res.body.corrected_transaction_id,
        old_amount: 100_000,
        new_amount: 10_000,
        reason: 'AMOUNT_ERROR',
      },
    });
    expect(JSON.stringify(audit)).not.toContain(approval);
    // La lecture du bracelet est consommée par l'annulation ; le numéro du terminal est enregistré.
    expect(
      await rows('SELECT 1 FROM media_tap WHERE transaction_id = $1', [
        res.body.reversal_transaction_id,
      ]),
    ).toHaveLength(1);
  });

  it('6 000 déjà dépensés : acceptée, solde 2 500', async () => {
    const r = await firstRecharge();
    await x.spend(r.walletId, 6000);
    expect((await x.correct(r.txId, x.body(r.media, 10_000))).status).toBe(201);
    expect(await x.paid(r.walletId)).toBe(2500);
  });

  it('20 000 dépensés : refusée, le refus dit qu’un montant plus grand reste possible', async () => {
    const r = await firstRecharge();
    await x.spend(r.walletId, 20_000);
    const body = x.body(r.media, 10_000);
    const res = await refused(() => x.correct(r.txId, body), 422, 'INSUFFICIENT_FUNDS');
    expect(res.body.detail).toContain('Un montant corrigé plus grand');
    expect(res.body.detail).not.toMatch(/\d/);
    const [audit] = await audits('CASH_TOPUP_CORRECTION_REFUSED', r.txId);
    expect(audit).toMatchObject({
      actor_id: x.c.w.cashierA.userId,
      approver_id: x.c.w.supervisorA.userId,
      after: { code: 'INSUFFICIENT_FUNDS', mode: 'CORRECT', corrected_amount: 10_000 },
    });
  });

  it('montant égal, supérieur, nul, négatif, absent : 422, rien d’écrit', async () => {
    const r = await x.recharge(5000);
    for (const amount of [5000, 6000, 0, -1])
      await refused(() => x.correct(r.txId, x.body(r.media, amount)), 422, 'VALIDATION_FAILED');
    for (const extra of [
      { corrected_amount: undefined },
      { mode: 'CANCEL' },
      { reason: 'AUTRE' },
      { wallet_id: r.walletId },
      { cash_session_id: undefined },
      { currency: 'EUR' },
    ]) {
      const res = await x.correct(r.txId, x.body(r.media, 100, extra));
      expect([res.status < 500 && res.status >= 400, res.body.code]).toEqual([
        true,
        'VALIDATION_FAILED',
      ]);
    }
  });

  it('ancienne caution DUE : prise après la bonne recharge, jamais deux fois', async () => {
    const r = await x.recharge(5000, undefined, { batchId: deposit1000 });
    expect(await takenOn(r.media.id)).toEqual(['DEPOSIT_TAKEN:1000']);
    expect((await x.correct(r.txId, x.body(r.media, 3000))).status).toBe(201);
    expect(await takenOn(r.media.id)).toEqual(['DEPOSIT_TAKEN:1000']);

    // Caution restée DUE au moment de la correction (cas antérieur à ADR-441).
    const d = await x.recharge(500);
    const e = await x.recharge(5000, d.media);
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query('UPDATE media SET batch_id = $2, deposit_status = $3 WHERE id = $1', [
        d.media.id,
        deposit1000,
        'DUE',
      ]);
    });
    expect(await takenOn(d.media.id)).toEqual([]);
    const corrected = await x.correct(e.txId, x.body(e.media, 2000));
    expect(corrected.status).toBe(201);
    // Le solde rendu tient compte de la caution prise juste après.
    expect(corrected.body.balance_after).toEqual({ spendable: 1500, paid: 1500, promo: 0 });
    expect(await takenOn(d.media.id)).toEqual(['DEPOSIT_TAKEN:1000']);
    expect(await x.paid(e.walletId)).toBe(1500);
    // Une seconde correction sur le même bracelet ne la reprend pas.
    expect((await x.correct(d.txId, x.body(d.media, 400))).status).toBe(201);
    expect(await takenOn(d.media.id)).toEqual(['DEPOSIT_TAKEN:1000']);
    expect(await x.paid(e.walletId)).toBe(1400);
  });

  it('caution DUE que le solde ne couvre pas : non prise, solde rendu sans la retirer', async () => {
    const r = await x.recharge(900);
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(`UPDATE media SET batch_id = $2, deposit_status = 'DUE' WHERE id = $1`, [
        r.media.id,
        deposit1000,
      ]);
    });
    const res = await x.correct(r.txId, x.body(r.media, 600));
    expect(res.status).toBe(201);
    expect(res.body.balance_after).toEqual({ spendable: 600, paid: 600, promo: 0 });
    expect(await takenOn(r.media.id)).toEqual([]);
  });

  it('plafonds de solde et mensuel : la recharge remplacée ne compte pas', async () => {
    const media = await x.c.fresh(x.c.batches.plain);
    await x.c.activate(media);
    const restore = await x.c.setCaps({ maxBalance: 100_000, monthly: 100_000 });
    try {
      const r = await x.recharge(100_000, media);
      const res = await x.correct(r.txId, x.body(media, 90_000));
      expect([res.status, res.body.code]).toEqual([201, undefined]);
      // Le net du mois est 90 000 : 10 000 de plus passent, pas un franc au-delà.
      expect((await x.c.topup(x.c.topupBody(media, 10_001))).body.code).toBe(
        'WALLET_LIMIT_EXCEEDED',
      );
      expect((await x.c.topup(x.c.topupBody(media, 10_000))).status).toBe(201);
    } finally {
      await restore();
    }
  });
});

describe('User Story 2 : annuler entièrement une recharge', () => {
  it('solde et caisse reviennent à leur valeur ; bonne recharge absente', async () => {
    const first = await x.recharge(2000);
    const cash = await x.cash();
    const r = await x.recharge(5000, first.media);
    const res = await x.correct(r.txId, x.body(r.media, null, { reason: 'CASH_NOT_RECEIVED' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      corrected_transaction_id: null,
      old_amount: 5000,
      new_amount: null,
      balance_after: { paid: 2000 },
    });
    expect(await x.paid(r.walletId)).toBe(2000);
    expect(await x.cash()).toBe(cash);
    expect(await audits('CASH_TOPUP_CANCELLED', res.body.correction_id)).toHaveLength(1);
  });

  it('solde insuffisant : refusée, la correction est proposée (fr et en)', async () => {
    const r = await x.recharge(5000);
    await x.spend(r.walletId, 1000);
    const res = await refused(
      () => x.correct(r.txId, x.body(r.media, null)),
      422,
      'INSUFFICIENT_FUNDS',
    );
    expect(res.body.detail).toContain('correction à un montant plus petit');
    const en = await x.correct(r.txId, x.body(r.media, null), { language: 'en' });
    expect(en.body.detail).toContain('A correction to an amount lower');
    await x.spend(r.walletId, 4000);
    const none = await x.correct(r.txId, x.body(r.media, null));
    expect(none.body.detail).toContain('ni d’annuler ni de corriger');
  });

  it('déjà corrigée ou annulée : ALREADY_REVERSED ; la bonne recharge se corrige à son tour', async () => {
    const r = await x.recharge(5000);
    const first = await x.correct(r.txId, x.body(r.media, 4000));
    expect(first.status).toBe(201);
    await refused(() => x.correct(r.txId, x.body(r.media, 3000)), 409, 'ALREADY_REVERSED');
    await refused(() => x.correct(r.txId, x.body(r.media, null)), 409, 'ALREADY_REVERSED');
    const second = await x.correct(first.body.corrected_transaction_id, x.body(r.media, 3000));
    expect(second.status).toBe(201);
    expect(await x.paid(r.walletId)).toBe(3000);
    await refused(
      () => x.correct(second.body.reversal_transaction_id, x.body(r.media, null)),
      422,
      'REVERSAL_NOT_ALLOWED',
    );
  });

  it('même clé et même demande : même réponse, aucune écriture', async () => {
    const r = await x.recharge(5000);
    const body = x.body(r.media, 4000);
    const approval = await x.approve(r.txId, body);
    const key = x.c.seqKey(x.c.device);
    const first = await x.correct(r.txId, body, { approval, key });
    expect(first.status).toBe(201);
    const before = await x.footprint();
    // La réponse perdue : le terminal rejoue tel quel.
    const again = await x.correct(r.txId, body, { approval, key });
    expect([again.status, again.body]).toEqual([201, first.body]);
    expect(await x.footprint()).toEqual(before);
    const other = await x.correct(r.txId, x.body(r.media, 3000), { key });
    expect(other.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });
});

describe('User Story 3 : empêcher la fraude', () => {
  it('sans validation, validation du caissier, rejouée, expirée ou autre que celle-ci : rien', async () => {
    const r = await x.recharge(5000);
    const other = await x.recharge(5000);
    const body = x.body(r.media, 1000);
    await refused(() => x.correct(r.txId, body, { approval: null }), 403, 'APPROVAL_REQUIRED');
    const used = await x.approve(other.txId, x.body(other.media, 1000));
    for (const approval of [
      'abc',
      await x.approve(r.txId, body, { approver: x.c.w.cashierA }),
      await x.approve(r.txId, body, { approver: cashierTwo }),
      await x.approve(r.txId, body, { ttlSeconds: -5 }),
      await x.approve(r.txId, body, { device: x.c.other }),
      await x.approve(r.txId, body, { act: 'createDeskTopup' }),
      await x.approve(r.txId, { ...body, corrected_amount: 999 }),
      used,
    ])
      await refused(() => x.correct(r.txId, body, { approval }), 403, 'APPROVAL_INVALID');
    const once = await x.approve(r.txId, body);
    expect((await x.correct(r.txId, body, { approval: once })).status).toBe(201);
    await refused(() => x.correct(r.txId, body, { approval: once }), 403, 'APPROVAL_INVALID');
    const refusals = await audits('CASH_TOPUP_CORRECTION_REFUSED', r.txId);
    expect(refusals.length).toBeGreaterThanOrEqual(10);
    expect(JSON.stringify(refusals)).not.toContain(once);
  });

  it('serveur d’identité indisponible : 503, rien d’écrit, la clé se rejoue', async () => {
    const r = await x.recharge(5000);
    const body = x.body(r.media, 1000);
    const approval = await x.approve(r.txId, body);
    const key = x.c.seqKey(x.c.device);
    const verifier = x.c.app.get<IdentityVerifier>(IDENTITY_VERIFIER, { strict: false });
    jest.spyOn(verifier, 'verifyApproval').mockRejectedValueOnce(new IdentityError('UNAVAILABLE'));
    await refused(() => x.correct(r.txId, body, { approval, key }), 503, 'SERVICE_UNAVAILABLE');
    expect((await x.correct(r.txId, body, { approval, key })).status).toBe(201);
  });

  it('autre caissier, autre terminal, autre session, session fermée : CONFLICT_STATE', async () => {
    const r = await x.recharge(5000);
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { person: cashierTwo }),
      409,
      'CONFLICT_STATE',
    );
    // Autre terminal du même caissier, avec sa propre session ouverte.
    await refused(
      () =>
        x.correct(r.txId, x.body(r.media, 1000, { cash_session_id: x.c.otherSession.sessionId }), {
          device: x.c.other,
        }),
      409,
      'CONFLICT_STATE',
    );
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { device: x.c.noSession }),
      409,
      'CONFLICT_STATE',
    );
    // Session fermée après la recharge, puis une nouvelle ouverte sur le même terminal.
    const desk = await withOwner((db) =>
      createTestDevice(db, { operatorId: x.c.w.ops.a, eventId: x.c.w.ids.eventA, kind: 'TOPUP' }),
    );
    const open = () =>
      withOwner((db) =>
        openCashSession(db, {
          operatorId: x.c.w.ops.a,
          deviceId: desk.deviceId,
          userId: x.c.w.cashierA.userId,
        }),
      );
    const session = await open();
    const media = await x.c.fresh(x.c.batches.plain);
    await x.c.activate(media);
    const sent = await x.c.topup(x.c.topupBody(media, 5000), { device: desk });
    expect(sent.status).toBe(201);
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      await db.query('SELECT count_cash_session($1, 5000, $2, $3)', [
        session.sessionId,
        x.c.w.cashierA.userId,
        desk.deviceId,
      ]);
      await db.query('SELECT * FROM begin_cash_close($1, $2)', [
        session.sessionId,
        x.c.w.supervisorA.userId,
      ]);
    });
    const late = (sessionId: string) =>
      x.correct(sent.body.transaction_id, x.body(media, 1000, { cash_session_id: sessionId }), {
        device: desk,
      });
    await refused(() => late(session.sessionId), 409, 'CONFLICT_STATE');
  });

  it('bracelet non lu, d’un autre portefeuille ou bloqué : refus', async () => {
    const r = await x.recharge(5000);
    const other = await x.recharge(5000);
    await refused(() => x.correct(r.txId, x.body(other.media, 1000)), 422, 'REVERSAL_NOT_ALLOWED');
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000, { tap: undefined, tap_id: 999_999_999 })),
      409,
      'TAP_UNUSABLE',
    );
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(`UPDATE media SET status = 'BLACKLISTED' WHERE id = $1`, [r.media.id]);
    });
    const before = await x.footprint();
    const blocked = await x.correct(r.txId, x.body(r.media, 1000));
    expect(blocked.status).toBeGreaterThanOrEqual(400);
    expect(blocked.status).toBeLessThan(500);
    expect(await x.footprint()).toEqual(before);
  });

  it('transaction inconnue ou mal formée : 404 ; achat : REVERSAL_NOT_ALLOWED', async () => {
    const r = await x.recharge(5000);
    for (const id of [randomUUID(), 'abc'])
      await refused(() => x.correct(id, x.body(r.media, 1000)), 404, 'NOT_FOUND');
    await x.spend(r.walletId, 10);
    const [purchase] = await rows<{ id: string }>(
      `SELECT t.id FROM journal_transaction t JOIN posting p ON p.transaction_id = t.id
         JOIN account a ON a.id = p.account_id WHERE t.type = 'PURCHASE' AND a.wallet_id = $1`,
      [r.walletId],
    );
    await refused(() => x.correct(purchase!.id, x.body(r.media, 1)), 422, 'REVERSAL_NOT_ALLOWED');
  });

  it('`cash_session_id` qui n’est pas la caisse ouverte du terminal : CONFLICT_STATE', async () => {
    const r = await x.recharge(5000);
    await refused(
      () =>
        x.correct(r.txId, x.body(r.media, 1000, { cash_session_id: x.c.otherSession.sessionId })),
      409,
      'CONFLICT_STATE',
    );
  });

  it('terminal qui n’est pas un guichet de recharge : DEVICE_MODE_NOT_ALLOWED', async () => {
    const r = await x.recharge(5000);
    const pos = await withOwner((db) =>
      createTestDevice(db, { operatorId: x.c.w.ops.a, eventId: x.c.w.ids.eventA, kind: 'POS' }),
    );
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { device: pos }),
      422,
      'DEVICE_MODE_NOT_ALLOWED',
    );
  });

  it('refus sans jeton : tracé à l’audit par la garde, avec le caissier', async () => {
    const r = await x.recharge(5000);
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { approval: null }),
      403,
      'APPROVAL_REQUIRED',
    );
    expect(await audits('CASH_TOPUP_CORRECTION_REFUSED', r.txId)).toEqual([
      expect.objectContaining({
        actor_id: x.c.w.cashierA.userId,
        after: expect.objectContaining({ code: 'APPROVAL_REQUIRED' }),
      }),
    ]);
  });

  it('sous `EDGE` : refusé avant la session et le bracelet', async () => {
    const r = await x.recharge(5000);
    const authority = async (value: 'EDGE' | 'CENTRAL') =>
      withOwner(async (db) => {
        await db.query('SET session_replication_role = replica');
        await db.query('UPDATE ledger SET debit_authority = $2 WHERE id = $1', [
          x.c.w.ids.ledgerA,
          value,
        ]);
      });
    await authority('EDGE');
    try {
      await refused(
        () => x.correct(r.txId, x.body(r.media, 1000), { device: x.c.noSession }),
        409,
        'DEBIT_AUTHORITY_EDGE',
      );
    } finally {
      await authority('CENTRAL');
    }
  });

  it('recharge d’un autre partenaire : 404 ; d’un autre événement : refus', async () => {
    const r = await x.recharge(5000);
    const foreign = async (operatorId: string) => {
      const id = randomUUID();
      await withOwner(async (db) => {
        // Ligne minimale d'une recharge ailleurs (jeu d'essai : gardes coupées).
        await db.query('SET session_replication_role = replica');
        await db.query(
          `INSERT INTO journal_transaction (id, operator_id, ledger_id, type, idempotency_key,
                                            request_hash, occurred_at, source, device_id)
           VALUES ($1, $2, $3, 'TOPUP_CASH', $4, decode(md5($4), 'hex'), now(), 'ONLINE', $5)`,
          [id, operatorId, randomUUID(), `ailleurs:${id}`, x.c.device.deviceId],
        );
      });
      return id;
    };
    const otherPartner = await foreign(x.c.w.ops.b);
    await refused(() => x.correct(otherPartner, x.body(r.media, 1000)), 404, 'NOT_FOUND');
    const otherEvent = await foreign(x.c.w.ops.a);
    await refused(() => x.correct(otherEvent, x.body(r.media, 1000)), 409, 'CONFLICT_STATE');
  });

  it('époque absente : 422 ; dépassée : 409 ; autorité à la passerelle : 409 ; rien d’écrit', async () => {
    const r = await x.recharge(5000);
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { epoch: null }),
      422,
      'VALIDATION_FAILED',
    );
    await refused(
      () => x.correct(r.txId, x.body(r.media, 1000), { epoch: '7' }),
      409,
      'STALE_AUTHORITY_EPOCH',
    );
    // Le refus sous `EDGE` par la route : `debit-paths-refused.spec.ts`.
  });

  it('CLOSING : correction refusée, annulation admise ; RECONCILING : tout refusé', async () => {
    const r = await x.recharge(5000);
    const s = await x.recharge(5000);
    try {
      await eventStatus('CLOSING');
      await refused(() => x.correct(r.txId, x.body(r.media, 1000)), 409, 'EVENT_CLOSING');
      expect((await x.correct(r.txId, x.body(r.media, null))).status).toBe(201);
      await eventStatus('RECONCILING');
      await refused(() => x.correct(s.txId, x.body(s.media, null)), 409, 'EVENT_CLOSING');
    } finally {
      await eventStatus('LIVE');
    }
  });
});
