// Intégration : contestation carte reçue après le verrouillage du grand livre (mission B, WP04 ; FR-012, US5 ;
// ADR-302, ADR-309). Écart accepté OP-N222 : la base refuse (`CL003`), l'API n'écrit rien nulle part (ni écriture,
// ni anomalie, ni demande d'approbation, ni ligne `psp_chargeback`, ni audit) ; le webhook brut reste conservé et son
// traitement est en échec (`RETRY`). Entre `CLOSED` et le verrouillage, la contestation s'écrit comme avant.
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { ChargebackWorld } from './chargeback-fixtures';

jest.setTimeout(120_000);

describe('contestation après verrouillage : refusée sans écriture (OP-N222)', () => {
  let c: ChargebackWorld;
  beforeAll(async () => {
    c = await ChargebackWorld.create();
  }, 240_000);
  afterEach(async () => {
    await c.unlockLedger();
  });
  afterAll(async () => {
    await c.close();
  });

  /** Lignes du prestataire et du grand livre du monde (les suites en parallèle n'y écrivent pas). */
  const footprint = async () => {
    const [row] = await ownerRows<Record<string, number>>(
      `SELECT (SELECT count(*) FROM journal_transaction WHERE ledger_id = $2)::int AS journal_transaction,
              (SELECT count(*) FROM psp_chargeback WHERE operator_id = $1)::int AS psp_chargeback,
              (SELECT count(*) FROM anomaly WHERE operator_id = $1)::int AS anomaly,
              (SELECT count(*) FROM approval_request WHERE operator_id = $1)::int AS approval_request,
              (SELECT count(*) FROM audit_log WHERE operator_id = $1)::int AS audit_log`,
      [c.p.op, c.p.ev.ledgerId],
    );
    return row!;
  };

  it('LOCKED : comptages identiques avant et après, webhook conservé en échec (RETRY)', async () => {
    const t = await c.credited({ amount: 10_000 });
    await c.lockLedger();
    const before = await footprint();
    const events = (await c.w.events(t.row.configurationId)).length;
    const dispute = c.disputeId();
    const res = await c.postDispute(t.row, dispute, 4_000);
    expect(res.status).toBe(200);
    const after = await c.w.events(t.row.configurationId);
    expect(after).toHaveLength(events + 1);
    expect(after.at(-1)).toMatchObject({ kind: 'DISPUTE', status: 'RETRY' });
    expect(await footprint()).toEqual(before);
    expect(await c.chargebackTxs(t.row.configurationId, dispute)).toHaveLength(0);
    expect(await c.chargebacks(t.row.topupId)).toHaveLength(0);
    expect(await c.walletStatus(t.walletId)).toBe('ACTIVE');
  });

  it('LOCKED, traitement direct : le gestionnaire échoue en CL003, rien n’est écrit', async () => {
    const t = await c.credited({ amount: 10_000 });
    await c.lockLedger();
    const before = await footprint();
    await expect(
      c.handle(t.row, c.notification(t.row, c.disputeId(), 4_000)),
    ).rejects.toMatchObject({
      code: 'CL003',
    });
    expect(await footprint()).toEqual(before);
  });

  it('entre CLOSED et le verrouillage : contestation écrite comme avant', async () => {
    const t = await c.credited({ amount: 10_000 });
    const setStatus = (event: string, ledger: string) =>
      withOwner(async (db) => {
        await db.query(`SELECT set_config('app.event_status_change', 'on', false)`);
        await db.query('UPDATE event SET status = $2 WHERE id = $1', [c.p.ev.eventId, event]);
        await db.query(`SELECT set_config('app.event_status_change', 'off', false)`);
        await db.query('UPDATE ledger SET status = $2 WHERE id = $1', [c.p.ev.ledgerId, ledger]);
      });
    await setStatus('CLOSED', 'CLOSING');
    try {
      const dispute = c.disputeId();
      const out = await c.handle(t.row, c.notification(t.row, dispute, 4_000));
      expect(out).toMatchObject({ disposition: 'PROCESSED', outcome: 'CHARGEBACK' });
      expect(await c.chargebackTxs(t.row.configurationId, dispute)).toHaveLength(1);
      expect((await c.chargebacks(t.row.topupId))[0]).toMatchObject({ late: false });
    } finally {
      await setStatus('LIVE', 'OPEN');
    }
  });

  it('doublon de dispute_id : inchangé (NO_EFFECT, une seule écriture)', async () => {
    const t = await c.credited({ amount: 10_000 });
    const dispute = c.disputeId();
    await c.handle(t.row, c.notification(t.row, dispute, 4_000));
    const again = await c.handle(t.row, c.notification(t.row, dispute, 4_000));
    expect(again.outcome).toBe('NO_EFFECT');
    expect(await c.chargebackTxs(t.row.configurationId, dispute)).toHaveLength(1);
    expect(await c.chargebacks(t.row.topupId)).toHaveLength(1);
  });
});
