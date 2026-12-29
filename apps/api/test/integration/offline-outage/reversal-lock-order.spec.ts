// Ordre des verrous de l'annulation d'une vente à manque (mission AL, lot WP18) : terminal,
// bracelet, soldes. Une connexion tient ce que tient une vente en cours (le bracelet, ou le
// terminal), une annulation passe par la route ; tant qu'elle attend, les soldes de la vente doivent
// rester libres, sinon la vente qui les demande ensuite forme un interblocage (40P01). Voies :
// lot hors ligne, demande à deux au back-office, demande du terminal validée par un superviseur.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { OWNER_URL, connect } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { sleep } from '../../support/offline-dataset';
import { ResolutionApiWorld } from '../anomalies/resolution-fixtures';

jest.setTimeout(120_000);

describe('annulation d’une vente à manque : les soldes ne sont pris qu’après les verrous', () => {
  let w: ResolutionApiWorld;
  beforeAll(async () => {
    w = await ResolutionApiWorld.create();
  });
  afterAll(async () => {
    await w?.close();
  });

  /** Tient `row` comme une vente en cours, lance `reverse`, puis prend les soldes de la vente. */
  async function whileSaleHolds<T>(
    row: { table: 'media' | 'device'; id: string },
    saleTx: string,
    reverse: () => Promise<T>,
  ): Promise<T> {
    const sale = await connect(OWNER_URL);
    let pending: Promise<T> | undefined;
    try {
      await sale.query('BEGIN');
      await sale.query(`SELECT 1 FROM ${row.table} WHERE id = $1 FOR UPDATE`, [row.id]);
      pending = reverse();
      pending.catch(() => undefined);
      for (let tries = 0; ; tries += 1) {
        const [waiting] = await ownerRows<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND usename = 'cashless_app'
              AND wait_event_type = 'Lock'`,
        );
        if (waiting!.n > 0) break;
        if (tries > 500) throw new Error('l’annulation n’attend aucun verrou');
        await sleep(20);
      }
      // Ce que la vente fait ensuite ; NOWAIT : un solde déjà pris par l'annulation échoue ici.
      const balances = await sale.query(
        `SELECT 1 FROM account_balance
          WHERE account_id IN (SELECT account_id FROM posting WHERE transaction_id = $1)
          FOR UPDATE NOWAIT`,
        [saleTx],
      );
      expect(balances.rowCount).toBeGreaterThan(1);
    } finally {
      await sale.query('ROLLBACK');
      await sale.end();
    }
    return pending;
  }

  const reversals = async (saleTx: string) =>
    (
      await ownerRows<{ n: number }>(
        'SELECT count(*)::int AS n FROM journal_transaction WHERE reverses_id = $1',
        [saleTx],
      )
    )[0]!.n;

  it('lot hors ligne : le bracelet avant les soldes', async () => {
    const { t, m, version, saleTx } = await w.shortfall();
    const { amount: _amount, currency: _c, tap: _tap, ...base } = w.pw.sale(t, m, 9000, version);
    const [result] = await whileSaleHolds({ table: 'media', id: m.media.id }, saleTx, () =>
      w.submit(t, [{ ...base, type: 'REVERSAL', reverses_seq: 1 }]),
    );
    expect(result).toMatchObject({ status: 'ACCEPTED', effect: 'LEDGER_WRITTEN' });
    expect(await reversals(saleTx)).toBe(1);
  });

  it('demande à deux au back-office : le bracelet avant les soldes', async () => {
    const { m, saleTx } = await w.shortfall();
    const asked = await w.call(
      'POST',
      `/payments/${saleTx}/reversal`,
      await w.person('ORGANIZER_ADMIN'),
      { reason: 'CUSTOMER_CANCELLED', comment: 'Client parti' },
    );
    expect(asked.status).toBe(202);
    const approver = await w.person('ORGANIZER_ADMIN');
    const done = await whileSaleHolds({ table: 'media', id: m.media.id }, saleTx, () =>
      w.approve(asked.body.approval_request_id as string, approver),
    );
    expect([done.status, done.body.status]).toEqual([200, 'EXECUTED']);
    expect(await reversals(saleTx)).toBe(1);
  });

  it('demande du terminal validée par un superviseur : le terminal avant les soldes', async () => {
    const { t, saleTx } = await w.shortfall();
    // La demande n'est admise qu'après le délai d'annulation du terminal.
    await w.force(
      `UPDATE journal_transaction SET recorded_at = recorded_at - interval '2 hours' WHERE id = $1`,
      [saleTx],
    );
    const asked = await t.t.request(w.pw.pw.api.baseUrl, w.pw.pw.api.tls.serverCaPem, {
      method: 'POST',
      path: '/device/sale-reversal-requests',
      body: {
        transaction_id: saleTx,
        reason: 'INPUT_ERROR',
        note: 'Erreur de saisie',
        vendor_session_id: t.sessionId,
      },
      idempotencyKey: randomUUID(),
    });
    expect(asked.status).toBe(201);
    const supervisor = await w.person('SUPERVISOR');
    const done = await whileSaleHolds({ table: 'device', id: t.t.deviceId }, saleTx, () =>
      w.call('POST', `/sale-reversal-requests/${asked.body.request_id}/validate`, supervisor, {}),
    );
    expect(done.status).toBe(200);
    expect(await reversals(saleTx)).toBe(1);
  });
});
