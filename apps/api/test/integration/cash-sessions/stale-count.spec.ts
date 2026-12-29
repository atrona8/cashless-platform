// Fermeture refusée sur un comptage périmé (mission RS, WP19 ; ADR-421) : une opération qui touche la
// session après son dernier comptage (espèces, moyen « Autre », contre-passation, caution) fait
// refuser la fermeture, sans montant ; un recomptage la permet.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TenantTx, type TxClient } from '../../../src/db/tenant-tx';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import type { LedgerCommand } from '../../../src/ledger/types';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import { createTestDevice, FAKE_DEVICE_MARKER, type TestDevice } from '../../support/fake-device';
import { openCashSession, ownerRows as rows, tapBody } from '../../support/media-fixtures';

jest.setTimeout(300_000);

describe('comptage périmé', () => {
  let c: CashWorld;
  beforeAll(async () => {
    c = await createCashWorld({ eventStaff: true });
    // Écoute une fois pour toutes : sans cela, supertest ferme le serveur à la fin d'une requête
    // pendant qu'une autre, simultanée, en lit l'adresse.
    await c.app.listen(0);
  });
  afterAll(async () => {
    await c?.close();
  });

  const http = () => request(c.app.getHttpServer());

  /** Terminal neuf et sa session ouverte par le caissier. */
  async function desk() {
    return withOwner(async (db) => {
      const device = await createTestDevice(db, {
        operatorId: c.w.ops.a,
        eventId: c.w.ids.eventA,
        kind: 'TOPUP',
      });
      const { sessionId } = await openCashSession(db, {
        operatorId: c.w.ops.a,
        deviceId: device.deviceId,
        userId: c.w.cashierA.userId,
      });
      return { device, sessionId };
    });
  }
  type Desk = { device: TestDevice; sessionId: string };

  const staff = async (d: Desk) =>
    `Bearer ${await c.w.idp.staffToken(c.w.cashierA, d.device.deviceId)}`;
  const count = async (d: Desk, amount: number, others: object[] = []) =>
    http()
      .post(`/v1/cash-sessions/${d.sessionId}/counts`)
      .set(d.device.headers)
      .set(FAKE_DEVICE_MARKER)
      .set('X-Staff-Authorization', await staff(d))
      .set('Idempotency-Key', c.seqKey(d.device))
      .send({
        counted_amount: amount,
        counted_at: new Date().toISOString(),
        ...(others.length ? { other_totals: others } : {}),
      });
  const close = async (d: Desk) =>
    http()
      .post(`/v1/cash-sessions/${d.sessionId}/close`)
      .set('Authorization', `Bearer ${await c.w.idp.accessToken(c.w.supervisorA.subject)}`)
      .set('Idempotency-Key', randomUUID())
      .send({});
  const media = async () => {
    const m = await c.fresh(c.batches.plain);
    expect((await c.activate(m)).status).toBe(201);
    return m;
  };
  const sell = async (d: Desk, amount: number, method: 'CASH' | 'OTHER' = 'CASH') => {
    const m = await media();
    const body = method === 'CASH' ? c.topupBody(m, amount) : c.otherBody(m, amount);
    return c.topup(body, { device: d.device });
  };
  const sold = async (d: Desk, amount: number, method: 'CASH' | 'OTHER' = 'CASH') => {
    const res = await sell(d, amount, method);
    expect(res.status).toBe(201);
    return String(res.body.transaction_id);
  };
  const reverseIn = (client: TxClient, txId: string) =>
    c.app.get(LedgerEngineService, { strict: false }).execute(client, {
      type: 'REVERSAL',
      source: 'BACKOFFICE',
      idempotencyKey: `test-adr421:${randomUUID()}`,
      occurredAt: new Date(),
      ledgerId: c.w.ids.ledgerA,
      eventId: c.w.ids.eventA,
      currency: 'XOF',
      createdBy: c.w.supervisorA.userId,
      approvedBy: c.w.operatorAdminA.userId,
      reversesId: txId,
      payload: {},
    } as LedgerCommand);
  const reverse = (txId: string) =>
    c.app.get(TenantTx, { strict: false }).run(c.w.ops.a, (client) => reverseIn(client, txId));
  /** Commande de recharge en espèces sur la caisse de la session, pour une transaction tenue. */
  const cashTopup = async (d: Desk, amount: bigint): Promise<LedgerCommand> => {
    const m = await media();
    const [ids] = await rows<{ code: string; wallet_id: string }>(
      `SELECT a.code, m.wallet_id FROM cash_session s
         JOIN account a ON a.id = s.cash_account_id, media m
        WHERE s.cash_session_id = $1 AND m.id = $2`,
      [d.sessionId, m.id],
    );
    return {
      type: 'TOPUP_CASH',
      source: 'ONLINE',
      idempotencyKey: `test-adr421:${randomUUID()}`,
      occurredAt: new Date(),
      ledgerId: c.w.ids.ledgerA,
      eventId: c.w.ids.eventA,
      currency: 'XOF',
      payload: { walletId: ids!.wallet_id, cashDesk: ids!.code.replace('A-CAISSE-', ''), amount },
    } as LedgerCommand;
  };
  /** Attend qu'une session de l'API soit bloquée sur un verrou dans `statement`. */
  const waitingFor = async (statement: string) => {
    for (let n = 0; n < 200; n += 1) {
      const [found] = await rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE usename = 'cashless_app' AND datname = current_database()
            AND wait_event_type = 'Lock' AND position($1 in query) > 0`,
        [statement],
      );
      if (found!.n > 0) return;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(`rien n’attend dans ${statement}`);
  };
  const state = async (d: Desk) =>
    (
      await rows<{ status: string; counts: number }>(
        `SELECT s.status, (SELECT count(*) FROM cash_session_count c
                            WHERE c.cash_session_id = s.cash_session_id)::int AS counts
           FROM cash_session s WHERE s.cash_session_id = $1`,
        [d.sessionId],
      )
    )[0]!;
  /** 409 sans montant, session restée ouverte. */
  const stale = async (d: Desk) => {
    const res = await close(d);
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(res.body.detail).toContain('recomptez');
    expect(Object.keys(res.body).sort()).toEqual(
      ['code', 'detail', 'instance', 'status', 'title', 'type'].sort(),
    );
    expect(res.body.detail).not.toMatch(/\d/);
    expect((await state(d)).status).toBe('OPEN');
  };
  const recountThenClose = async (d: Desk, amount: number, others: object[] = []) => {
    const recount = await count(d, amount, others);
    expect(recount.status).toBe(200);
    expect(JSON.stringify(recount.body)).not.toContain('activity');
    expect((await close(d)).status).toBe(200);
  };

  it('vente en espèces après le comptage : 409 ; après recomptage : fermeture', async () => {
    const d = await desk();
    await sold(d, 1000);
    expect((await count(d, 1000)).status).toBe(200);
    await sold(d, 500);
    await stale(d);
    await recountThenClose(d, 1500);
  });

  // ADR-447 (liste fermée) : une recharge en espèces ne se contre-passe pas ; le comptage reste
  // bon. La contre-passation admise au guichet, un achat « Autre », est couverte plus bas.
  it('recharge en espèces non contre-passable : refusée, le comptage reste valable', async () => {
    const d = await desk();
    const txId = await sold(d, 1000);
    expect((await count(d, 1000)).status).toBe(200);
    await expect(reverse(txId)).rejects.toThrow('ne se contre-passe pas');
    expect((await close(d)).status).toBe(200);
  });

  it('caution en espèces après le comptage : 409', async () => {
    const d = await desk();
    expect((await count(d, 0)).status).toBe(200);
    const m = await c.fresh(c.batches.separate);
    const activated = await http()
      .post('/v1/media/activations')
      .set(d.device.headers)
      .set('Idempotency-Key', randomUUID())
      .set('X-Staff-Authorization', await staff(d))
      .send({
        tap: tapBody(m, c.next()),
        channel: 'DESK',
        occurred_at: new Date().toISOString(),
        deposit_payment: { method: 'CASH' },
      });
    expect(activated.status).toBe(201);
    await stale(d);
    await recountThenClose(d, 1000);
  });

  it('vente « Autre » après le comptage : 409', async () => {
    const d = await desk();
    expect((await count(d, 0)).status).toBe(200);
    await sold(d, 700, 'OTHER');
    await stale(d);
    await recountThenClose(d, 0, [{ other_method: 'WAVE', amount: 700 }]);
  });

  it('contre-passation d’un achat « Autre » après le comptage : 409', async () => {
    const d = await desk();
    const txId = await sold(d, 700, 'OTHER');
    expect((await count(d, 0, [{ other_method: 'WAVE', amount: 700 }])).status).toBe(200);
    await reverse(txId);
    await stale(d);
    await recountThenClose(d, 0, [{ other_method: 'WAVE', amount: 0 }]);
  });

  it('11e comptage : refusé si le 10e vaut encore, admis s’il est périmé', async () => {
    const d = await desk();
    for (let n = 1; n <= 10; n += 1) expect((await count(d, 0)).status).toBe(200);
    expect((await count(d, 0)).status).toBe(409);
    await sold(d, 300);
    await stale(d);
    expect((await count(d, 300)).status).toBe(200);
    expect((await count(d, 300)).status).toBe(409);
    expect((await state(d)).counts).toBe(11);
    expect((await close(d)).status).toBe(200);
  });

  it('écriture en cours, non validée, quand la fermeture part : elle est attendue puis vue (CL102)', async () => {
    const d = await desk();
    await sold(d, 1000);
    expect((await count(d, 1000)).status).toBe(200);
    // Recharge en espèces gardée ouverte : la fermeture, partie entre-temps, attend son verrou.
    const inFlight = await cashTopup(d, 500n);
    const { pending } = await c.app
      .get(TenantTx, { strict: false })
      .run(c.w.ops.a, async (client) => {
        await c.app.get(LedgerEngineService, { strict: false }).execute(client, inFlight);
        // Lancée tout de suite (`then`), rendue dans un objet pour ne pas être attendue ici.
        const started = close(d).then((response) => response);
        await waitingFor('begin_cash_close');
        return { pending: started };
      });
    const res = await pending;
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect((await state(d)).status).toBe('OPEN');
    await recountThenClose(d, 1500);
  });

  it('annulation « Autre » en cours à la fermeture : attendue puis vue (CL102)', async () => {
    const d = await desk();
    const txId = await sold(d, 700, 'OTHER');
    expect((await count(d, 0, [{ other_method: 'WAVE', amount: 700 }])).status).toBe(200);
    const { pending } = await c.app
      .get(TenantTx, { strict: false })
      .run(c.w.ops.a, async (client) => {
        await reverseIn(client, txId);
        const started = close(d).then((response) => response);
        await waitingFor('begin_cash_close');
        return { pending: started };
      });
    const res = await pending;
    // Le refus ordinaire d'un comptage périmé, pas « montants de CASH_CLOSE invalides ».
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(res.body.detail).toContain('recomptez');
    expect((await state(d)).status).toBe('OPEN');
    await recountThenClose(d, 0, [{ other_method: 'WAVE', amount: 0 }]);
  });

  it('fermeture en cours : l’annulation « Autre » l’attend puis est refusée', async () => {
    const d = await desk();
    await sold(d, 1000);
    const txId = await sold(d, 700, 'OTHER');
    expect((await count(d, 1000, [{ other_method: 'WAVE', amount: 700 }])).status).toBe(200);
    // Le solde de la caisse est tenu : la fermeture s'arrête dessus, session déjà verrouillée.
    const held = await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query(
        `SELECT 1 FROM account_balance b JOIN cash_session s ON s.cash_account_id = b.account_id
          WHERE s.cash_session_id = $1 FOR UPDATE OF b`,
        [d.sessionId],
      );
      const closing = close(d).then((response) => response);
      await waitingFor('begin_cash_close');
      const reversal = reverse(txId).then(
        () => 'écrite',
        (error: Error) => error.message,
      );
      await waitingFor('post_transaction');
      await db.query('COMMIT');
      return { closing, reversal };
    });
    expect((await held.closing).status).toBe(200);
    expect(await held.reversal).toContain('session de caisse non ouverte');
  });

  it('vente simultanée à la fermeture : l’une ou l’autre gagne, sans interblocage', async () => {
    for (let n = 0; n < 4; n += 1) {
      const d = await desk();
      await sold(d, 1000);
      expect((await count(d, 1000)).status).toBe(200);
      const m = await media();
      const [closed, sale] = await Promise.all([
        close(d),
        c.topup(c.topupBody(m, 200), { device: d.device }),
      ]);
      expect([closed.status, sale.status]).not.toContain(500);
      // Jamais les deux : une vente passée avant la fermeture rend le comptage périmé.
      expect([closed.status, sale.status]).not.toEqual([200, 201]);
      expect([closed.status === 200, sale.status === 201]).toContain(true);
    }
  });

  it('vente simultanée au comptage : sans interblocage ; un comptage d’après ferme', async () => {
    for (let n = 0; n < 4; n += 1) {
      const d = await desk();
      const m = await media();
      const [counted, sale] = await Promise.all([
        count(d, 0),
        c.topup(c.topupBody(m, 200), { device: d.device }),
      ]);
      expect([counted.status, sale.status]).toEqual([200, 201]);
      const closed = await close(d);
      expect([200, 409]).toContain(closed.status);
      if (closed.status === 409) await recountThenClose(d, 200);
    }
  });
});
