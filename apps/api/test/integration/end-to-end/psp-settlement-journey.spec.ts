// Parcours SC-003 du modèle d'argent unique (mission MU, WP14) : l'argent d'une recharge par carte
// arrive jusqu'au versement du prestataire, tout par HTTP (HTTPS réel, vraie base) : recharge par
// carte et notification du PSP, ventes au terminal, fermeture, virement PSP à deux administrateurs
// de la plateforme, relevés, clôture dans l'ordre, versement préparé puis validé, deux échecs puis
// un paiement, chaque résultat à deux (ADR-397, ADR-429, ADR-431).
//
// AUCUNE écriture d'argent hors des routes. Posé hors route, et dit dans docs/passation-MU/
// preuves.md : la configuration PSP de la plateforme (OP-N237) ; la préparation planifiée des
// versements, jouée par le vrai travail `payout-due` ; l'amorçage sans argent (personnes, point de
// vente, vendeur, catalogue, portefeuille, bracelet) et la date de fin de l'événement, reculée pour
// que le versement soit dû. Les autres accès à la base sont des lectures.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import {
  PAYOUT_DUE_INTERVAL_MS,
  PayoutDueWorker,
} from '../../../src/processes/controls/payout-due.worker';
import { testPinDigester } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import {
  activateMedia,
  createBatch,
  ledgerIsSound,
  ownerRows,
  seedPersonalizedMedia,
} from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { startMaintenance, useMaintenanceEnv } from '../controls/ops-harness';
import { PaymentWorld, type PayMedia, type PayTerminal } from '../payments/payments-fixtures';
import { PspWorld } from '../topups/psp-fixtures';
import { asOperator, seedPos, seedVendor } from '../vendors/vendor-fixtures';
import { WebhookWorld, closeBacklog } from '../webhooks/webhook-fixtures';

jest.setTimeout(280_000);

const TOPUP = 100_000;
const SALES = 30_000;
/** Frais du PSP : 150 points de base de la recharge. */
const PSP_FEE = 1_500;
/** Frais du prestataire (2 % des recharges) puis redevance de la plateforme (10 % de ces frais). */
const OPERATOR_FEE = 2_000;
const PLATFORM_FEE = 200;
const BREAKAGE = TOPUP - SALES;
const NET_AT_PSP = TOPUP - PSP_FEE;
const PAYOUT = NET_AT_PSP - PLATFORM_FEE;
const IBAN = 'SN08SN0100152000048500003035';

describe('SC-003 : d’une recharge par carte au versement du prestataire, par HTTP', () => {
  let pw: PspWorld;
  let webhooks: WebhookWorld;
  let pay: PaymentWorld;
  let desk: PayTerminal;
  let media: PayMedia;
  let wallet: Awaited<ReturnType<PspWorld['wallet']>>;
  let maintenance: TestingModule;
  let restoreEnv: () => void;
  let platform1: TestPerson;
  let platform2: TestPerson;
  let operator1: TestPerson;
  let operator2: TestPerson;
  let organizer1: TestPerson;
  let organizer2: TestPerson;
  let op = '';
  let eventId = '';
  let ledger = '';

  const call = (
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    who: TestPerson,
    body?: unknown,
    type = 'application/json',
  ): Promise<TerminalResponse> =>
    send(
      {
        url: new URL(`${pw.sw.api.baseUrl}${path}`),
        method,
        headers: {
          authorization: `Bearer ${who.token}`,
          ...(method === 'GET' ? {} : { 'content-type': type, 'idempotency-key': randomUUID() }),
        },
        body:
          method === 'GET'
            ? ''
            : type === 'application/json'
              ? JSON.stringify(body ?? {})
              : String(body),
        cert: null,
        key: null,
      },
      pw.sw.api.tls.serverCaPem,
    );

  const must = (res: TerminalResponse, status: number, what: string) => {
    if (res.status !== status) throw new Error(`${what} : ${res.status} ${res.text}`);
    return res;
  };
  /** Demande à deux : la seconde personne approuve quand la route répond 202. */
  const settled = async (res: TerminalResponse, second: TestPerson, what: string) => {
    if (res.status !== 202) return res;
    const done = must(
      await call('POST', `/approval-requests/${res.body.approval_request_id}/approve`, second),
      200,
      `approbation ${what}`,
    );
    expect([what, done.body.status]).toEqual([what, 'EXECUTED']);
    return done;
  };

  const balance = async (code: string): Promise<number> => {
    const [row] = await ownerRows<{ b: string }>(
      `SELECT coalesce(sum(p.amount), 0)::text AS b FROM posting p JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND a.code = $2`,
      [ledger, code],
    );
    return Number(row!.b);
  };
  const invariant = async () =>
    (
      await ownerRows<{ must_be_zero: string; money_held: string; total_claims: string }>(
        `SELECT must_be_zero::text, money_held::text, total_claims::text
           FROM ledger_invariant WHERE ledger_id = $1`,
        [ledger],
      )
    )[0]!;
  /** Somme nulle, aucune dérive, couverture à zéro : argent détenu = droits. */
  const expectSound = async (label: string) => {
    expect([label, await ledgerIsSound(ledger)]).toEqual([label, { unbalanced: 0, drift: 0 }]);
    const inv = await invariant();
    expect([label, inv.must_be_zero, inv.money_held]).toEqual([label, '0', inv.total_claims]);
    expect([label, await balance('C-CONVERSION')]).toEqual([label, 0]);
  };
  const eventStatus = async () =>
    (
      await ownerRows<{ s: string }>('SELECT status::text AS s FROM event WHERE id = $1', [eventId])
    )[0]!.s;
  const transition = async (to: string) =>
    settled(
      await call('POST', `/operators/${op}/events/${eventId}/status-transitions`, organizer1, {
        to,
      }),
      organizer2,
      to,
    );

  beforeAll(async () => {
    // Amorçage. `PspWorld` pose les configurations PSP, au titulaire plateforme (OP-N237).
    pw = await PspWorld.create();
    webhooks = new WebhookWorld(pw);
    await closeBacklog();
    const w = pw.w;
    op = w.ops.a;
    eventId = pw.ev.eventId;
    ledger = pw.ev.ledgerId;
    platform1 = w.platformAdmin;
    operator1 = w.operatorAdminA;
    operator2 = pw.sw.operatorAdmin2;
    organizer1 = w.organizerAdminA;

    pay = new PaymentWorld();
    Object.assign(pay, {
      w,
      api: pw.sw.api,
      ca: pw.sw.ca,
      tokens: pw.sw.tokens,
      hasher: testPinDigester(),
    });
    const pinHash = await pay.hasher.hash('135790');
    wallet = await pw.wallet();

    media = await withOwner(async (db) => {
      platform2 = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      organizer2 = await w.idp.createPerson(db, {
        operatorId: op,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerA }],
      });
      await db.query(`UPDATE event SET ends_at = now() - interval '30 days' WHERE id = $1`, [
        eventId,
      ]);
      pay.pos = await seedPos(db, { operatorId: op, eventId, name: 'Bar du parcours' });
      await asOperator(db, op, () =>
        db.query('SELECT open_participation_account($1)', [pay.pos.participationId]),
      );
      pay.vendorId = await seedVendor(db, {
        operatorId: op,
        merchantId: pay.pos.merchantId,
        actorId: operator1.userId,
        displayName: 'Awa',
        pinHash,
      });
      pay.batchId = await createBatch(db, {
        operatorId: op,
        organizerId: w.ids.organizerA,
        eventId,
        status: 'ACTIVE',
      });
      pay.items = await pay.seedCatalog(db, pay.pos.posId, [['Bière', 'Beer', 3000]]);
      const [bracelet] = await seedPersonalizedMedia(db, {
        operatorId: op,
        batchId: pay.batchId,
        kmsKeyRef: w.keyRef.a,
        count: 1,
      });
      await activateMedia(db, {
        operatorId: op,
        eventId,
        walletId: wallet.walletId,
        mediaIds: [bracelet!.id],
      });
      return { media: bracelet!, walletId: wallet.walletId, counter: 0 };
    });
    desk = await pay.terminal();
    restoreEnv = useMaintenanceEnv();
    maintenance = await startMaintenance();
  }, 280_000);

  afterAll(async () => {
    await maintenance?.close();
    restoreEnv?.();
    await pw?.close();
  });

  it('configuration des frais par les routes : frais du prestataire et redevance', async () => {
    const [event] = await ownerRows<{ contract_id: string }>(
      'SELECT contract_id FROM event WHERE id = $1',
      [eventId],
    );
    const rule = (scope_id: string, over: Record<string, unknown>) => ({
      scope_id,
      trigger: 'CLOSING',
      valid_from: '2026-01-01T00:00:00Z',
      ...over,
    });
    const fee = await call(
      'POST',
      `/operators/${op}/fee-rules`,
      operator1,
      rule(event!.contract_id, {
        scope_type: 'OPERATOR_CONTRACT',
        payer_purpose: 'ORG_FPREST',
        beneficiary_purpose: 'OPE_FRAIS',
        basis: 'TOPUP_AMOUNT',
        rate_bps: 200,
      }),
    );
    must(await settled(fee, operator2, 'frais du prestataire'), fee.status === 202 ? 200 : 201, '');
    const contract = must(
      await call('POST', `/operators/${op}/platform-contracts`, platform1, {
        valid_from: '2026-01-01T00:00:00Z',
        platform_fee_mode: 'IN_POOL',
      }),
      201,
      'contrat de plateforme',
    );
    must(
      await call(
        'POST',
        `/operators/${op}/platform-fee-rules`,
        platform1,
        rule(String(contract.body.contract_id), {
          scope_type: 'PLATFORM_CONTRACT',
          payer_purpose: 'OPE_REDEV',
          beneficiary_purpose: 'PLT_REDEV',
          basis: 'FEE_AMOUNT',
          rate_bps: 1000,
        }),
      ),
      201,
      'redevance',
    );
  });

  it('recharge par carte : demande du festivalier, notification du PSP, argent chez le PSP', async () => {
    const asked = await pw.cust(
      wallet.customer,
      'POST',
      '/topups/psp',
      pw.body(wallet.walletId, { provider: 'CARD', amount: TOPUP }),
    );
    must(asked, 201, 'demande de recharge');
    const row = (await pw.read(String(asked.body.topup_id)))!;
    must(
      await webhooks.post(webhooks.event(row, { paymentId: row.providerPaymentRef! }), {
        method: 'CARD',
      }),
      200,
      'notification',
    );
    expect(await pw.read(row.topupId)).toMatchObject({ status: 'SUCCEEDED' });
    expect(await balance('A-PSP-CARTE')).toBe(NET_AT_PSP);
    expect(await balance('A-BANQUE')).toBe(0);
    await expectSound('recharge');
  });

  it('ventes au bracelet par le terminal', async () => {
    for (const quantity of [6, 4]) {
      const sale = await pay.pay(
        desk,
        pay.catalogBody(desk, { tap: pay.tap(media) }, [[0, quantity]]),
      );
      expect([sale.status, sale.body.code]).toEqual([201, undefined]);
    }
    expect(await pw.paidBalance(wallet.walletId)).toBe(BREAKAGE);
    await expectSound('ventes');
  });

  it('fermeture : CLOSING puis RECONCILING, à deux', async () => {
    must(await transition('CLOSING'), 200, 'CLOSING');
    must(await transition('RECONCILING'), 200, 'RECONCILING');
    expect(await eventStatus()).toBe('RECONCILING');
  });

  const ask = (who: TestPerson, amount: number, reference: string) =>
    call('POST', `/ledgers/${ledger}/psp-settlements/approval-requests`, who, {
      channel: 'CARTE',
      amount,
      bank_reference: reference,
    });
  const approve = (who: TestPerson, id: unknown) =>
    call('POST', `/approval-requests/${String(id)}/approve`, who);

  it('virement PSP : autres rôles et auteur refusés, au-delà du solde FAILED, puis à deux', async () => {
    for (const who of [operator1, organizer1])
      expect((await ask(who, NET_AT_PSP, 'VIR-ROLE')).status).toBe(403);

    const over = must(await ask(platform1, NET_AT_PSP + 1, 'VIR-TROP'), 202, 'demande');
    const failed = must(await approve(platform2, over.body.approval_request_id), 200, 'au-delà');
    expect([failed.body.status, failed.body.failure_code]).toEqual([
      'FAILED',
      'INSUFFICIENT_FUNDS',
    ]);

    const asked = must(await ask(platform1, NET_AT_PSP, 'VIR-CARTE-1'), 202, 'demande');
    const id = asked.body.approval_request_id;
    const self = await approve(platform1, id);
    expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
    for (const who of [operator1, organizer1]) {
      const other = await approve(who, id);
      expect([other.status, other.body.code]).toEqual([403, 'FORBIDDEN']);
    }
    expect([await balance('A-BANQUE'), await balance('A-PSP-CARTE')]).toEqual([0, NET_AT_PSP]);

    const done = must(await approve(platform2, id), 200, 'approbation');
    expect(done.body.status).toBe('EXECUTED');
    expect([await balance('A-BANQUE'), await balance('A-PSP-CARTE')]).toEqual([NET_AT_PSP, 0]);
    await expectSound('virement');
  });

  /** Relevé d'un compte, importé puis rapproché par l'OPERATOR_ADMIN. */
  async function reconcile(code: string, source: string): Promise<void> {
    const movements = await ownerRows<{ tx: string; amount: string; day: string; ref: string }>(
      `SELECT t.id::text AS tx, sum(p.amount)::text AS amount,
              to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
              coalesce((SELECT po.external_ref FROM payout po
                         WHERE po.settled_tx_id = t.id AND po.status = 'CONFIRMED'),
                       t.metadata->>'bank_reference', 'PSP-' || t.id::text) AS ref
         FROM posting p JOIN account a ON a.id = p.account_id
         JOIN journal_transaction t ON t.id = p.transaction_id
        WHERE a.ledger_id = $1 AND a.code = $2
        GROUP BY t.id, t.occurred_at ORDER BY t.occurred_at, t.id`,
      [ledger, code],
    );
    expect(movements.length).toBeGreaterThan(0);
    const [account] = await ownerRows<{ id: string }>(
      'SELECT id FROM account WHERE ledger_id = $1 AND code = $2',
      [ledger, code],
    );
    const total = movements.reduce((sum, m) => sum + Number(m.amount), 0);
    const csv = `external_ref;value_date;amount;currency\r\n${movements
      .map((m) => `${m.ref};${m.day};${m.amount};XOF`)
      .join('\r\n')}\r\n`;
    must(
      await call(
        'POST',
        `/ledgers/${ledger}/accounts/${account!.id}/statements?source=${source}` +
          `&statement_date=2099-01-01&closing_balance=${total}`,
        operator1,
        csv,
        'text/csv',
      ),
      201,
      `import ${code}`,
    );
    const open = must(
      await call(
        'GET',
        `/ledgers/${ledger}/statement-lines?account_id=${account!.id}&matched=false&limit=200`,
        operator1,
      ),
      200,
      `lignes ${code}`,
    );
    for (const line of open.body.data as { statement_line_id: string; external_ref: string }[])
      must(
        await call('POST', `/statement-lines/${line.statement_line_id}/match`, operator1, {
          transaction_id: movements.find((m) => m.ref === line.external_ref)!.tx,
        }),
        200,
        `rapprochement ${line.external_ref}`,
      );
    const state = must(
      await call('GET', `/ledgers/${ledger}/reconciliation`, operator1),
      200,
      'état du rapprochement',
    ).body.data as { account_id: string; reconciled: boolean }[];
    expect([code, state.find((s) => s.account_id === account!.id)?.reconciled]).toEqual([
      code,
      true,
    ]);
  }

  it('relevés du PSP et de la banque, puis SETTLING et les six étapes dans l’ordre', async () => {
    await reconcile('A-PSP-CARTE', 'carte');
    await reconcile('A-BANQUE', 'banque');
    must(await transition('SETTLING'), 200, 'SETTLING');
    const base = `/operators/${op}/events/${eventId}/closing-steps`;
    const totals: Array<[string, number]> = [
      ['BREAKAGE', BREAKAGE],
      ['DEPOSIT_FORFEIT', 0],
      ['PROMO_EXPIRY', 0],
      ['PITCH_FEES', 0],
      ['OPERATOR_FEE', OPERATOR_FEE],
      ['PLATFORM_FEE', PLATFORM_FEE],
    ];
    const done: Array<[string, number]> = [];
    for (const [step] of totals) {
      const res = must(await call('POST', `${base}/${step}`, operator1), 200, step);
      done.push([step, (res.body.summary as { total?: number } | null)?.total ?? 0]);
      await expectSound(step);
    }
    expect(done).toEqual(totals);
  });

  let passes = 0;
  /** Travail planifié `payout-due` (aucune route ne prépare un versement) ; rend le versement. */
  async function prepare(): Promise<string> {
    passes += 1;
    const later = Date.now() + passes * (PAYOUT_DUE_INTERVAL_MS + 1);
    await maintenance.get(PayoutDueWorker, { strict: false }).runOnce(later);
    const listed = must(
      await call('GET', `/ledgers/${ledger}/payouts?status=PREPARED`, platform1),
      200,
      'versements préparés',
    ).body.data as { payout_id: string; amount: number }[];
    expect(listed.map((p) => p.amount)).toEqual([PAYOUT]);
    return listed[0]!.payout_id;
  }

  type Line = { account_code: string; amount: number };
  /** Justificatif lu par le prestataire puis par la plateforme : mêmes lignes, total du versement. */
  async function detail(payout: string): Promise<Line[]> {
    const read: Line[][] = [];
    for (const who of [operator1, platform1]) {
      const res = must(
        await call(
          'GET',
          `/ledgers/${ledger}/operator-payout-justification?payout_id=${payout}`,
          who,
        ),
        200,
        'justificatif',
      );
      expect(res.body.total).toBe(PAYOUT);
      const lines = res.body.lines as Line[];
      expect(lines.reduce((sum, l) => sum + l.amount, 0)).toBe(PAYOUT);
      read.push([...lines].sort((a, b) => a.account_code.localeCompare(b.account_code)));
    }
    expect(read[0]).toEqual(read[1]);
    return read[0]!;
  }

  const validate = async (payout: string) =>
    must(await call('POST', `/payouts/${payout}/validation`, platform1), 200, 'validation');
  const enter = async (payout: string, who: TestPerson, body: Record<string, unknown>) =>
    Number(
      must(await call('POST', `/payouts/${payout}/confirm`, who, body), 200, 'saisie').body
        .result_entry_no,
    );
  const confirmResult = (payout: string, who: TestPerson, entry: number) =>
    call('POST', `/payouts/${payout}/result-validation`, who, { result_entry_no: entry });

  const failure = { outcome: 'FAILED', failure_reason: 'Compte fermé' };
  let first: Line[] = [];
  let third = '';

  it('versement : préparé, validé, échec refusé à qui a validé, puis échoué à deux', async () => {
    const id = await prepare();
    first = await detail(id);
    expect(first.length).toBeGreaterThan(1);
    await validate(id);
    // platform1 a validé le versement : il ne peut pas en valider l'échec (CL041).
    const wrong = await enter(id, platform2, failure);
    const byValidator = await confirmResult(id, platform1, wrong);
    expect([byValidator.status, byValidator.body.code]).toEqual([403, 'FORBIDDEN']);
    const alone = await confirmResult(id, platform2, wrong);
    expect(alone.status).toBe(409);
    must(
      await call('POST', `/payouts/${id}/result/reject`, platform1, {
        reason: 'à ressaisir',
        result_entry_no: wrong,
      }),
      200,
      'refus de la saisie',
    );
    const entry = await enter(id, platform1, failure);
    const done = must(await confirmResult(id, platform2, entry), 200, 'échec');
    expect(done.body.status).toBe('FAILED');
    await expectSound('premier échec');
  });

  it('détail après un puis deux échecs, côté prestataire et côté plateforme', async () => {
    const second = await prepare();
    expect(await detail(second)).toEqual(first);
    await validate(second);
    const entry = await enter(second, platform1, failure);
    must(await confirmResult(second, platform2, entry), 200, 'second échec');
    third = await prepare();
    expect(await detail(third)).toEqual(first);
    await expectSound('second échec');
  });

  it('versement payé, résultat à deux, puis relevé de la banque, CLOSED et LOCKED', async () => {
    await validate(third);
    const entry = await enter(third, platform1, {
      outcome: 'CONFIRMED',
      external_reference: 'VIR-OPE-1',
    });
    const self = await confirmResult(third, platform1, entry);
    expect([self.status, self.body.code]).toEqual([409, 'PAYOUT_SAME_PERSON']);
    const done = must(await confirmResult(third, platform2, entry), 200, 'résultat');
    expect(done.body.status).toBe('CONFIRMED');

    // Redevance de la plateforme : demandée à deux, payée, résultat à deux.
    const asked = must(
      await call('POST', `/ledgers/${ledger}/payout-batches/approval-requests`, operator1, {
        lines: [
          {
            beneficiary_party_id: await platformParty(),
            amount: PLATFORM_FEE,
            currency: 'XOF',
            method: 'BANK_TRANSFER',
            iban: IBAN,
          },
        ],
      }),
      202,
      'demande de redevance',
    );
    expect(await balance('A-BANQUE')).toBe(PLATFORM_FEE);
    expect((await invariant()).total_claims).toBe(String(PLATFORM_FEE));
    const request = String(asked.body.approval_request_id);
    must(await approve(operator2, request), 200, 'redevance');
    const [royalty] = must(
      await call('GET', `/ledgers/${ledger}/payouts?approval_request_id=${request}`, platform1),
      200,
      'redevance',
    ).body.data as { payout_id: string }[];
    const paid = await enter(royalty!.payout_id, platform1, {
      outcome: 'CONFIRMED',
      external_reference: 'VIR-PLT-1',
    });
    must(await confirmResult(royalty!.payout_id, platform2, paid), 200, 'redevance payée');

    await reconcile('A-BANQUE', 'banque');
    must(await transition('CLOSED'), 200, 'CLOSED');
    const [state] = await ownerRows<{ status: string }>('SELECT status FROM ledger WHERE id = $1', [
      ledger,
    ]);
    expect([await eventStatus(), state!.status]).toEqual(['CLOSED', 'LOCKED']);
    // Fin : somme nulle, couverture à zéro, plus rien de dû et plus rien en banque ni au PSP.
    await expectSound('clôture');
    expect([await balance('A-BANQUE'), await balance('A-PSP-CARTE')]).toEqual([0, 0]);
    expect((await invariant()).total_claims).toBe('0');
  });

  async function platformParty(): Promise<string> {
    const [row] = await ownerRows<{ id: string }>(
      'SELECT funds_holder_id AS id FROM ledger WHERE id = $1',
      [ledger],
    );
    return row!.id;
  }

  it('SC-001 par l’API : funds_model demandé à la création d’un événement est sans effet', async () => {
    const [model] = await ownerRows<{ jurisdiction_id: string; contract_id: string }>(
      'SELECT jurisdiction_id, contract_id FROM event WHERE id = $1',
      [eventId],
    );
    const res = await call('POST', `/operators/${op}/events`, organizer1, {
      organizer_id: pw.w.ids.organizerA,
      name: 'Essai de l’ancien modèle',
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: model!.jurisdiction_id,
      contract_id: model!.contract_id,
      funds_holder: 'ORGANIZER',
      funds_model: 'LEGACY',
    });
    must(res, 201, 'création');
    expect(res.body).not.toHaveProperty('funds_model');
    const holders = await ownerRows<{ kind: string }>(
      `SELECT p.kind::text AS kind FROM account a JOIN party p ON p.id = a.owner_party_id
        WHERE a.ledger_id = $1 AND a.purpose IN ('BANK', 'PSP')`,
      [String(res.body.ledger_id)],
    );
    expect(holders.length).toBeGreaterThan(0);
    expect(holders.every((h) => h.kind === 'PLATFORM')).toBe(true);
  });
});
