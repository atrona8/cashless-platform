// Parcours complet d'une recharge en espèces mal saisie (mission RE, lot WP08 ; SC-002, FR-012 à
// FR-018 ; SPEC §11.2, §13.5, §5.6). Tout passe par l'API, en HTTPS réel : ouverture de caisse,
// recharge fausse, achat, correction à deux, comptage périmé, nouveau comptage, fermeture sans
// écart, message en file, historique, notifications, liste, puis clôture de l'événement et frais du
// partenaire sur le seul montant réellement encaissé.
// Écritures directes en base : amorçage (personnes, bracelet, compte du festivalier) et lectures.
import { randomUUID } from 'node:crypto';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { withOwner } from '../../support/db';
import { createTestCustomer, type TestCustomer } from '../../support/fake-customer';
import type { TestPerson } from '../../support/fake-idp';
import {
  ledgerIsSound,
  ownerRows as rows,
  seedPersonalizedMedia,
  tapBody,
} from '../../support/media-fixtures';
import type { SigningTerminalIdentity } from '../../support/terminal-realm-tokens';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { secondPerson, settled } from '../../support/two-persons';
import { setActivationFee, takenOn } from '../activation-fee/fixtures';
import { PaymentWorld, type PayMedia, type PayTerminal } from '../payments/payments-fixtures';

jest.setTimeout(300_000);

const WRONG = 100_000;
const RIGHT = 10_000;
const FEE = 500;
const SALE = 6_000;
const SUPERVISOR_PIN = '482915';

describe('recharge en espèces mal saisie : du guichet à la clôture de l’événement', () => {
  let w: PaymentWorld;
  let desk: PayTerminal;
  let pos: PayTerminal;
  let cashier: TestPerson;
  let supervisor: TestPerson;
  let identity: SigningTerminalIdentity;
  let organizerSecond: TestPerson;
  let customer: TestCustomer;
  let bracelet: PayMedia;
  let sessionId = '';
  let wrongTx = '';
  let goodTx = '';
  let reversalTx = '';
  let correctionId = '';

  const eventId = () => w.w.ids.eventA;
  const op = () => w.w.ops.a;

  /** Requête du guichet : trois preuves du terminal et jeton de session de la personne. */
  const atDesk = async (
    method: 'GET' | 'POST',
    path: string,
    who: TestPerson,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<TerminalResponse> =>
    desk.t.request(
      w.api.baseUrl,
      w.api.tls.serverCaPem,
      {
        method,
        path,
        // Numéro du terminal partout, sauf l'activation et le jeton du superviseur (UUID).
        ...(method === 'POST'
          ? {
              body,
              idempotencyKey: ['/media/activations', '/approval-tokens'].includes(path)
                ? randomUUID()
                : desk.t.seqKey(),
            }
          : {}),
      },
      {
        headers: {
          'x-staff-authorization': `Bearer ${await w.w.idp.staffToken(who, desk.t.deviceId)}`,
          ...headers,
        },
      },
    );

  /** Requête sans terminal : personne (jeton d'accès) ou festivalier (en-têtes du faux). */
  const call = (
    method: 'GET' | 'POST',
    path: string,
    identity: Record<string, string>,
    body?: unknown,
  ): Promise<TerminalResponse> =>
    send(
      {
        url: new URL(`${w.api.baseUrl}${path}`),
        method,
        headers: {
          ...identity,
          ...(method === 'POST'
            ? { 'content-type': 'application/json', 'idempotency-key': randomUUID() }
            : {}),
        },
        body: method === 'POST' ? JSON.stringify(body ?? {}) : '',
        cert: null,
        key: null,
      },
      w.api.tls.serverCaPem,
    );
  const as = (who: TestPerson) => ({ authorization: `Bearer ${who.token}` });

  const count = (amount: number) =>
    atDesk('POST', `/cash-sessions/${sessionId}/counts`, cashier, {
      counted_amount: amount,
      counted_at: new Date().toISOString(),
    });
  const close = () => atDesk('POST', `/cash-sessions/${sessionId}/close`, supervisor, {});

  beforeAll(async () => {
    w = await PaymentWorld.create((world) => {
      identity = world.idp.terminal.identity();
      return [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    });
    await withOwner(async (db) => {
      const person = (role: 'CASHIER' | 'SUPERVISOR') =>
        w.w.idp.createPerson(db, {
          operatorId: op(),
          roles: [{ role, scopeType: 'EVENT', scopeId: eventId() }],
        });
      cashier = await person('CASHIER');
      supervisor = await person('SUPERVISOR');
      customer = await createTestCustomer(db, op());
      await db.query(
        'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
        [customer.customerId, op(), `+22177${String(Date.now()).slice(-7)}`],
      );
    });
    // Code du superviseur au royaume des terminaux (faux qui signe) : le vrai chemin du jeton.
    const { subject } = await identity.createMirror(supervisor.userId);
    await identity.setPin(subject, SUPERVISOR_PIN);
    await withOwner((db) =>
      w.w.idp.terminal.mirror(db, { userId: supervisor.userId, subject }, op()),
    );
    organizerSecond = await secondPerson(w.w.idp, op(), 'ORGANIZER_ADMIN', w.w.ids.organizerA);
    // Frais du partenaire : 10 % des recharges, à la clôture, posés par la route.
    const [contract] = await rows<{ id: string }>(
      'SELECT contract_id AS id FROM event WHERE id = $1',
      [eventId()],
    );
    const rule = await call('POST', `/operators/${op()}/fee-rules`, as(w.w.operatorAdminA), {
      scope_type: 'OPERATOR_CONTRACT',
      scope_id: contract!.id,
      payer_purpose: 'ORG_FPREST',
      beneficiary_purpose: 'OPE_FRAIS',
      basis: 'TOPUP_AMOUNT',
      rate_bps: 1000,
      fixed_amount: 0,
      trigger: 'CLOSING',
      valid_from: '2026-01-01T00:00:00Z',
    });
    expect([rule.status, rule.body.code]).toEqual([201, undefined]);
    await setActivationFee(op(), eventId(), FEE);
    desk = await w.terminal({ mode: 'TOPUP_DESK', posId: null, session: false });
    pos = await w.terminal();
  });
  afterAll(async () => {
    expect(await ledgerIsSound(w.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
    await w.close();
  });

  it('ouverture de caisse, puis première recharge de 100 000 au lieu de 10 000', async () => {
    const opened = await atDesk('POST', '/cash-sessions', cashier, {});
    expect([opened.status, opened.body.code]).toEqual([201, undefined]);
    sessionId = String(opened.body.cash_session_id);
    const media = await withOwner(async (db) => {
      const [seeded] = await seedPersonalizedMedia(db, {
        operatorId: op(),
        batchId: w.batchId,
        kmsKeyRef: w.w.keyRef.a,
        count: 1,
      });
      return seeded!;
    });
    bracelet = { media, walletId: '', counter: 0 };
    const activation = await atDesk('POST', '/media/activations', cashier, {
      tap: tapBody(media, (bracelet.counter += 1)),
      channel: 'DESK',
      occurred_at: new Date().toISOString(),
    });
    expect([activation.status, activation.body.code]).toEqual([201, undefined]);
    bracelet.walletId = String((activation.body.wallet as { wallet_id: string }).wallet_id);
    await withOwner((db) =>
      db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
        bracelet.walletId,
        customer.customerId,
      ]),
    );
    const topup = await atDesk('POST', '/topups/desk', cashier, {
      amount: WRONG,
      currency: 'XOF',
      method: 'CASH',
      occurred_at: new Date().toISOString(),
      tap: w.tap(bracelet),
    });
    expect([topup.status, topup.body.code]).toEqual([201, undefined]);
    wrongTx = String(topup.body.transaction_id);
    expect(await takenOn(bracelet.media.id)).toEqual([`ACTIVATION_FEE:${FEE}`]);
  });

  it('le festivalier achète, le caissier compte', async () => {
    const sale = await w.pay(pos, w.catalogBody(pos, { tap: w.tap(bracelet) }));
    expect([sale.status, sale.body.code]).toEqual([201, undefined]);
    expect(await w.spendable(bracelet.walletId)).toBe(WRONG - FEE - SALE);
    expect((await count(RIGHT)).status).toBe(200);
  });

  it('correction à 10 000, validée par le superviseur', async () => {
    const body = {
      mode: 'CORRECT',
      corrected_amount: RIGHT,
      currency: 'XOF',
      reason: 'AMOUNT_ERROR',
      tap: w.tap(bracelet),
      cash_session_id: sessionId,
      occurred_at: new Date().toISOString(),
    };
    const path = `/topups/desk/${wrongTx}/correction`;
    /** Le superviseur saisit son code au guichet : `createApprovalToken`, lié à la requête exacte. */
    const validate = (pin: string) =>
      atDesk('POST', '/approval-tokens', cashier, {
        approver_id: supervisor.userId,
        pin,
        operation_id: 'correctDeskTopup',
        act_hash: actHash('POST', `/v1${path}`, body),
      });
    const correct = (approval: unknown, sent: object) =>
      atDesk('POST', path, cashier, sent, {
        'x-approval-token': String(approval),
        'x-authority-epoch': '0',
      });
    const mistyped = await validate('915284');
    expect([mistyped.status, mistyped.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    // Validé pour 10 000 : refusé pour un autre montant, et le jeton ne se rattrape pas.
    const first = await validate(SUPERVISOR_PIN);
    expect([first.status, first.body.code]).toEqual([201, undefined]);
    const other = await correct(first.body.approval_token, { ...body, corrected_amount: 9_000 });
    expect([other.status, other.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    const second = await validate(SUPERVISOR_PIN);
    const res = await correct(second.body.approval_token, body);
    expect([res.status, res.body.code]).toEqual([201, undefined]);
    correctionId = String(res.body.correction_id);
    goodTx = String(res.body.corrected_transaction_id);
    reversalTx = String(res.body.reversal_transaction_id);
    expect(res.body).toMatchObject({
      old_amount: WRONG,
      new_amount: RIGHT,
      balance_after: { paid: RIGHT - FEE - SALE },
    });
    expect(await w.spendable(bracelet.walletId)).toBe(RIGHT - FEE - SALE);
  });

  it('comptage périmé ; nouveau comptage, fermeture sans écart (SC-002)', async () => {
    const stale = await close();
    expect([stale.status, stale.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect((await count(RIGHT)).status).toBe(200);
    const closed = await close();
    expect([closed.status, closed.body.code]).toEqual([200, undefined]);
    expect(closed.body).toMatchObject({
      expected_amount: RIGHT,
      counted_amount: RIGHT,
      difference: 0,
    });
  });

  it('un message en file, sans envoi réel (FR-014, FR-015)', async () => {
    const messages = await rows<{ status: string; attempts: number; channel: string }>(
      'SELECT status, attempts, channel FROM customer_message WHERE correction_id = $1',
      [correctionId],
    );
    expect(messages).toEqual([{ status: 'PENDING', attempts: 0, channel: expect.any(String) }]);
  });

  it('historique et notification du festivalier (FR-016, FR-020)', async () => {
    const history = await call(
      'GET',
      `/me/wallets/${bracelet.walletId}/transactions`,
      customer.headers,
    );
    expect(history.status).toBe(200);
    const byId = new Map(
      (history.body.data as { transaction_id: string }[]).map((t) => [t.transaction_id, t]),
    );
    expect(byId.get(wrongTx)).toMatchObject({ amount: WRONG, reversed_by_id: reversalTx });
    expect(byId.get(reversalTx)).toMatchObject({ amount: -WRONG, reverses_id: wrongTx });
    expect(byId.get(goodTx)).toMatchObject({ amount: RIGHT, corrects_id: wrongTx });
    const notifications = await call('GET', '/me/notifications', customer.headers);
    expect(notifications.status).toBe(200);
    expect(notifications.body.data).toEqual([
      expect.objectContaining({ kind: 'CASH_TOPUP_CORRECTED', event_id: eventId() }),
    ]);
  });

  it('liste des corrections, lue par le superviseur (FR-018)', async () => {
    const res = await call('GET', `/events/${eventId()}/cash-topup-corrections`, as(supervisor));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        correction_id: correctionId,
        old_amount: WRONG,
        new_amount: RIGHT,
      }),
    ]);
  });

  it('dépôt en banque : le guichet doit 10 000, pas 100 000', async () => {
    const ledger = `/ledgers/${w.w.ids.ledgerA}`;
    const asked = await call(
      'POST',
      `${ledger}/cash-deposits/approval-requests`,
      as(w.w.operatorAdminA),
      { amount: RIGHT, bank_reference: 'BORD-RE' },
    );
    expect([asked.status, asked.body.code]).toEqual([202, undefined]);
    const approved = await call(
      'POST',
      `/approval-requests/${String(asked.body.approval_request_id)}/approve`,
      as(w.w.organizerAdminA),
    );
    expect([approved.status, approved.body.status]).toEqual([200, 'EXECUTED']);
    // Plus rien en caisse ni en transit : le dépôt du montant corrigé solde la dette.
    const [left] = await rows<{ v: string }>(
      `SELECT coalesce(sum(p.amount), 0)::text AS v FROM posting p JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND (a.code = 'A-TRANSIT' OR a.code LIKE 'A-CAISSE-%')`,
      [w.w.ids.ledgerA],
    );
    expect(Number(left!.v)).toBe(0);
  });

  it('clôture de l’événement : les frais du partenaire portent sur 10 000', async () => {
    const base = `/operators/${op()}/events/${eventId()}`;
    // La date limite de synchronisation est dépassée (jeu d'essai). Sans cela, le guichet serait dit
    // « en retard » : l'ouverture, le comptage et la fermeture de caisse consomment un numéro que le
    // registre n'enregistre pas (constat antérieur à la mission, consigné dans les points ouverts).
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(
        `UPDATE event SET starts_at = now() - interval '31 days', ends_at = now() - interval '30 days'
          WHERE id = $1`,
        [eventId()],
      );
    });
    for (const to of ['CLOSING', 'RECONCILING', 'SETTLING']) {
      const asked = await call('POST', `${base}/status-transitions`, as(w.w.organizerAdminA), {
        to,
      });
      const done = await settled(asked, (id) =>
        call('POST', `/approval-requests/${id}/approve`, as(organizerSecond)),
      );
      expect([to, done.status, done.body.code, done.body.detail]).toEqual([
        to,
        200,
        undefined,
        undefined,
      ]);
    }
    let fee: Record<string, unknown> = {};
    for (const step of [
      'BREAKAGE',
      'DEPOSIT_FORFEIT',
      'PROMO_EXPIRY',
      'PITCH_FEES',
      'OPERATOR_FEE',
    ]) {
      const res = await call('POST', `${base}/closing-steps/${step}`, as(w.w.operatorAdminA), {});
      expect([step, res.status, res.body.code]).toEqual([step, 200, undefined]);
      if (step === 'OPERATOR_FEE') fee = res.body;
    }
    // 10 % de la seule recharge gardée : ni les 100 000 annulés, ni les deux ensemble.
    expect(fee).toMatchObject({ status: 'DONE', summary: { total: RIGHT / 10 } });
  });
});
