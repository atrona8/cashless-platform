// Fermeture par moyen « Autre » (mission RS, WP09 ; FR-111, NFR-001 ; ADR-351 ; SPEC §5.3, §11.2) :
// une seule écriture `CASH_CLOSE`, refus sans déclaration d'un moyen utilisé, écart total au payeur
// du contrat.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { TenantTx } from '../../../src/db/tenant-tx';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import type { LedgerCommand } from '../../../src/ledger/types';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';
import { createMethodWorld, other, type MethodWorld } from './method-fixtures';

jest.setTimeout(300_000);

let m: MethodWorld;
beforeAll(async () => {
  m = await createMethodWorld();
});
afterAll(async () => {
  await m?.c.close();
});

const losses = (lines: Record<string, number>) =>
  Object.entries(lines).filter(([code]) => code.includes('PERTES'));

/** Contrat de l'événement : qui porte les écarts de caisse. */
async function bearer(who: 'ORGANIZER' | 'OPERATOR'): Promise<void> {
  const { w } = m.c;
  await withOwner(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO contract (operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                             cash_diff_bearer, breakage_organizer_bps)
       VALUES ($1, 'OPERATOR_ORGANIZER', $2, '2026-01-01', 'ORGANIZER', $3, 10000) RETURNING id`,
      [w.ops.a, w.ids.organizerA, who],
    );
    await db.query('UPDATE event SET contract_id = $2 WHERE id = $1', [w.ids.eventA, rows[0]!.id]);
  });
}

describe('fermeture par moyen', () => {
  it('espèces + Wave + TPE, déclarés = théoriques : transit = tout, caisse et comptes à 0, aucune anomalie', async () => {
    const desk = await m.desk();
    await m.sell(desk, 3000, null);
    await m.sell(desk, 4000, 'WAVE');
    await m.sell(desk, 2000, 'CARD_TPE');
    const before = {
      transit: await m.balance('A-TRANSIT'),
      wave: await m.balance('A-AUTRE-WAVE'),
      tpe: await m.balance('A-AUTRE-TPE'),
    };
    await m.count(desk, 3000, [other('WAVE', 4000), other('CARD_TPE', 2000)]);
    const res = await m.close(desk);
    expect(res.status).toBe(200);
    expect(contractViolations('CashSession', res.body)).toEqual([]);
    expect(res.body).toMatchObject({
      status: 'CLOSED',
      counted_amount: 3000,
      expected_amount: 3000,
      difference: 0,
      cash_diff_anomaly_id: null,
    });
    expect(res.body.other_lines).toEqual([
      { other_method: 'CARD_TPE', amount: 2000, expected_amount: 2000, difference: 0 },
      { other_method: 'WAVE', amount: 4000, expected_amount: 4000, difference: 0 },
    ]);
    expect(await m.lines(res.body.cash_close_transaction_id)).toEqual({
      'A-TRANSIT': 9000,
      [desk.code]: -3000,
      'A-AUTRE-WAVE': -4000,
      'A-AUTRE-TPE': -2000,
    });
    expect(await m.balance(desk.code)).toBe(0);
    expect(await m.balance('A-TRANSIT')).toBe(before.transit + 9000);
    expect(await m.balance('A-AUTRE-WAVE')).toBe(before.wave - 4000);
    expect(await m.balance('A-AUTRE-TPE')).toBe(before.tpe - 2000);
    const [audit] = await ownerRows<{ after: Record<string, unknown> }>(
      `SELECT after FROM audit_log WHERE action = 'CASH_SESSION_CLOSED' AND object_id = $1`,
      [desk.id],
    );
    expect(audit!.after.other_totals).toEqual([
      { other_method: 'CARD_TPE', expected_amount: '2000', declared_amount: '2000' },
      { other_method: 'WAVE', expected_amount: '4000', declared_amount: '4000' },
    ]);
    await m.invariants();
  });

  it.each(['ORGANIZER', 'OPERATOR'] as const)(
    'manque sur un moyen, surplus sur un autre : un seul écart net au payeur %s',
    async (who) => {
      await bearer(who);
      const desk = await m.desk();
      await m.sell(desk, 3000, null);
      await m.sell(desk, 4000, 'WAVE');
      await m.sell(desk, 2000, 'CARD_TPE');
      // Espèces -100, Wave -500, TPE +200 : manque net de 400.
      await m.count(desk, 2900, [other('WAVE', 3500), other('CARD_TPE', 2200)]);
      const res = await m.close(desk);
      expect(res.status).toBe(200);
      const lines = await m.lines(res.body.cash_close_transaction_id);
      expect(lines['A-TRANSIT']).toBe(8600);
      expect(losses(lines)).toEqual([
        [expect.stringContaining(who === 'OPERATOR' ? 'OPE' : 'ORG'), 400],
      ]);
      expect(res.body).toMatchObject({ difference: -100 });
      expect(res.body.other_lines).toEqual([
        { other_method: 'CARD_TPE', amount: 2200, expected_amount: 2000, difference: 200 },
        { other_method: 'WAVE', amount: 3500, expected_amount: 4000, difference: -500 },
      ]);
      await m.invariants();
      await bearer('ORGANIZER');
    },
  );

  it('écart sur un moyen seul : pertes, mais aucune anomalie d’espèces', async () => {
    const desk = await m.desk();
    await m.sell(desk, 1000, 'ORANGE_MONEY');
    await m.count(desk, 0, [other('ORANGE_MONEY', 900)]);
    const res = await m.close(desk);
    expect(res.status).toBe(200);
    expect(res.body.cash_diff_anomaly_id).toBeNull();
    const lines = await m.lines(res.body.cash_close_transaction_id);
    expect(lines).toMatchObject({ 'A-TRANSIT': 900, 'A-AUTRE-OM': -1000 });
    expect(losses(lines).map(([, v]) => v)).toEqual([100]);
    await m.invariants();
  });

  it('moyen utilisé sans déclaration : 409 OTHER_COUNT_MISSING, session OPEN, rien d’écrit', async () => {
    const desk = await m.desk();
    await m.sell(desk, 4000, 'WAVE');
    await m.sell(desk, 2000, 'CARD_TPE');
    await m.count(desk, 0, [other('WAVE', 4000)]);
    const res = await m.close(desk);
    expect([res.status, res.body.code]).toEqual([409, 'OTHER_COUNT_MISSING']);
    expect(await m.session(desk.id)).toEqual({ status: 'OPEN', close_tx_id: null });
    expect(await m.closes(desk.id)).toBe(0);
  });

  it('seul le dernier comptage vaut : un second comptage sans moyen refuse la fermeture, puis le remplace', async () => {
    const desk = await m.desk();
    await m.sell(desk, 4000, 'WAVE');
    await m.count(desk, 0, [other('WAVE', 4000)]);
    await m.count(desk, 0);
    expect((await m.close(desk)).body.code).toBe('OTHER_COUNT_MISSING');
    await m.count(desk, 0, [other('WAVE', 3000)]);
    const res = await m.close(desk);
    expect(res.status).toBe(200);
    expect((await m.lines(res.body.cash_close_transaction_id))['A-TRANSIT']).toBe(3000);
    await m.invariants();
  });

  it('achat d’un nouveau moyen après le dernier comptage : fermeture refusée', async () => {
    const desk = await m.desk();
    await m.sell(desk, 4000, 'WAVE');
    await m.count(desk, 0, [other('WAVE', 4000)]);
    await m.sell(desk, 1000, 'BANK_TRANSFER');
    // ADR-421 (au-dessus de ce test, ADR-411) : comptage périmé d'abord ; recompté sans le nouveau
    // moyen, le total manquant refuse toujours.
    expect((await m.close(desk)).body.code).toBe('CONFLICT_STATE');
    await m.count(desk, 0, [other('WAVE', 4000)]);
    expect((await m.close(desk)).body.code).toBe('OTHER_COUNT_MISSING');
  });

  it('achat contre-passé : théorique réduit ; moyen entièrement contre-passé : déclaration 0 exigée', async () => {
    const desk = await m.desk();
    const reversed = await m.sell(desk, 4000, 'WAVE');
    await m.sell(desk, 2000, 'CARD_TPE');
    const { w, app } = m.c;
    // Aucune route ne contre-passe un achat « Autre » (OP-N379) : écriture du moteur, comme la base
    // l'admet.
    await app.get(TenantTx, { strict: false }).run(w.ops.a, async (client) => {
      await app.get(LedgerEngineService, { strict: false }).execute(client, {
        type: 'REVERSAL',
        source: 'BACKOFFICE',
        idempotencyKey: `test-wp09:${randomUUID()}`,
        occurredAt: new Date(),
        ledgerId: w.ids.ledgerA,
        eventId: w.ids.eventA,
        currency: 'XOF',
        createdBy: w.supervisorA.userId,
        approvedBy: m.supervisor2.userId,
        reversesId: reversed,
        payload: {},
      } as LedgerCommand);
    });
    await m.count(desk, 0, [other('CARD_TPE', 2000)]);
    expect((await m.close(desk)).body.code).toBe('OTHER_COUNT_MISSING');
    await m.count(desk, 0, [other('CARD_TPE', 2000), other('WAVE', 0)]);
    const res = await m.close(desk);
    expect(res.status).toBe(200);
    expect(await m.lines(res.body.cash_close_transaction_id)).toEqual({
      'A-TRANSIT': 2000,
      'A-AUTRE-TPE': -2000,
    });
    expect(res.body.other_lines).toEqual([
      { other_method: 'CARD_TPE', amount: 2000, expected_amount: 2000, difference: 0 },
      { other_method: 'WAVE', amount: 0, expected_amount: 0, difference: 0 },
    ]);
    await m.invariants();
  });

  it('rien de compté ni de déclaré mais un moyen vendu : écriture quand même, tout en manque', async () => {
    const desk = await m.desk();
    await m.sell(desk, 1500, 'OTHER');
    await m.count(desk, 0, [other('OTHER', 0)]);
    const res = await m.close(desk);
    expect(res.status).toBe(200);
    const lines = await m.lines(res.body.cash_close_transaction_id);
    expect(lines['A-AUTRE-DIVERS']).toBe(-1500);
    expect(lines['A-TRANSIT']).toBeUndefined();
    await m.invariants();
  });

  it('après la fermeture, le caissier lit ses déclarés, jamais le théorique ni l’écart', async () => {
    const desk = await m.desk();
    await m.sell(desk, 4321, 'WAVE');
    await m.count(desk, 0, [other('WAVE', 4000)]);
    await m.close(desk);
    const res = await m.get(`/cash-sessions/${desk.id}`, desk.opener);
    expect(res.status).toBe(200);
    expect(res.body.other_lines).toEqual([
      { other_method: 'WAVE', amount: 4000, expected_amount: null, difference: null },
    ]);
    expect(res.text).not.toMatch(/:-?(4321|321)[,}]/);
    const list = await m.get(`/events/${m.c.w.ids.eventA}/cash-sessions`, m.c.w.supervisorA);
    const item = list.body.data.find(
      (s: { cash_session_id: string }) => s.cash_session_id === desk.id,
    );
    expect(item.other_lines).toEqual([
      { other_method: 'WAVE', amount: 4000, expected_amount: 4321, difference: -321 },
    ]);
  });

  it('fermeur ayant compté : 403 ; rejeu de la fermeture : une seule écriture', async () => {
    const desk = await m.desk();
    await m.sell(desk, 1000, 'WAVE');
    await m.count(desk, 0, [other('WAVE', 1000)], m.c.w.supervisorA);
    expect((await m.close(desk)).status).toBe(403);
    const key = randomUUID();
    const first = await m.close(desk, m.supervisor2, key);
    const again = await m.close(desk, m.supervisor2, key);
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(again.body).toEqual(first.body);
    expect((await m.close(desk, m.supervisor2)).status).toBe(409);
    expect(await m.closes(desk.id)).toBe(1);
  });

  it('événement en CLOSING : la fermeture reste permise', async () => {
    const desk = await m.desk();
    await m.sell(desk, 1000, 'WAVE');
    await m.count(desk, 0, [other('WAVE', 1000)]);
    const { w, app } = m.c;
    await app
      .get(TenantTx, { strict: false })
      .run(w.ops.a, (client) =>
        client.query('SELECT set_event_status($1, $2, $3)', [
          w.ids.eventA,
          'CLOSING',
          w.operatorAdminA.userId,
        ]),
      );
    expect((await m.close(desk)).status).toBe(200);
    await m.invariants();
  });
});
