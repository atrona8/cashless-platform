// Intégration : résultat d'un versement (route 9) (mission 9b, lot WP08, T038 ; FR-012 ; modèle
// unique, mission MU) : saisi par une personne de la plateforme, validé par une autre.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { PayoutWorld } from './payout-fixtures';

jest.setTimeout(120_000);

describe('résultat des versements', () => {
  let p: PayoutWorld;
  beforeAll(async () => {
    p = await PayoutWorld.create();
  }, 240_000);
  afterAll(async () => {
    await p.close();
  });
  afterEach(async () => {
    expect(await p.unbalanced()).toBe(0);
  });

  const one = async (claim = 10_000, amount = 4_000) => {
    const m = await p.payee('PLATFORM', claim);
    const { id } = await p.batch([p.line(m, amount)]);
    return { m, id, payout: (await p.payoutsOf(id))[0]!.id };
  };
  const audits = (action: string, payout: string) =>
    ownerRows<{ after: Record<string, unknown> }>(
      'SELECT after FROM audit_log WHERE action = $1 AND object_id = $2',
      [action, payout],
    );

  it('FR-012 : CONFIRMED avec référence écrit PAYOUT_CONFIRMED une fois ; réponse Payout', async () => {
    const { payout, id } = await one();
    const before = await p.txCount('PAYOUT_CONFIRMED');
    const res = await p.settle(payout, 'CONFIRMED', 'WAVE-123');
    expect(res.body).toMatchObject({
      payout_id: payout,
      approval_request_id: id,
      status: 'CONFIRMED',
      external_reference: 'WAVE-123',
      confirmed_by: p.platformAdmin2.userId,
    });
    expect(res.body.settled_transaction_id).toEqual(expect.any(String));
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(before + 1);
    expect(res.text).not.toContain('770000001');
    expect(await audits('PAYOUT_CONFIRMED', payout)).toHaveLength(1);
  });

  it('FR-012 : FAILED recrédite le droit net ; un nouveau lot est possible', async () => {
    const { m, payout } = await one(10_000, 10_000);
    expect(await p.balance(m)).toBe(0);
    expect((await p.request([p.line(m, 1)])).status).toBe(409);
    const before = await p.txCount('PAYOUT_FAILED');
    const res = await p.settle(payout, 'FAILED', 'Compte Wave fermé');
    expect(res.body).toMatchObject({ status: 'FAILED', failure_reason: 'Compte Wave fermé' });
    expect(await p.txCount('PAYOUT_FAILED')).toBe(before + 1);
    expect(await p.balance(m)).toBe(10_000);
    expect((await p.request([p.line(m, 10_000)])).status).toBe(202);
  });

  it('décision 18 : préparateur et valideur du lot ne déclarent ni ne valident un échec (403) ; la plateforme seule, à deux', async () => {
    const { m, id, payout } = await one(10_000, 10_000);
    const body = { outcome: 'FAILED', failure_reason: 'Compte Wave fermé' };
    const before = await p.txCount('PAYOUT_FAILED');
    for (const who of [p.w.operatorAdminA, p.operatorAdmin2]) {
      const res = await p.enter(payout, body, who);
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
      expect(res.body.detail).toContain('saisi par la plateforme');
    }
    expect((await p.enter(payout, body)).status).toBe(200);
    for (const who of [p.w.operatorAdminA, p.operatorAdmin2])
      expect((await p.validate(payout, 1, who)).status).toBe(403);
    expect(await p.txCount('PAYOUT_FAILED')).toBe(before);
    expect((await p.payoutsOf(id))[0]!.status).toBe('INITIATED');
    expect(await p.balance(m)).toBe(0);
    const done = await p.validate(payout);
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'FAILED', confirmed_by: p.platformAdmin2.userId });
    const tx = await ownerRows<{ created_by: string; approved_by: string }>(
      `SELECT t.created_by, t.approved_by FROM payout po
         JOIN journal_transaction t ON t.id = po.settled_tx_id WHERE po.id = $1`,
      [payout],
    );
    expect(tx[0]).toEqual({
      created_by: p.w.operatorAdminA.userId,
      approved_by: p.platformAdmin2.userId,
    });
    expect(await p.balance(m)).toBe(10_000);
  });

  it('décision 18 : la base refuse un échec du préparateur ou du valideur (CL041) et tout résultat à une personne (CL098)', async () => {
    const { payout } = await one(10_000, 4_000);
    const call = (fn: 'settle_payout' | 'settle_payout_core', actor: string, outcome: string) =>
      withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [p.w.ops.a]);
        return db.query(`SELECT ${fn}($1, $2, $3, $4, $5)`, [
          payout,
          outcome,
          outcome === 'CONFIRMED' ? 'REF-D18' : null,
          outcome === 'FAILED' ? 'motif' : null,
          actor,
        ]);
      });
    for (const actor of [p.w.operatorAdminA.userId, p.operatorAdmin2.userId])
      await expect(call('settle_payout_core', actor, 'FAILED')).rejects.toMatchObject({
        code: 'CL041',
      });
    for (const outcome of ['CONFIRMED', 'FAILED'])
      await expect(call('settle_payout', p.w.platformAdmin.userId, outcome)).rejects.toMatchObject({
        code: 'CL098',
      });
    const status = await ownerRows<{ s: string }>('SELECT status AS s FROM payout WHERE id = $1', [
      payout,
    ]);
    expect(status[0]!.s).toBe('INITIATED');
  });

  it('FR-012 : corps invalides refusés ; ligne inconnue ou d’un autre prestataire 404 ; mauvais rôle 403', async () => {
    const { payout, id } = await one();
    for (const body of [
      { outcome: 'CONFIRMED' },
      { outcome: 'CONFIRMED', external_reference: '   ' },
      { outcome: 'FAILED' },
      { outcome: 'FAILED', failure_reason: 'ok' },
      { outcome: 'CONFIRMED', external_reference: 'x', failure_reason: 'abc' },
      { outcome: 'PAID', external_reference: 'x' },
      { outcome: 'FAILED', failure_reason: 'motif', extra: 1 },
    ]) {
      const res = await p.enter(payout, body);
      expect([400, 422]).toContain(res.status);
    }
    const ok = { outcome: 'CONFIRMED', external_reference: 'x' };
    expect((await p.enter(randomUUID(), ok, p.w.operatorAdminA)).status).toBe(404);
    expect((await p.enter(payout, ok, p.operatorAdminB)).status).toBe(404);
    for (const who of [p.w.operatorAdminA, p.w.organizerAdminA, p.w.cashierA, p.w.supervisorA])
      expect((await p.enter(payout, ok, who)).status).toBe(403);
    expect((await p.payoutsOf(id))[0]!.status).toBe('INITIATED');
  });

  it('rôle refusé (403) avant la validation du corps : demande d’un lot et résultat', async () => {
    const { payout } = await one();
    const bad = { n: 'importe quoi' };
    for (const who of [p.w.organizerAdminA, p.w.operatorAdminA, p.w.cashierA]) {
      const res = await p.enter(payout, bad, who);
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    }
    // Isolement inchangé : versement inconnu ou d'un autre prestataire, corps faux compris.
    expect((await p.enter(randomUUID(), bad, p.w.operatorAdminA)).status).toBe(404);
    expect((await p.enter(payout, bad, p.operatorAdminB)).status).toBe(404);
    for (const who of [p.w.organizerAdminA, p.w.cashierA, p.w.platformAdmin]) {
      const path = `/ledgers/${p.ledger}/payout-batches/approval-requests`;
      const res = await p.bo('POST', path, who, bad);
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    }
  });

  it('FR-012 : deuxième résultat différent sur la même ligne : 409, jamais un second PAYOUT_CONFIRMED ni un double recrédit', async () => {
    const { m, payout } = await one(10_000, 4_000);
    await p.settle(payout, 'CONFIRMED', 'R1');
    const confirmed = await p.txCount('PAYOUT_CONFIRMED');
    const failed = await p.txCount('PAYOUT_FAILED');
    for (const body of [
      { outcome: 'FAILED', failure_reason: 'trop tard' },
      { outcome: 'CONFIRMED', external_reference: 'R2' },
    ]) {
      const res = await p.enter(payout, body);
      expect(res.status).toBe(409);
    }
    expect((await p.validate(payout)).status).toBe(409);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(confirmed);
    expect(await p.txCount('PAYOUT_FAILED')).toBe(failed);
    expect(await p.balance(m)).toBe(6_000);
    // Même clé d'idempotence rejouée : même réponse, aucune écriture.
    const next = await one(10_000, 4_000);
    const key = randomUUID();
    const body = { outcome: 'CONFIRMED', external_reference: 'R1' };
    const a = await p.enter(next.payout, body, p.w.platformAdmin, key);
    const b = await p.enter(next.payout, body, p.w.platformAdmin, key);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await audits('PAYOUT_RESULT_ENTERED', next.payout)).toHaveLength(1);
    expect(await audits('PAYOUT_CONFIRM_REPLAYED', next.payout)).toHaveLength(0);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(confirmed);
  });

  it('OP-N137 (c) : rejeu identique avec une autre clé : 200, aucune écriture comptable, une ligne PAYOUT_CONFIRM_REPLAYED sans destination', async () => {
    const { payout } = await one();
    const body = { outcome: 'CONFIRMED', external_reference: 'R-REPLAY' };
    const confirmed = await p.txCount('PAYOUT_CONFIRMED');
    expect((await p.enter(payout, body)).status).toBe(200);
    expect(await audits('PAYOUT_CONFIRM_REPLAYED', payout)).toHaveLength(0);
    const again = await p.enter(payout, body);
    expect(again.status).toBe(200);
    expect(again.body.result_entry_no).toBe(1);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(confirmed);
    const rows = await audits('PAYOUT_CONFIRM_REPLAYED', payout);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.after).toMatchObject({ outcome: 'CONFIRMED', result_entry_no: 1 });
    expect(JSON.stringify(rows[0]!.after)).not.toContain('R-REPLAY');
    // Un résultat différent reste 409 et n'ajoute aucune ligne de rejeu.
    const other = await p.enter(payout, { outcome: 'CONFIRMED', external_reference: 'AUTRE' });
    expect(other.status).toBe(409);
    expect(await audits('PAYOUT_CONFIRM_REPLAYED', payout)).toHaveLength(1);
  });

  it('FR-012 : la clôture est refusée tant qu’une ligne est INITIATED (PAYOUT_PENDING_ZERO)', async () => {
    await one();
    const condition = () =>
      withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [p.w.ops.a]);
        const { rows } = await db.query<{ met: boolean }>(
          `SELECT met FROM event_transition_conditions($1, 'CLOSED') WHERE code = 'PAYOUT_PENDING_ZERO'`,
          [p.w.ids.eventA],
        );
        return rows[0]!.met;
      });
    expect(await condition()).toBe(false);
    const open = await ownerRows<{ id: string; entered: boolean; entry: number }>(
      `SELECT id, result_kind IS NOT NULL AS entered, result_entry_no AS entry FROM payout
        WHERE ledger_id = $1 AND status = 'INITIATED'`,
      [p.ledger],
    );
    // Aucune route ne règle plusieurs lignes à la fois : une par une, par les routes de résultat.
    for (const row of open) {
      if (!row.entered) await p.settle(row.id, 'CONFIRMED', `R-${row.id}`);
      else expect((await p.validate(row.id, row.entry)).status).toBe(200);
    }
    expect(await condition()).toBe(true);
  });
});
