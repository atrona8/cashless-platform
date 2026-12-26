// Virement PSP à deux administrateurs de la plateforme, par HTTP (mission MU, WP10 ; FR-008 à
// FR-011 ; ADR-429, ADR-430).
import { randomUUID } from 'node:crypto';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import {
  balance,
  bearer,
  createSettlementWorld,
  decide,
  fundPsp,
  listSettlements,
  order,
  pending,
  readRequest,
  requestSettlement,
  secondLedger,
  server,
  settlementCount,
  type SettlementWorld,
} from './psp-settlement-fixtures';

jest.setTimeout(180_000);

describe('virement PSP vers la banque, à deux administrateurs (WP10)', () => {
  let s: SettlementWorld;
  let stale1: TestPerson;
  let stale2: TestPerson;

  beforeAll(async () => {
    s = await createSettlementWorld();
    const stale = async (who: TestPerson) => ({
      ...who,
      token: await s.w.idp.accessToken(who.subject, { auth_time: 1 }),
    });
    stale1 = await stale(s.admin1);
    stale2 = await stale(s.admin2);
    await fundPsp(s, 100_000);
  });
  afterAll(async () => {
    await s.app.close();
  });

  const status = async (id: string) =>
    (
      await ownerRows<{ status: string }>('SELECT status FROM approval_request WHERE id = $1', [id])
    )[0]!.status;
  // Bornées aux personnes de la suite : les suites voisines écrivent dans la même base.
  const requests = async () =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM approval_request WHERE requested_by = ANY($1::uuid[])',
        [[s.admin1, s.admin2, s.w.operatorAdminA, s.w.organizerAdminA].map((who) => who.userId)],
      )
    )[0]!.n;

  it('demande 202 sans écriture, auteur refusé, second administrateur : 60 000 et 40 000', async () => {
    const res = await requestSettlement(s, s.admin1, order(60_000, 'VIR-2026-0001'));
    expect(res.status).toBe(202);
    expect(contractViolations('ApprovalRequest', res.body)).toEqual([]);
    expect(res.body).toMatchObject({ action: 'PSP_SETTLEMENT', status: 'PENDING' });
    const id = String(res.body.approval_request_id);
    expect(await settlementCount(s)).toBe(0);

    expect((await readRequest(s, s.admin2, id)).status).toBe(200);
    const self = await decide(s, s.admin1, id);
    expect([self.status, self.body.code]).toEqual([403, 'FORBIDDEN']);
    expect(await status(id)).toBe('PENDING');

    const done = await decide(s, s.admin2, id);
    expect([done.status, done.body.status]).toEqual([200, 'EXECUTED']);
    expect(await balance(s, 'A-BANQUE')).toBe(60_000);
    expect(await balance(s, 'A-PSP-WAVE')).toBe(40_000);
    expect(await balance(s, 'C-CONVERSION')).toBe(0);
    expect(await settlementCount(s)).toBe(1);
    const [row] = await ownerRows<Record<string, unknown>>(
      `SELECT s.created_by, s.approved_by, s.amount::int AS amount, s.bank_reference,
              t.idempotency_key, t.source
         FROM psp_settlement s JOIN journal_transaction t ON t.id = s.transaction_id
        WHERE s.approval_request_id = $1`,
      [id],
    );
    expect(row).toEqual({
      created_by: s.admin1.userId,
      approved_by: s.admin2.userId,
      amount: 60_000,
      bank_reference: 'VIR-2026-0001',
      idempotency_key: `psp-settlement:${id}`,
      source: 'BACKOFFICE',
    });
    // FR-011 : auteur, valideur, montant et référence dans l'audit du prestataire.
    const audits = await ownerRows<{ action: string; t: string; operator_id: string }>(
      `SELECT action, operator_id, a::text AS t FROM audit_log a WHERE object_id = $1`,
      [id],
    );
    expect(audits.map((a) => a.action).sort()).toEqual([
      'APPROVAL_EXECUTED',
      'APPROVAL_REQUESTED',
      'PSP_SETTLEMENT_REQUESTED',
    ]);
    expect(new Set(audits.map((a) => a.operator_id))).toEqual(new Set([s.w.ops.a]));
    const executed = audits.find((a) => a.action === 'APPROVAL_EXECUTED')!.t;
    for (const part of [s.admin1.userId, s.admin2.userId, '60000', 'VIR-2026-0001'])
      expect(executed).toContain(part);
  });

  it('rejeu de la demande et de l’approbation : même réponse, une seule écriture', async () => {
    const key = randomUUID();
    const body = order(1_000);
    const first = await requestSettlement(s, s.admin1, body, s.ledger, key);
    const second = await requestSettlement(s, s.admin1, body, s.ledger, key);
    expect([second.status, second.body]).toEqual([202, first.body]);
    const id = String(first.body.approval_request_id);
    const approveKey = randomUUID();
    const before = await settlementCount(s);
    const a = await decide(s, s.admin2, id, 'approve', approveKey);
    const b = await decide(s, s.admin2, id, 'approve', approveKey);
    expect([b.status, b.body]).toEqual([200, a.body]);
    expect(b.headers['idempotency-replayed']).toBe('true');
    expect(await settlementCount(s)).toBe(before + 1);
    const again = await decide(s, s.admin2, id);
    expect([again.status, again.body.code]).toEqual([409, 'APPROVAL_INVALID']);
  });

  it('autre rôle : 403 sur la demande, la liste, la lecture et la décision', async () => {
    const id = await pending(s, 1_000);
    const before = await requests();
    for (const who of [s.w.operatorAdminA, s.w.organizerAdminA]) {
      expect((await requestSettlement(s, who, order(1_000))).status).toBe(403);
      expect((await listSettlements(s, who)).status).toBe(403);
      expect((await readRequest(s, who, id)).status).toBe(404);
      expect((await decide(s, who, id)).status).toBe(403);
      expect((await decide(s, who, id, 'reject')).status).toBe(403);
    }
    expect(await status(id)).toBe('PENDING');
    expect(await requests()).toBe(before);
  });

  it('refus par le second administrateur : REJECTED, rien d’écrit', async () => {
    const id = await pending(s, 1_000);
    const before = await settlementCount(s);
    const res = await decide(s, s.admin2, id, 'reject');
    expect([res.status, res.body.status]).toEqual([200, 'REJECTED']);
    expect(await settlementCount(s)).toBe(before);
  });

  it('connexion ancienne : 401 REAUTH_REQUIRED, avant tout effet', async () => {
    const before = await requests();
    const key = randomUUID();
    const res = await requestSettlement(s, stale1, order(1_000), s.ledger, key);
    expect([res.status, res.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
    expect(await requests()).toBe(before);
    const id = await pending(s, 1_000);
    for (const answer of [
      await readRequest(s, stale2, id),
      await decide(s, stale2, id),
      await decide(s, stale2, id, 'reject'),
    ])
      expect([answer.status, answer.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
    expect(await status(id)).toBe('PENDING');
    const keys = await ownerRows('SELECT 1 FROM api_idempotency WHERE idempotency_key = $1', [key]);
    expect(keys).toEqual([]);
  });

  it('montant supérieur au solde : FAILED avec motif, soldes intacts', async () => {
    const bank = await balance(s, 'A-BANQUE');
    const psp = await balance(s, 'A-PSP-WAVE');
    const id = await pending(s, psp + 1);
    const res = await decide(s, s.admin2, id);
    expect([res.status, res.body.status, res.body.failure_code]).toEqual([
      200,
      'FAILED',
      'INSUFFICIENT_FUNDS',
    ]);
    expect(res.body.failure_reason).toContain('solde du PSP');
    expect([await balance(s, 'A-BANQUE'), await balance(s, 'A-PSP-WAVE')]).toEqual([bank, psp]);
  });

  it('statut de l’événement hors LIVE et RECONCILING : FAILED, rien d’écrit', async () => {
    const setStatus = (value: string) =>
      withOwner(async (db) => {
        await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
        try {
          await db.query('UPDATE event SET status = $2 WHERE id = $1', [s.w.ids.eventA, value]);
        } finally {
          await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
        }
      });
    const before = await settlementCount(s);
    try {
      for (const value of ['CLOSING', 'SETTLING', 'CLOSED']) {
        const id = await pending(s, 100);
        await setStatus(value);
        const res = await decide(s, s.admin2, id);
        expect([value, res.body.status, res.body.failure_code]).toEqual([
          value,
          'FAILED',
          'VALIDATION_FAILED',
        ]);
        await setStatus('LIVE');
      }
      expect(await settlementCount(s)).toBe(before);
      const id = await pending(s, 100);
      await setStatus('RECONCILING');
      expect((await decide(s, s.admin2, id)).body.status).toBe('EXECUTED');
    } finally {
      await setStatus('LIVE');
    }
  });

  it('référence : déjà enregistrée 409, y compris à la casse et aux espaces de bord', async () => {
    const id = await pending(s, 100, 'Vir-Unique');
    const waiting = await pending(s, 100, 'vir-unique');
    expect((await decide(s, s.admin2, id)).body.status).toBe('EXECUTED');
    const before = await settlementCount(s);
    const res = await requestSettlement(s, s.admin1, order(100, '  VIR-UNIQUE '));
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    // Demande créée avant l'enregistrement : la base la refuse (CL103), elle passe FAILED.
    const late = await decide(s, s.admin2, waiting);
    expect([late.status, late.body.status, late.body.failure_code]).toEqual([
      200,
      'FAILED',
      'CONFLICT_STATE',
    ]);
    expect(late.body.failure_reason).toContain('déjà enregistrée');
    expect(await settlementCount(s)).toBe(before);
  });

  it('référence : formes Unicode composée et décomposée, un seul virement', async () => {
    const id = await pending(s, 100, 'R\u00e9f-Unicode');
    const waiting = await pending(s, 100, 'Re\u0301f-Unicode');
    expect((await decide(s, s.admin2, id)).body.status).toBe('EXECUTED');
    const res = await requestSettlement(s, s.admin1, order(100, 'Re\u0301f-Unicode'));
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    const late = await decide(s, s.admin2, waiting);
    expect([late.body.status, late.body.failure_code]).toEqual(['FAILED', 'CONFLICT_STATE']);
  });

  it('forme : PSP sans compte, montant, référence, champ inconnu 422 ; rien créé', async () => {
    const before = await requests();
    const bodies: unknown[] = [
      { ...order(100), channel: 'OM' },
      { ...order(100), channel: "WAVE'--" },
      { ...order(100), channel: '../WAVE' },
      order(0),
      order(-1),
      order(1.5),
      { ...order(100), amount: '100' },
      order(100, ''),
      order(100, '   '),
      order(100, 'x'.repeat(201)),
      order(100, 'VIR\n1'),
      order(100, 'VIR\u200b1'),
      order(100, '\u00a0VIR1'),
      { ...order(100), ledger_id: s.ledger },
      { channel: 'WAVE', amount: 100 },
      [],
    ];
    for (const body of bodies) {
      const res = await requestSettlement(s, s.admin1, body);
      expect([JSON.stringify(body), res.status, res.body.code]).toEqual([
        JSON.stringify(body),
        422,
        'VALIDATION_FAILED',
      ]);
    }
    expect(await requests()).toBe(before);
  });

  it('grand livre inconnu ou hors événement : 404', async () => {
    for (const ledger of [randomUUID(), 'pas-un-uuid']) {
      expect((await requestSettlement(s, s.admin1, order(1), ledger)).status).toBe(404);
      expect((await listSettlements(s, s.admin1, '', ledger)).status).toBe(404);
    }
  });

  it('liste : champs du contrat, filtre, pagination, paramètres refusés', async () => {
    const all = await listSettlements(s, s.admin1, '?limit=200');
    expect(all.status).toBe(200);
    expect(contractViolations('PspSettlementPage', all.body)).toEqual([]);
    const data = all.body.data as Array<Record<string, unknown>>;
    expect(Object.keys(data[0]!).sort()).toEqual(
      [
        'amount',
        'approval_request_id',
        'bank_reference',
        'channel',
        'currency',
        'decided_at',
        'decided_by',
        'requested_at',
        'requested_by',
        'status',
        'transaction_id',
      ].sort(),
    );
    const executed = await listSettlements(s, s.admin1, '?status=EXECUTED&limit=200');
    expect(
      (executed.body.data as Array<{ transaction_id: string }>).every((d) => d.transaction_id),
    ).toBe(true);
    expect(executed.body.data).toHaveLength(await settlementCount(s));
    const seen: string[] = [];
    let cursor = '';
    for (;;) {
      const page = await listSettlements(s, s.admin1, `?limit=2${cursor}`);
      seen.push(
        ...(page.body.data as Array<{ approval_request_id: string }>).map(
          (d) => d.approval_request_id,
        ),
      );
      if (!page.body.has_more) break;
      cursor = `&cursor=${String(page.body.next_cursor)}`;
    }
    expect(seen).toEqual(data.map((d) => d.approval_request_id));
    expect((await listSettlements(s, s.admin1, '?limit=0')).status).toBe(400);
    expect((await listSettlements(s, s.admin1, '?status=NOPE')).status).toBe(422);
    expect((await listSettlements(s, s.admin1, '?cursor=abc')).status).toBe(422);
  });

  it('liste : bornée au grand livre visé, même prestataire', async () => {
    const other = await secondLedger(s);
    const here = await pending(s, 1);
    const asked = await requestSettlement(s, s.admin1, order(1), other);
    expect(asked.status).toBe(202);
    const there = String(asked.body.approval_request_id);
    const idsOf = async (ledger: string) => {
      const res = await listSettlements(s, s.admin1, '?limit=200', ledger);
      expect(res.status).toBe(200);
      return (res.body.data as Array<{ approval_request_id: string }>).map(
        (d) => d.approval_request_id,
      );
    };
    expect(await idsOf(other)).toEqual([there]);
    const first = await idsOf(s.ledger);
    expect(first).toContain(here);
    expect(first).not.toContain(there);
  });

  it('la liste /approval-requests ne montre aucune demande du prestataire', async () => {
    const id = await pending(s, 1);
    const res = await server(s).get('/v1/approval-requests?limit=200').set(bearer(s.admin2));
    expect(res.status).toBe(200);
    expect(res.text).not.toContain(id);
    expect(res.text).not.toContain('PSP_SETTLEMENT');
  });

  it('FR-011 : rapprochement avec le relevé de la banque et celui du PSP', async () => {
    const id = await pending(s, 2_500, 'VIR-RELEVE');
    const done = await decide(s, s.admin2, id);
    const tx = String(done.body.executed_tx_id);
    const accounts = await ownerRows<{ id: string; code: string }>(
      `SELECT id, code FROM account WHERE ledger_id = $1 AND code IN ('A-BANQUE', 'A-PSP-WAVE')`,
      [s.ledger],
    );
    for (const [code, source, amount] of [
      ['A-BANQUE', 'banque', 2_500],
      ['A-PSP-WAVE', 'wave', -2_500],
    ] as const) {
      const account = accounts.find((a) => a.code === code)!.id;
      const imported = await server(s)
        .post(
          `/v1/ledgers/${s.ledger}/accounts/${account}/statements` +
            `?source=${source}&statement_date=2026-12-31&closing_balance=0`,
        )
        .set(bearer(s.w.operatorAdminA))
        .set('Idempotency-Key', randomUUID())
        .set('Content-Type', 'text/csv')
        .send(`external_ref;value_date;amount;currency\r\nVIR-RELEVE;2026-12-24;${amount};XOF\r\n`);
      expect([code, imported.status]).toEqual([code, 201]);
      const [line] = await ownerRows<{ id: string }>(
        'SELECT id::text FROM external_statement_line WHERE account_id = $1',
        [account],
      );
      const matched = await server(s)
        .post(`/v1/statement-lines/${line!.id}/match`)
        .set(bearer(s.w.operatorAdminA))
        .set('Idempotency-Key', randomUUID())
        .send({ transaction_id: tx });
      expect([code, matched.status, matched.body.matched_transaction_id]).toEqual([code, 200, tx]);
    }
  });
});
