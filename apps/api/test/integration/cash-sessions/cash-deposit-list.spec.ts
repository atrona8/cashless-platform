// Intégration (mission 14k, WP04 ; ADR-330) : `listCashDeposits` (GET /ledgers/{ledger_id}/cash-deposits).
// OPERATOR_ADMIN de son prestataire, ORGANIZER_ADMIN de l'organisateur de l'événement du grand livre, aucun autre rôle ;
// autre prestataire ou autre organisateur : 404 ; aucune clé hors du schéma `CashDeposit` ; lecture seule.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { toCashDeposit } from '../../../src/cash-sessions/cash-deposit-list.service';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const KEYS = [
  'approval_request_id',
  'status',
  'amount',
  'currency',
  'bank_reference',
  'requested_by',
  'requested_at',
  'decided_by',
  'decided_at',
  'transaction_id',
].sort();

describe('liste des dépôts en banque (GET /ledgers/{ledger_id}/cash-deposits)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let operatorAdminB: TestPerson;
  let organizerAdminB: TestPerson;
  let orgAdmin2: TestPerson;
  let ledger2 = '';
  let ledgerB = '';
  const made: Record<string, string> = {};
  const get = (p: TestPerson | null, ledger: string, query = '') => {
    const req = request(app.getHttpServer()).get(`/v1/ledgers/${ledger}/cash-deposits${query}`);
    return p ? req.set({ Authorization: `Bearer ${p.token}` }) : req;
  };

  async function deposit(
    operatorId: string,
    ledgerId: string,
    status: 'PENDING' | 'REJECTED',
    amount: number,
    reference: string,
    action = 'CASH_DEPOSIT',
  ): Promise<string> {
    return withOwner(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
         VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id`,
        [
          operatorId,
          action,
          ledgerId,
          JSON.stringify({ ledger_id: ledgerId, amount, bank_reference: reference }),
          randomUUID(),
        ],
      );
      if (status === 'REJECTED')
        await db.query(
          `UPDATE approval_request SET status = 'REJECTED', decided_by = $2, decided_at = clock_timestamp() WHERE id = $1`,
          [rows[0]!.id, randomUUID()],
        );
      return rows[0]!.id;
    });
  }

  beforeAll(async () => {
    w = await createMediaWorld();
    const organizer2 = randomUUID();
    await withOwner(async (db) => {
      const profile = (
        await db.query<{ jurisdiction_id: string }>(
          'SELECT jurisdiction_id FROM event WHERE id = $1',
          [w.ids.eventA],
        )
      ).rows[0]!.jurisdiction_id;
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      organizerAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [organizer2, w.ops.a],
      );
      const open = async (operatorId: string, organizerId: string) => {
        const eventId = randomUUID();
        await db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES ($1, $2, $3, 'Événement', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
          [eventId, operatorId, organizerId, profile],
        );
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
        return (
          await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [eventId])
        ).rows[0]!.ledger;
      };
      ledger2 = await open(w.ops.a, organizer2);
      ledgerB = await open(w.ops.b, w.ids.organizerB);
      orgAdmin2 = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer2 }],
      });
    });
    made.p1 = await deposit(w.ops.a, w.ids.ledgerA, 'PENDING', 5_000, 'BORD-1');
    made.r1 = await deposit(w.ops.a, w.ids.ledgerA, 'REJECTED', 7_000, 'BORD-2');
    made.p2 = await deposit(w.ops.a, w.ids.ledgerA, 'PENDING', 9_000, 'BORD-3');
    made.other = await deposit(w.ops.a, ledger2, 'PENDING', 1_000, 'BORD-AUTRE');
    // Demande d'une autre action sur le même grand livre : jamais listée.
    made.kyc = await deposit(w.ops.a, w.ids.ledgerA, 'PENDING', 1, 'NON', 'KYC_REVOCATION');
    made.b = await deposit(w.ops.b, ledgerB, 'PENDING', 4_000, 'BORD-B');
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  const ids = (body: { data: { approval_request_id: string }[] }) =>
    body.data.map((d) => d.approval_request_id);

  it('OPERATOR_ADMIN et ORGANIZER_ADMIN : dépôts CASH_DEPOSIT du grand livre, aucune clé hors schéma', async () => {
    for (const who of [w.operatorAdminA, w.organizerAdminA]) {
      const res = await get(who, w.ids.ledgerA);
      expect(res.status).toBe(200);
      expect(ids(res.body).sort()).toEqual([made.p1, made.r1, made.p2].sort());
      for (const d of res.body.data) expect(Object.keys(d).sort()).toEqual(KEYS);
      expect(contractViolations('CashDepositPage', res.body)).toEqual([]);
      const first = res.body.data.find(
        (d: { approval_request_id: string }) => d.approval_request_id === made.r1,
      );
      expect(first).toMatchObject({
        status: 'REJECTED',
        amount: 7_000,
        currency: 'XOF',
        bank_reference: 'BORD-2',
        transaction_id: null,
      });
      expect(first.decided_by).toEqual(expect.any(String));
    }
    const dates = (await get(w.operatorAdminA, w.ids.ledgerA)).body.data.map(
      (d: { requested_at: string }) => d.requested_at,
    );
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('la transaction produite (demande exécutée) est rendue ; aucune colonne hors schéma n est copiée', () => {
    const tx = randomUUID();
    const item = toCashDeposit({
      id: randomUUID(),
      status: 'EXECUTED',
      amount: '12000',
      bank_reference: 'X',
      currency: 'XOF ',
      requested_by: randomUUID(),
      requested_at: new Date(),
      requested_cursor: '',
      decided_by: randomUUID(),
      decided_at: new Date(),
      executed_tx_id: tx,
    });
    expect(item.transaction_id).toBe(tx);
    expect(item.amount).toBe(12_000);
    expect(item.currency).toBe('XOF');
    expect(Object.keys(item).sort()).toEqual(KEYS);
  });

  it('grand livre hors portée : autre organisateur, autre prestataire, inconnu, pas un uuid : 404', async () => {
    expect((await get(w.organizerAdminA, ledger2)).status).toBe(404);
    expect((await get(orgAdmin2, w.ids.ledgerA)).status).toBe(404);
    expect((await get(w.operatorAdminA, ledgerB)).status).toBe(404);
    expect((await get(operatorAdminB, w.ids.ledgerA)).status).toBe(404);
    expect((await get(organizerAdminB, w.ids.ledgerA)).status).toBe(404);
    expect((await get(w.operatorAdminA, randomUUID())).status).toBe(404);
    expect((await get(w.operatorAdminA, 'pas-un-uuid')).status).toBe(404);
    const text = JSON.stringify((await get(operatorAdminB, ledgerB)).body);
    for (const id of [made.p1, made.r1, made.p2, made.other]) expect(text).not.toContain(id);
    expect((await get(orgAdmin2, ledger2)).body.data).toHaveLength(1);
  });

  it('refus : superviseur, caissier, administrateur de la plateforme (403), anonyme (401)', async () => {
    for (const p of [w.supervisorA, w.cashierA, w.platformAdmin])
      expect((await get(p, w.ids.ledgerA)).status).toBe(403);
    expect((await get(null, w.ids.ledgerA)).status).toBe(401);
  });

  it('filtre status, pagination par curseur, curseur ou filtre invalide', async () => {
    const pending = await get(w.operatorAdminA, w.ids.ledgerA, '?status=PENDING');
    expect(ids(pending.body).sort()).toEqual([made.p1, made.p2].sort());
    const seen: string[] = [];
    let cursor = '';
    for (let page = 0; page < 10; page++) {
      const res = await get(w.operatorAdminA, w.ids.ledgerA, `?limit=1${cursor}`);
      expect(res.status).toBe(200);
      seen.push(...ids(res.body));
      if (!res.body.has_more) break;
      cursor = `&cursor=${encodeURIComponent(res.body.next_cursor)}`;
    }
    expect(seen.sort()).toEqual([made.p1, made.r1, made.p2].sort());
    expect((await get(w.operatorAdminA, w.ids.ledgerA, '?cursor=%%%')).status).toBe(422);
    expect((await get(w.operatorAdminA, w.ids.ledgerA, '?status=AUTRE')).status).toBe(422);
    // Dates que JavaScript lit et que la base refuse : 422, jamais 500.
    for (const t of ['1', '2026', '2026-02-30 10:00:00+00', '2026-12-22 25:00:00+00']) {
      const c = Buffer.from(JSON.stringify({ t, i: randomUUID() })).toString('base64url');
      expect([t, (await get(w.operatorAdminA, w.ids.ledgerA, `?cursor=${c}`)).status]).toEqual([
        t,
        422,
      ]);
    }
  });

  it('lecture seule : aucune ligne d audit ni demande de plus', async () => {
    const count = () =>
      ownerRows<{ n: string }>(
        `SELECT (SELECT count(*) FROM audit_log WHERE operator_id = $1)::text || '/' ||
                (SELECT count(*) FROM approval_request WHERE operator_id = $1)::text AS n`,
        [w.ops.a],
      );
    const before = await count();
    await get(w.operatorAdminA, w.ids.ledgerA);
    expect(await count()).toEqual(before);
  });
});
