// Intégration : `listBlockedAppWallets` (mission 14m, WP04 ; OPE-14, ADR-334). Liste des portefeuilles bloqués par une
// contestation, champs du schéma `BlockedAppWallet`, aucune donnée personnelle, droits, pagination, autre prestataire.
import { randomUUID } from 'node:crypto';
import { contractViolations } from '../../support/contract-schema';
import { ownerRows } from '../../support/media-fixtures';
import { ChargebackWorld, type Credited } from './chargeback-fixtures';

jest.setTimeout(120_000);

describe('portefeuilles bloqués (OPE-14), lecture', () => {
  let c: ChargebackWorld;
  beforeAll(async () => {
    c = await ChargebackWorld.create();
  }, 240_000);
  afterAll(async () => {
    await c.close();
  });

  const op = () => c.cw.w.ops.a;
  interface Page {
    status: number;
    body: {
      data: Array<Record<string, unknown> & { wallet_id: string }>;
      next_cursor: string | null;
      has_more: boolean;
    };
  }
  const read = (query = '', who = c.cw.w.operatorAdminA, operator = op()): Promise<Page> =>
    c.cw.bo(
      'GET',
      `/operators/${operator}/blocked-wallets${query}`,
      who,
    ) as unknown as Promise<Page>;

  async function blocked(dispute = 2_000): Promise<Credited> {
    const t = await c.credited({ amount: 10_000 });
    await c.spend(t.walletId, Number(t.net));
    await c.handle(t.row, c.notification(t.row, c.disputeId(), dispute));
    expect(await c.walletStatus(t.walletId)).toBe('BLOCKED');
    return t;
  }

  it('liste le portefeuille bloqué : champs du contrat, cause, nombre et montant, aucune donnée personnelle', async () => {
    const t = await blocked(2_000);
    const res = await read('?limit=50');
    expect(res.status).toBe(200);
    expect(contractViolations('BlockedAppWalletPage', res.body)).toEqual([]);
    const item = res.body.data.find((w) => w.wallet_id === t.walletId);
    expect(item).toMatchObject({
      wallet_id: t.walletId,
      event_id: c.p.ev.eventId,
      cause: 'CHARGEBACK',
      chargeback_count: 1,
      chargeback_amount: 2_000,
      unblockable: true,
      pending_request_id: null,
    });
    expect(Object.keys(item!).sort()).toEqual(
      [
        'wallet_id',
        'event_id',
        'ledger_id',
        'currency',
        'blocked_at',
        'cause',
        'chargeback_count',
        'chargeback_amount',
        'unblockable',
        'pending_request_id',
      ].sort(),
    );
  });

  it('demande en attente : son identifiant est rendu ; portefeuille débloqué : il sort de la liste', async () => {
    const t = await blocked();
    const asked = await c.cw.bo(
      'POST',
      `/wallets/${t.walletId}/unblock/approval-requests`,
      c.cw.w.operatorAdminA,
      {},
    );
    expect(asked.status).toBe(202);
    const pending = (await read()).body.data.find((w) => w.wallet_id === t.walletId);
    expect(pending?.pending_request_id).toBe(asked.body.approval_request_id);
    const done = await c.cw.bo(
      'POST',
      `/approval-requests/${asked.body.approval_request_id}/approve`,
      c.cw.operatorAdmin2,
      {},
    );
    expect(done.body.status).toBe('EXECUTED');
    const after = (await read()).body.data.map((w) => w.wallet_id);
    expect(after).not.toContain(t.walletId);
  });

  it('bloqué aussi pour une autre cause : CHARGEBACK_AND_OTHER, non débloquable ; filtres cause et event_id', async () => {
    const t = await blocked();
    await ownerRows(`UPDATE wallet SET status = 'BLOCKED' WHERE id = $1`, [t.walletId]);
    await ownerRows(`UPDATE wallet SET other_block = true WHERE id = $1`, [t.walletId]);
    const both = await read('?cause=CHARGEBACK_AND_OTHER');
    const item = both.body.data.find((w) => w.wallet_id === t.walletId);
    expect(item).toMatchObject({ cause: 'CHARGEBACK_AND_OTHER', unblockable: false });
    const only = await read('?cause=CHARGEBACK');
    expect(only.body.data.map((w) => w.wallet_id)).not.toContain(t.walletId);
    const byEvent = await read(`?event_id=${randomUUID()}`);
    expect(byEvent.body.data).toEqual([]);
    expect((await read('?cause=AUTRE')).status).toBe(422);
    expect((await read('?event_id=pas-un-uuid')).status).toBe(422);
  });

  it('pagination par curseur : pages sans doublon ni trou ; curseur invalide 422 ; limite hors bornes 400', async () => {
    await blocked();
    await blocked();
    const all = await read('?limit=50');
    const ids = all.body.data.map((w) => w.wallet_id);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    const seen: string[] = [];
    let cursor: string | null = null as string | null;
    do {
      const page = await read(`?limit=1${cursor ? `&cursor=${cursor}` : ''}`);
      expect(page.status).toBe(200);
      expect(page.body.data.length).toBeLessThanOrEqual(1);
      seen.push(...page.body.data.map((w) => w.wallet_id));
      cursor = page.body.next_cursor;
      if (page.body.has_more) expect(cursor).not.toBeNull();
    } while (cursor);
    expect(seen).toEqual(ids);
    expect((await read('?cursor=%25%25')).status).toBe(422);
    expect((await read('?limit=51')).status).toBe(400);
    expect((await read('?limit=0')).status).toBe(400);
  });

  it('droits : ORGANIZER_ADMIN, SUPERVISOR, PLATFORM_ADMIN refusés (403) ; autre prestataire : 404', async () => {
    const t = await blocked();
    expect((await read('', c.cw.w.organizerAdminA)).status).toBe(403);
    expect((await read('', c.cw.supervisor)).status).toBe(403);
    expect((await read('', c.cw.w.platformAdmin)).status).toBe(403);
    // L'administrateur de B vise le prestataire de A : 404 neutre, sans portefeuille de A.
    const other = await read('', c.cw.operatorAdminOp2);
    expect(other.status).toBe(404);
    expect(JSON.stringify(other.body)).not.toContain(t.walletId);
    // Et il ne lit que le sien : liste vide.
    const own = await read('', c.cw.operatorAdminOp2, c.cw.w.ops.b);
    expect(own.status).toBe(200);
    expect(own.body.data).toEqual([]);
  });
});
