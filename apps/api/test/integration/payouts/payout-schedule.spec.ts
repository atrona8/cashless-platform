// Versement unique préparé par le système et validé par la plateforme (mission RS, lot WP15 ;
// FR-301 à FR-307 ; SPEC §11.4 ; ADR-397, ADR-413, ADR-418 ; ADR-411). Le travail planifié prépare,
// la plateforme valide (UNE personne : écart accepté OP-N378), saisit le résultat, une AUTRE
// personne le valide ou le refuse ; le prestataire lit seulement. Jours fermés, redevance liée,
// délai au contrat et au profil. Amorçage en base ; toute action passe par la route.
import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import type { Client } from 'pg';
import { AuditService } from '../../../src/audit/audit.service';
import { PayoutDueWorker } from '../../../src/processes/controls/payout-due.worker';
import { addPspAccount } from '../../support/conforming-ledger';
import { contractViolations } from '../../support/contract-schema';
import { APP_URL, connect, withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { send, type TerminalResponse } from '../../support/test-terminal';
import { startMaintenance, useMaintenanceEnv } from '../controls/ops-harness';
import { PlatformWorld, settleEvent } from '../platform-conversion/platform-fixtures';
import { withoutManualGuard } from '../../support/manual-entry';

jest.setTimeout(280_000);

const COUNTRY = 'SN';
/** Vide le calendrier sous la seule session du propriétaire, garde suspendue. */
async function purgeClosedDays(db: Client): Promise<void> {
  await db.query('SET session_replication_role = replica');
  await db.query('DELETE FROM closed_day');
  await db.query('SET session_replication_role = DEFAULT');
}

describe('versement unique : préparation, validation, résultat à deux (PLATFORM)', () => {
  let x: PlatformWorld;
  let maintenance: TestingModule;
  let restoreEnv: () => void;
  let ledger = '';
  let admin1: TestPerson;
  let admin2: TestPerson;
  let operator1: TestPerson;
  let operator2: TestPerson;
  let operatorB: TestPerson;
  let organizer: TestPerson;
  let fundSeq = 0;
  let payoutId = '';

  beforeAll(async () => {
    x = await PlatformWorld.create();
    ledger = x.p.ledgerId;
    const { w } = x;
    admin1 = w.platformAdmin;
    operator1 = w.operatorAdminA;
    organizer = w.organizerAdminA;
    await withOwner(async (db) => {
      admin2 = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      const operator = (operatorId: string) =>
        w.idp.createPerson(db, {
          operatorId,
          roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: operatorId }],
        });
      operator2 = await operator(w.ops.a);
      operatorB = await operator(w.ops.b);
      await purgeClosedDays(db);
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
    });
    await fund('L-OPE-CASSE', 700);
    await fund('L-PLT-REDEV', 118);
    await fund('A-BANQUE', -20_000);
    await settleEvent(w.ops.a, x.p.eventId, operator1.userId);
    restoreEnv = useMaintenanceEnv();
    maintenance = await startMaintenance();
  });
  afterAll(async () => {
    // Le jour passé posé plus bas ne se retire plus par la voie normale : nettoyage du
    // propriétaire.
    await withOwner(purgeClosedDays);
    await maintenance?.close();
    restoreEnv?.();
    await x.close();
  });

  /** Droit amorcé par un ajustement à deux personnes (négatif : débit). */
  async function fund(code: string, amount: number): Promise<void> {
    await withoutManualGuard(x.w.ops.a, async (db) => {
      await db.query(
        `SELECT post_transaction($1, 'ADJUSTMENT', $2, clock_timestamp(), 'BACKOFFICE',
           jsonb_build_array(
             jsonb_build_object('account_id', (SELECT id FROM account
                WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', $4::bigint),
             jsonb_build_object('account_id', (SELECT id FROM account
                WHERE ledger_id = $1 AND code = $3), 'amount', -$4::bigint)),
           NULL, NULL, $5, $6)`,
        [
          ledger,
          `test-fund:${fundSeq++}:${randomUUID()}`,
          code,
          amount,
          x.w.operatorAdminA.userId,
          x.w.organizerAdminA.userId,
        ],
      );
    });
  }

  const call = (
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    who: TestPerson,
    body?: unknown,
    key: string | null = method === 'GET' ? null : randomUUID(),
  ): Promise<TerminalResponse> =>
    send(
      {
        url: new URL(`${x.pw.sw.api.baseUrl}${path}`),
        method,
        headers: {
          authorization: `Bearer ${who.token}`,
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(key !== null ? { 'idempotency-key': key } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : '',
        cert: null,
        key: null,
      },
      x.pw.sw.api.tls.serverCaPem,
    );

  const list = (who: TestPerson, lg = ledger, query = '') =>
    call('GET', `/ledgers/${lg}/payouts${query}`, who);
  const one = async (who = admin1) => {
    const res = await list(who);
    expect(res.status).toBe(200);
    return (res.body.data as Array<Record<string, unknown>>).find((p) => p.payout_id === payoutId)!;
  };
  const post = (path: string, who: TestPerson, body?: unknown) =>
    call('POST', `/payouts/${payoutId}${path}`, who, body);
  const rows = () =>
    ownerRows<{ status: string; result_entry_no: number; result_kind: string | null }>(
      'SELECT status, result_entry_no, result_kind FROM payout WHERE id = $1',
      [payoutId],
    );
  const txCount = async (type: string) =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM journal_transaction WHERE ledger_id = $1 AND type = $2',
        [ledger, type],
      )
    )[0]!.n;
  const audits = (action: string, id = payoutId) =>
    ownerRows<{ actor_id: string; operator_id: string; t: string }>(
      `SELECT actor_id, operator_id, a::text AS t FROM audit_log a
        WHERE action = $1 AND object_id = $2`,
      [action, id],
    );

  it('FR-301 : le travail prépare le versement ; plateforme et prestataire le lisent', async () => {
    expect(await maintenance.get(PayoutDueWorker, { strict: false }).runOnce()).toBe(0);
    for (const who of [admin1, operator1]) {
      const res = await list(who, ledger, '?status=PREPARED');
      expect(res.status).toBe(200);
      const data = res.body.data as Array<Record<string, unknown>>;
      expect(data).toHaveLength(1);
      payoutId = String(data[0]!.payout_id);
      expect(data[0]).toMatchObject({
        status: 'PREPARED',
        amount: 700,
        beneficiary_party_id: x.w.ops.a,
        due_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        prepared_at: expect.any(String),
        approval_request_id: null,
        approved_by: null,
      });
    }
    expect(await txCount('PAYOUT_INITIATED')).toBe(0);
  });

  it('ADR-420 : préparé, approval_request_id et approved_by valent null', async () => {
    const payout = await one();
    expect(payout).toMatchObject({ approval_request_id: null, approved_by: null });
    expect(contractViolations('Payout', payout)).toEqual([]);
  });

  it('SPEC §11.4 : organisateur sans accès aux versements', async () => {
    for (const path of [
      `/ledgers/${ledger}/payouts`,
      `/ledgers/${ledger}/payout-entitlements`,
      `/ledgers/${ledger}/payout-batches/${randomUUID()}/export`,
      `/ledgers/${ledger}/operator-payout-justification?payout_id=${payoutId}`,
    ]) {
      const res = await call('GET', path, organizer);
      expect([path, res.status]).toEqual([path, 403]);
    }
    // Ni sur l'autre événement du même organisateur.
    expect((await list(organizer, x.w.ids.ledgerA)).status).toBe(403);
  });

  it('lecture : autre prestataire 404 ; grand livre inconnu 404', async () => {
    expect((await list(operatorB)).status).toBe(404);
    expect((await list(admin1, randomUUID())).status).toBe(404);
  });

  it('lot sur le versement unique : 409 PAYOUT_TRANSITION_REFUSED, rien d’écrit', async () => {
    const res = await call(
      'POST',
      `/ledgers/${ledger}/payout-batches/approval-requests`,
      operator1,
      {
        lines: [
          {
            beneficiary_party_id: x.w.ops.a,
            amount: 700,
            currency: 'XOF',
            method: 'WAVE',
            msisdn: '+221770000001',
          },
        ],
      },
    );
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PAYOUT_TRANSITION_REFUSED');
  });

  it('écritures : prestataire et organisateur 403, et rien ne bouge', async () => {
    const entry = { result_entry_no: 1 };
    for (const who of [operator1, operator2, operatorB, organizer]) {
      for (const [path, body] of [
        ['/validation', undefined],
        ['/block', { reason: 'Motif' }],
        ['/unblock', undefined],
        ['/result-validation', entry],
        ['/result/reject', { ...entry, reason: 'Motif' }],
      ] as const) {
        const res = await post(path, who, body);
        expect([path, res.status]).toEqual([path, 403]);
      }
      const confirm = await post('/confirm', who, {
        outcome: 'CONFIRMED',
        external_reference: 'X',
      });
      // Refus du serveur lui-même, avant celui de la base (ADR-397 : saisie par la plateforme).
      if (who === operator1) expect(confirm.body.detail).toContain('saisi par la plateforme');
      // Autre prestataire : 404 (versement invisible), jamais un effet.
      expect(confirm.status).toBe(who === operatorB ? 404 : 403);
    }
    expect((await rows())[0]).toMatchObject({ status: 'PREPARED', result_entry_no: 0 });
  });

  it('écritures de la plateforme : réauthentification récente exigée', async () => {
    const stale: TestPerson = {
      ...admin1,
      token: await x.w.idp.accessToken(admin1.subject, { auth_time: 1 }),
    };
    const key = randomUUID();
    for (const path of ['/validation', '/block', '/confirm']) {
      const res = await call('POST', `/payouts/${payoutId}${path}`, stale, { reason: 'M' }, key);
      expect([path, res.status, res.body.code]).toEqual([path, 401, 'REAUTH_REQUIRED']);
    }
    expect((await rows())[0]!.status).toBe('PREPARED');
  });

  it('bloquer (motif), débloquer ; états interdits 409 ; forme 422 ; inconnu 404', async () => {
    expect((await post('/block', admin1, {})).status).toBe(422);
    expect((await post('/block', admin1, { reason: 'x', extra: 1 })).status).toBe(422);
    const blocked = await post('/block', admin1, { reason: 'Contrôle du justificatif' });
    expect(blocked.status).toBe(200);
    expect(blocked.body).toMatchObject({
      status: 'BLOCKED',
      blocked_reason: 'Contrôle du justificatif',
    });
    const refused = await post('/validation', admin1);
    expect([refused.status, refused.body.code]).toEqual([409, 'PAYOUT_TRANSITION_REFUSED']);
    const unblocked = await post('/unblock', admin2);
    expect(unblocked.body.status).toBe('PREPARED');
    expect(unblocked.body).not.toHaveProperty('blocked_reason');
    expect((await post('/unblock', admin2)).status).toBe(409);
    expect((await call('POST', `/payouts/${randomUUID()}/validation`, admin1)).status).toBe(404);
    const [audit] = await audits('PAYOUT_BLOCKED');
    expect(audit).toMatchObject({ actor_id: admin1.userId, operator_id: x.w.ops.a });
    expect(audit!.t).not.toContain('Contrôle du justificatif');
    expect(await audits('PAYOUT_UNBLOCKED')).toHaveLength(1);
  });

  it('OP-N237 : la plateforme lit le justificatif ; autre prestataire 404', async () => {
    const path = (lg: string) =>
      `/ledgers/${lg}/operator-payout-justification?payout_id=${payoutId}`;
    for (const who of [admin1, operator1]) {
      const res = await call('GET', path(ledger), who);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(700);
      expect(contractViolations('OperatorPayoutJustification', res.body)).toEqual([]);
    }
    expect((await call('GET', path(ledger), operatorB)).status).toBe(404);
    expect(
      (
        await call(
          'GET',
          `/ledgers/${ledger}/operator-payout-justification?payout_id=${randomUUID()}`,
          admin1,
        )
      ).status,
    ).toBe(404);
  });

  const views = () =>
    ownerRows<{
      actor_id: string;
      operator_id: string;
      object_type: string;
      object_id: string;
      after: unknown;
    }>(
      `SELECT actor_id, operator_id, object_type, object_id::text, a.after FROM audit_log a
        WHERE action = 'PAYOUT_VIEWED' AND operator_id = $1 ORDER BY seq`,
      [x.w.ops.a],
    );

  it('ADR-420 : chaque lecture de la plateforme laisse une ligne au journal', async () => {
    const before = (await views()).length;
    expect((await list(operator1)).status).toBe(200);
    const path = `/ledgers/${ledger}/operator-payout-justification?payout_id=${payoutId}`;
    expect((await call('GET', path, operator1)).status).toBe(200);
    expect(await views()).toHaveLength(before);
    expect((await list(admin1)).status).toBe(200);
    expect((await call('GET', path, admin2)).status).toBe(200);
    const added = (await views()).slice(before);
    expect(added).toMatchObject([
      { actor_id: admin1.userId, object_type: 'ledger', object_id: ledger },
      { actor_id: admin2.userId, object_type: 'payout', object_id: payoutId },
    ]);
    // Le grand livre seulement : ni montant ni destination.
    for (const line of added) expect(line.after).toEqual({ ledger_id: ledger });
  });

  it('ADR-420 : si le journal échoue, la lecture de la plateforme échoue', async () => {
    const path = `/ledgers/${ledger}/operator-payout-justification?payout_id=${payoutId}`;
    for (const target of [`/ledgers/${ledger}/payouts`, path]) {
      const spy = jest
        .spyOn(AuditService.prototype, 'record')
        .mockRejectedValueOnce(new Error('journal indisponible'));
      const res = await call('GET', target, admin1);
      spy.mockRestore();
      expect([res.status, res.body.data, res.body.lines]).toEqual([500, undefined, undefined]);
    }
  });

  it('ADR-448 : la clé de validation n’est pas prise par une vente sous cashless_app', async () => {
    const db = await connect(APP_URL);
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
      await expect(
        db.query(
          `SELECT post_transaction($1, 'PURCHASE', $2, clock_timestamp(), 'ONLINE',
             jsonb_build_array(
               jsonb_build_object('account_id', (SELECT id FROM account
                  WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', 1),
               jsonb_build_object('account_id', (SELECT id FROM account
                  WHERE ledger_id = $1 AND code = 'L-OPE-CASSE'), 'amount', -1)))`,
          [ledger, `payout:${payoutId}:validate`],
        ),
      ).rejects.toMatchObject({ code: 'CL001' });
    } finally {
      await db.end();
    }
  });

  it('OP-N378 : une personne valide ; PAYOUT_INITIATED écrit une fois', async () => {
    const res = await post('/validation', admin1);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'INITIATED', approved_by: admin1.userId });
    expect(res.body).not.toHaveProperty('result_entry_no');
    expect(await txCount('PAYOUT_INITIATED')).toBe(1);
    expect((await post('/validation', admin2)).status).toBe(409);
    expect(await audits('PAYOUT_VALIDATED')).toHaveLength(1);
  });

  it('saisie sans écriture au grand livre ; refus (motif, saisie lue) ; ressaisie', async () => {
    expect((await post('/result-validation', admin2, { result_entry_no: 1 })).status).toBe(409);
    const entered = await post('/confirm', admin1, {
      outcome: 'CONFIRMED',
      external_reference: 'VIR-FAUX',
    });
    expect(entered.status).toBe(200);
    expect(entered.body).toMatchObject({
      status: 'INITIATED',
      external_reference: 'VIR-FAUX',
      result_entry_no: 1,
      confirmed_by: null,
    });
    expect(await txCount('PAYOUT_CONFIRMED')).toBe(0);
    expect((await post('/result/reject', admin2, { result_entry_no: 1 })).status).toBe(422);
    expect((await post('/result/reject', admin2, { reason: 'Mauvaise' })).status).toBe(422);
    const other = await post('/result/reject', admin2, { result_entry_no: 2, reason: 'Mauvaise' });
    expect([other.status, other.body.code]).toEqual([409, 'PAYOUT_TRANSITION_REFUSED']);
    const rejected = await post('/result/reject', admin2, {
      result_entry_no: 1,
      reason: 'Référence fausse',
    });
    expect(rejected.status).toBe(200);
    expect(rejected.body).toMatchObject({ status: 'INITIATED', external_reference: null });
    // Journal écrit par la base, une seule fois.
    expect(await audits('PAYOUT_RESULT_REJECTED')).toHaveLength(1);
    // SPEC §13.3 : adresse de la personne et identifiant de sa requête, pas une constante.
    expect(
      await ownerRows(
        `SELECT origin, request_id FROM audit_log
          WHERE action = 'PAYOUT_RESULT_REJECTED' AND object_id = $1`,
        [payoutId],
      ),
    ).toEqual([
      { origin: expect.stringMatching(/127\.0\.0\.1$|^::1$/), request_id: expect.any(String) },
    ]);
    const again = await post('/confirm', admin2, {
      outcome: 'CONFIRMED',
      external_reference: 'VIR-2',
    });
    expect(again.body.result_entry_no).toBe(2);
    const entries = await audits('PAYOUT_RESULT_ENTERED');
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.t).join('')).not.toContain('VIR-');
  });

  it('CL099 : qui a saisi ne valide pas ; la saisie validée est la saisie lue', async () => {
    const same = await post('/result-validation', admin2, { result_entry_no: 2 });
    expect([same.status, same.body.code]).toEqual([409, 'PAYOUT_SAME_PERSON']);
    for (const body of [{}, { result_entry_no: 0 }, { result_entry_no: '2' }])
      expect((await post('/result-validation', admin1, body)).status).toBe(422);
    const stale = await post('/result-validation', admin1, { result_entry_no: 1 });
    expect([stale.status, stale.body.code]).toEqual([409, 'PAYOUT_TRANSITION_REFUSED']);
    expect(await txCount('PAYOUT_CONFIRMED')).toBe(0);
    const res = await post('/result-validation', admin1, { result_entry_no: 2 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'CONFIRMED',
      external_reference: 'VIR-2',
      confirmed_by: admin1.userId,
    });
    expect(await txCount('PAYOUT_CONFIRMED')).toBe(1);
    expect(await audits('PAYOUT_CONFIRMED')).toHaveLength(1);
  });

  describe('redevance liée à son versement (ADR-413, ADR-418)', () => {
    let royaltyPayout = '';
    let lineId = '';

    it('PLATFORM : demande à deux ; résultat saisi et validé par la plateforme', async () => {
      const asked = await call(
        'POST',
        `/ledgers/${ledger}/payout-batches/approval-requests`,
        operator1,
        {
          lines: [
            {
              beneficiary_party_id: x.p.platformPartyId,
              amount: 118,
              currency: 'XOF',
              method: 'WAVE',
              msisdn: '+221770000001',
            },
          ],
        },
      );
      expect(asked.status).toBe(202);
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
        await addPspAccount(db, ledger, 'WAVE');
      });
      await fund('A-PSP-WAVE', -1_000);
      const approved = await call(
        'POST',
        `/approval-requests/${String(asked.body.approval_request_id)}/approve`,
        operator2,
        {},
      );
      expect(approved.body.status).toBe('EXECUTED');
      royaltyPayout = (
        await ownerRows<{ id: string }>('SELECT id FROM payout WHERE approval_request_id = $1', [
          asked.body.approval_request_id,
        ])
      )[0]!.id;
      const path = `/payouts/${royaltyPayout}`;
      const entered = await call('POST', `${path}/confirm`, admin1, {
        outcome: 'CONFIRMED',
        external_reference: 'RED-1',
      });
      expect(entered.status).toBe(200);
      const validated = await call('POST', `${path}/result-validation`, admin2, {
        result_entry_no: 1,
      });
      expect(validated.body.status).toBe('CONFIRMED');
    });

    it('sans payout_id ou avec un versement non lié : 409 ; avec le bon : PAID', async () => {
      lineId = randomUUID();
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
        await db.query(
          `INSERT INTO royalty_line (id, operator_id, event_id, event_name, operator_name, currency,
                                     amount_ttc, amount_ht, amount_tax, status)
           VALUES ($1, $2, $3, 'Événement plateforme', 'Prestataire', 'XOF', 118, 100, 18,
                   'TO_PAY')`,
          [lineId, x.w.ops.a, x.p.eventId],
        );
      });
      const pay = (body: Record<string, unknown>) =>
        call('POST', `/royalty-lines/${lineId}/confirm-payment`, operator1, {
          paid_on: '2026-12-01',
          reference: 'RED-1',
          ...body,
        });
      for (const body of [{}, { payout_id: payoutId }, { payout_id: randomUUID() }]) {
        const res = await pay(body);
        expect([res.status, res.body.code]).toEqual([409, 'ROYALTY_PAYOUT_MISMATCH']);
      }
      expect((await pay({ payout_id: 'nope' })).status).toBe(422);
      const paid = await pay({ payout_id: royaltyPayout });
      expect(paid.status).toBe(200);
      expect(paid.body.status).toBe('PAID');
    });
  });

  it('confirmer un versement inconnu : la plateforme ne reçoit aucun prestataire (403)', async () => {
    const res = await call('POST', `/payouts/${randomUUID()}/confirm`, admin1, {
      outcome: 'CONFIRMED',
      external_reference: 'X',
    });
    expect(res.status).toBe(403);
  });

  it('jours fermés du prestataire : les siens seulement ; jour verrouillé 409', async () => {
    const add = (who: TestPerson, label: string, on_date: string) =>
      call('POST', '/platform/closed-days', who, {
        country_code: COUNTRY,
        kind: 'DATED',
        on_date,
        label,
      });
    const year = new Date().getUTCFullYear() + 1;
    const country = await add(admin1, 'Pays', `${year}-03-01`);
    const own = await add(operator1, 'Maison', `${year}-03-02`);
    expect([country.status, own.status]).toEqual([201, 201]);
    expect(country.body.operator_id).toBeNull();
    expect(own.body.operator_id).toBe(x.w.ops.a);
    const labels = async (who: TestPerson) => {
      const path = `/platform/closed-days?country_code=${COUNTRY}&year=${year}`;
      const { body } = await call('GET', path, who);
      return (body.data as Array<{ label: string }>).map((d) => d.label);
    };
    const idOf = (res: TerminalResponse) => String(res.body.closed_day_id);
    expect(await labels(operator1)).toEqual(['Pays', 'Maison']);
    expect(await labels(admin1)).toEqual(['Pays']);
    expect(await labels(operatorB)).toEqual(['Pays']);
    const remove = (who: TestPerson, id: string) =>
      call('DELETE', `/platform/closed-days/${id}`, who);
    expect((await remove(operatorB, idOf(own))).status).toBe(404);
    expect((await remove(operator1, idOf(country))).status).toBe(404);
    expect((await remove(admin1, idOf(own))).status).toBe(404);
    expect((await add(organizer, 'Non', `${year}-03-03`)).status).toBe(403);
    const past = await add(operator1, 'Passé', '2026-01-05');
    const locked = await remove(operator1, idOf(past));
    expect([locked.status, locked.body.code]).toEqual([409, 'CLOSED_DAY_LOCKED']);
    expect((await remove(operator1, idOf(own))).status).toBe(204);
    const audit = await audits('CLOSED_DAY_ADDED', idOf(own));
    expect(audit[0]!.operator_id).toBe(x.w.ops.a);
  });

  describe('compte légal (ADR-420)', () => {
    const legalLine = (amount: number, extra: Record<string, unknown> = {}) => ({
      beneficiary_kind: 'LEGAL',
      amount,
      currency: 'XOF',
      method: 'WAVE',
      msisdn: '+221770000009',
      ...extra,
    });
    const ask = (lines: unknown[], lg = ledger, who = operator1) =>
      call('POST', `/ledgers/${lg}/payout-batches/approval-requests`, who, { lines });
    const approve = (id: string, who = operator2) =>
      call('POST', `/approval-requests/${id}/approve`, who, {});
    const operatorRight = async () =>
      (
        (await call('GET', `/ledgers/${ledger}/payout-entitlements`, operator1)).body.data as Array<
          Record<string, unknown>
        >
      ).find((r) => r.party_kind === 'OPERATOR');

    beforeAll(async () => {
      // Le compte légal n'est ouvert que si le profil y envoie la casse : amorçage.
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.w.ops.a]);
        await db.query(
          `INSERT INTO account (operator_id, ledger_id, code, family, purpose, normal_side,
                                allow_negative)
           SELECT $1, $2, 'L-LEGAL-CASSE', 'CLAIM', 'LEGAL_BREAKAGE', 'C', false
            WHERE NOT EXISTS (SELECT 1 FROM account
              WHERE ledger_id = $2 AND code = 'L-LEGAL-CASSE')`,
          [x.w.ops.a, ledger],
        );
      });
      await fund('L-LEGAL-CASSE', 90);
      await withOwner(async (db) => {
        await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
        try {
          await db.query(`UPDATE event SET status = 'CLOSED' WHERE id = $1`, [x.p.eventId]);
        } finally {
          await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
        }
        await db.query(`UPDATE ledger SET status = 'CLOSING' WHERE id = $1`, [ledger]);
      });
    });

    it('formes refusées (422), organisateur refusé (403), plus que le solde refusé (409)', async () => {
      for (const line of [
        legalLine(90, { beneficiary_party_id: x.w.ops.a }),
        legalLine(90, { beneficiary_kind: 'PLATFORM' }),
        { ...legalLine(90), beneficiary_kind: undefined },
      ])
        expect((await ask([line])).status).toBe(422);
      expect((await ask([legalLine(1)], ledger, organizer)).status).toBe(403);
      const over = await ask([legalLine(91)]);
      expect([over.status, over.body.code]).toEqual([409, 'PAYOUT_EXCEEDS_ENTITLEMENT']);
    });

    it('CLOSED et CLOSING : deux personnes, bénéficiaire null, réglé', async () => {
      // Lot mêlé avec la redevance : aucun des deux n'a de justificatif (lignes de l'émetteur).
      await fund('L-PLT-REDEV', 10);
      const royalty = {
        beneficiary_party_id: x.p.platformPartyId,
        amount: 10,
        currency: 'XOF',
        method: 'WAVE',
        msisdn: '+221770000001',
      };
      const right = await operatorRight();
      const asked = await ask([legalLine(90), royalty]);
      expect(asked.status).toBe(202);
      const batch = String(asked.body.approval_request_id);
      const self = await approve(batch, operator1);
      expect([self.status, self.body.code]).toEqual([409, 'APPROVAL_INVALID']);
      const approved = await approve(batch);
      expect(approved.body.status).toBe('EXECUTED');
      const res = await list(operator1, ledger, `?approval_request_id=${batch}`);
      const data = res.body.data as Array<Record<string, unknown>>;
      expect(data).toHaveLength(2);
      const legal = data.find((p) => p.beneficiary_party_id === null);
      expect(legal).toMatchObject({ beneficiary_party_id: null, amount: 90, status: 'INITIATED' });
      expect(contractViolations('Payout', legal!)).toEqual([]);
      expect(JSON.stringify(res.body)).not.toContain('770000009');
      // Le versement du compte légal n'est pas un versement du prestataire.
      expect(await operatorRight()).toEqual(right);
      const id = String(legal!.payout_id);
      const justification = `/ledgers/${ledger}/operator-payout-justification?payout_id=${id}`;
      for (const who of [operator1, admin1])
        expect((await call('GET', justification, who)).status).toBe(404);
      const csv = await call('GET', `/ledgers/${ledger}/payout-batches/${batch}/export`, operator1);
      expect(csv.text).toContain('Compte légal,WAVE,221770000009,90,XOF');
      const entered = await call('POST', `/payouts/${id}/confirm`, admin1, {
        outcome: 'CONFIRMED',
        external_reference: 'LEGAL-1',
      });
      expect(entered.status).toBe(200);
      const done = await call('POST', `/payouts/${id}/result-validation`, admin2, {
        result_entry_no: 1,
      });
      expect(done.body).toMatchObject({ status: 'CONFIRMED', beneficiary_party_id: null });
    });

    it('le solde est relu à l’exécution : la demande échoue, rien d’écrit', async () => {
      await fund('L-LEGAL-CASSE', 40);
      const asked = await ask([legalLine(40)]);
      expect(asked.status).toBe(202);
      await fund('L-LEGAL-CASSE', -1);
      const approved = await approve(String(asked.body.approval_request_id));
      expect(approved.body.status).toBe('FAILED');
      expect(
        await ownerRows('SELECT 1 FROM payout WHERE approval_request_id = $1', [
          asked.body.approval_request_id,
        ]),
      ).toHaveLength(0);
    });
  });

  it('délai au contrat et défauts du profil : écriture, lecture, borne', async () => {
    const profile = (country: string, extra: Record<string, unknown>) =>
      call('POST', '/jurisdiction-profiles', admin1, {
        country_code: country,
        // Jour de la création : une version ne prend pas effet avant (SPEC §4.1).
        valid_from: new Date().toISOString().slice(0, 10),
        ...extra,
      });
    // Un profil ne se supprime pas : deux codes pays encore libres sur cette base.
    const used = (
      await ownerRows<{ c: string }>('SELECT DISTINCT country_code AS c FROM jurisdiction_profile')
    ).map((r) => r.c.trim());
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const [first, second, third] = letters
      .flatMap((head) => letters.map((tail) => `${head}${tail}`))
      .filter((code) => !used.includes(code));
    const plain = await profile(first!, {});
    expect(plain.status).toBe(201);
    expect(plain.body).toMatchObject({
      default_payout_delay: 3,
      default_payout_day_type: 'BUSINESS',
      payout_delay_max: 30,
    });
    const set = await profile(second!, {
      default_payout_delay: 5,
      default_payout_day_type: 'CALENDAR',
      payout_delay_max: 10,
    });
    expect(set.body).toMatchObject({
      default_payout_delay: 5,
      default_payout_day_type: 'CALENDAR',
      payout_delay_max: 10,
    });
    expect(contractViolations('JurisdictionProfile', set.body)).toEqual([]);
    expect((await profile(third!, { default_payout_delay: 31 })).status).toBe(422);

    const organizerId = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur délai', 'SN')`,
        [organizerId, x.w.ops.a],
      );
    });
    const contract = (extra: Record<string, unknown>) =>
      call('POST', `/operators/${x.w.ops.a}/organizers/${organizerId}/contracts`, operator1, {
        valid_from: '2026-01-01T00:00:00Z',
        offline_loss_bearer: 'OPERATOR',
        cash_diff_bearer: 'OPERATOR',
        breakage_organizer_bps: 5000,
        ...extra,
      });
    expect((await contract({ payout_delay: 31 })).status).toBe(422);
    expect((await contract({ payout_day_type: 'LUNDI' })).status).toBe(400);
    const created = await contract({ payout_delay: 30, payout_day_type: 'CALENDAR' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ payout_delay: 30, payout_day_type: 'CALENDAR' });
    expect(contractViolations('Contract', created.body)).toEqual([]);
  });
});
