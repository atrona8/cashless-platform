// Commission d'une vente annulée (WP16, décision du porteur du 28/12/2026 ; SPEC §5.3, §12.3) :
// la ligne d'annulation prend la nature (commission ou non) de la ligne qu'elle annule. L'API ne
// recopie pas `posting.fee_rule_id` sur ses annulations, la passerelle si : les deux voies
// s'affichent de même, sans rien réécrire au grand livre.
import { randomUUID } from 'node:crypto';
import { TenantTx } from '../../../src/db/tenant-tx';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { STEPS } from '../../scenario/commands';
import { withOwner } from '../../support/db';
import { createStatementsWorld, type StatementsWorld } from './statements-world';

jest.setTimeout(600_000);

interface Line {
  transaction_id: string;
  type: string;
  label: string;
  amount: number;
}

describe('relevés : commission d’une vente annulée', () => {
  let w: StatementsWorld;
  beforeAll(async () => {
    w = await createStatementsWorld();
    await w.replayTo(9);
    // Bar (commerçant interne) : 12 % comme le food truck, au lieu de 0 % dans le scénario.
    await w.owner(`UPDATE fee_rule SET valid_to = '2026-01-02T00:00:00Z' WHERE id = $1`, [
      w.fx.commissionRules.BAR,
    ]);
    await w.owner(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                             basis, rate_bps, trigger, valid_from, version)
       SELECT operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose, basis, 1200,
              trigger, '2026-01-02T00:00:00Z', version + 1 FROM fee_rule WHERE id = $1`,
      [w.fx.commissionRules.BAR],
    );
  });
  afterAll(async () => w.close());

  const run = async (command: Parameters<LedgerEngineService['execute']>[1]) => {
    const engine = w.app.get(LedgerEngineService);
    const done = await w.app
      .get(TenantTx)
      .run(w.fx.parties.OPE, (client) => engine.execute(client, command));
    return done.transactionId!;
  };

  /** Vente de 6 000 : étape 10 (food truck) ou 11 (bar) du scénario, clé et portefeuille à part. */
  const sell = async (stepNo: 10 | 11) => {
    const command = await STEPS.find((s) => s.no === stepNo)!.command(w.fx, async () => '');
    command.idempotencyKey = `WP16:sale:${randomUUID()}`;
    command.payload = {
      ...(command.payload as object),
      walletId: w.fx.wallets.W03,
      amount: 6000n,
    };
    return run(command);
  };

  /** Annulation par l'API : le constructeur ne recopie pas la règle de frais. */
  const reverse = (saleId: string) =>
    run({
      type: 'REVERSAL',
      source: 'ONLINE',
      idempotencyKey: `WP16:reversal:${randomUUID()}`,
      occurredAt: new Date(),
      ledgerId: w.fx.ledgerId,
      eventId: w.fx.eventId,
      currency: 'XOF',
      reversesId: saleId,
      payload: {},
    });

  const post = (type: string, lines: unknown, reverses: string | null) =>
    w.app.get(TenantTx).run(w.fx.parties.OPE, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `SELECT post_transaction($1, $2, $3, now(), 'ONLINE', $4::jsonb, $5, $6) AS id`,
        [
          w.fx.ledgerId,
          type,
          `WP16:sql:${randomUUID()}`,
          JSON.stringify(lines),
          w.fx.eventId,
          reverses,
        ],
      );
      return rows[0]!.id;
    });

  /** Annulation comme la passerelle (0061) : même ordre, règle de frais recopiée. */
  const reverseLikeEdge = async (saleId: string) => {
    const [row] = await w.owner<{ lines: unknown }>(
      `SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount,
                'fee_rule_id', fee_rule_id, 'memo', memo) ORDER BY line_no) AS lines
         FROM posting WHERE transaction_id = $1`,
      [saleId],
    );
    return post('REVERSAL', row!.lines, saleId);
  };

  const pages = async (kind: 'MERCHANT' | 'ORGANIZER', party: string, limit = 100) => {
    const lines: Line[] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 500; guard += 1) {
      const after: string = cursor ? `&cursor=${cursor}` : '';
      const res = await w.get(
        w.eventPath(`/statements/${kind}?party_id=${party}&limit=${limit}${after}`),
      );
      expect(res.status).toBe(200);
      lines.push(...(res.body.data as Line[]));
      cursor = res.body.next_cursor as string | null;
      if (!res.body.has_more) return lines;
    }
    throw new Error('pagination sans fin');
  };

  /** `catégorie montant` des lignes d'une transaction, triées. */
  const shown = (lines: Line[], transactionId: string) =>
    lines
      .filter((l) => l.transaction_id === transactionId)
      .map((l) => `${l.label.split(' — ')[0]} ${l.amount}`)
      .sort();
  const totals = (lines: Line[], ids: string[]) => {
    const sums: Record<string, number> = {};
    for (const line of lines.filter((l) => ids.includes(l.transaction_id))) {
      const category = line.label.split(' — ')[0]!;
      sums[category] = (sums[category] ?? 0) + line.amount;
    }
    return sums;
  };

  it('commerçant : vente de 6 000 annulée, « Commissions » 0, « Annulations » −6 000', async () => {
    const sale = await sell(10);
    const cancel = await reverse(sale);
    const lines = await pages('MERCHANT', w.fx.parties.FOOD);
    expect(shown(lines, cancel)).toEqual(['Annulations -6000', 'Commissions 720']);
    expect(totals(lines, [sale, cancel])).toEqual({
      'Ventes brutes': 6000,
      Commissions: 0,
      Annulations: -6000,
    });
  });

  it('organisateur : commerçant interne, « Ventes internes » 0 après annulation', async () => {
    const sale = await sell(11);
    const cancel = await reverse(sale);
    const lines = await pages('ORGANIZER', w.fx.parties.ORG);
    expect(shown(lines, cancel)).toEqual([
      'Commissions -610',
      'Taxe collectée -110',
      'Ventes internes -6000',
    ]);
    expect(totals(lines, [sale, cancel])).toEqual({
      'Ventes internes': 0,
      Commissions: 0,
      'Taxe collectée': 0,
    });
  });

  it('vente non annulée : inchangée', async () => {
    const food = await sell(10);
    const bar = await sell(11);
    const merchant = await pages('MERCHANT', w.fx.parties.FOOD);
    expect(shown(merchant, food)).toEqual(['Commissions -720', 'Ventes brutes 6000']);
    const organizer = await pages('ORGANIZER', w.fx.parties.ORG);
    expect(shown(organizer, bar)).toEqual([
      'Commissions 610',
      'Taxe collectée 110',
      'Ventes internes 6000',
    ]);
  });

  it('vente sans commission annulée : « Ventes brutes » et « Annulations » seules', async () => {
    const sale = await post(
      'PURCHASE',
      await plain(w.fx.wallets.W03, w.fx.participations.FOOD),
      null,
    );
    const cancel = await reverse(sale);
    const lines = await pages('MERCHANT', w.fx.parties.FOOD);
    expect(shown(lines, sale)).toEqual(['Ventes brutes 1000']);
    expect(shown(lines, cancel)).toEqual(['Annulations -1000']);
  });

  it('annulation de la passerelle (règle recopiée) : même affichage que par l’API', async () => {
    const sale = await sell(10);
    const cancel = await reverseLikeEdge(sale);
    const [copied] = await w.owner<{ n: number }>(
      `SELECT count(fee_rule_id)::int AS n FROM posting WHERE transaction_id = $1`,
      [cancel],
    );
    expect(copied!.n).toBeGreaterThan(0);
    const lines = await pages('MERCHANT', w.fx.parties.FOOD);
    expect(shown(lines, cancel)).toEqual(['Annulations -6000', 'Commissions 720']);
    const bar = await sell(11);
    const barCancel = await reverseLikeEdge(bar);
    const organizer = await pages('ORGANIZER', w.fx.parties.ORG);
    expect(totals(organizer, [bar, barCancel])['Ventes internes']).toBe(0);
  });

  it.each([
    ['API', (id: string) => reverse(id)],
    ['passerelle', (id: string) => reverseLikeEdge(id)],
  ])(
    'deux lignes de même compte et de même montant, une seule commission (%s)',
    async (_voie, cancelWith) => {
      const [merchantLine, ...rest] = [
        ...(await plain(w.fx.wallets.W03, w.fx.participations.FOOD)),
      ].reverse();
      const half = { ...merchantLine!, amount: -500 };
      const sale = await post(
        'PURCHASE',
        [...rest, half, { ...half, fee_rule_id: w.fx.commissionRules.FOOD }],
        null,
      );
      const cancel = await cancelWith(sale);
      const lines = await pages('MERCHANT', w.fx.parties.FOOD);
      expect(shown(lines, sale)).toEqual(['Commissions 500', 'Ventes brutes 500']);
      expect(shown(lines, cancel)).toEqual(['Annulations -500', 'Commissions -500']);
    },
  );

  const written = async () => {
    const [row] = await w.owner<{ n: number }>(
      `SELECT count(*)::int AS n FROM journal_transaction WHERE ledger_id = $1`,
      [w.fx.ledgerId],
    );
    return row!.n;
  };

  // ADR-447 (liste fermée, `0163`) : une annulation ne s'annule plus, par aucune voie.
  it.each([
    ['API', (id: string) => reverse(id)],
    ['passerelle', (id: string) => reverseLikeEdge(id)],
  ])('annulation d’une annulation refusée, rien d’écrit (%s)', async (_voie, cancelWith) => {
    const cancel = await reverse(await sell(10));
    const before = await written();
    await expect(cancelWith(cancel)).rejects.toMatchObject({ code: 'CL001' });
    expect(await written()).toBe(before);
  });

  /**
   * Ligne d'avant `0163`, que la base ne produit plus : montage du propriétaire, déclencheurs
   * écartés pour sa seule transaction et sa seule session (`SET LOCAL`), lignes sans règle de
   * frais, comme l'API les écrivait.
   */
  const restoreLikeBefore0163 = (cancelId: string) =>
    withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [w.fx.parties.OPE]);
      const { rows } = await db.query<{ id: string }>(
        `SELECT post_transaction($1, 'REVERSAL', $2, now(), 'ONLINE',
                  (SELECT jsonb_agg(jsonb_build_object('account_id', account_id, 'amount', -amount)
                                    ORDER BY line_no) FROM posting WHERE transaction_id = $3),
                  $4, $3) AS id`,
        [w.fx.ledgerId, `WP16:montage:${randomUUID()}`, cancelId, w.fx.eventId],
      );
      await db.query('COMMIT');
      return rows[0]!.id;
    });

  it('annulation d’une annulation écrite avant 0163 : la nature vient de la vente', async () => {
    const sale = await sell(10);
    const restored = await restoreLikeBefore0163(await reverse(sale));
    const lines = await pages('MERCHANT', w.fx.parties.FOOD);
    expect(shown(lines, restored)).toEqual(['Annulations 6000', 'Commissions -720']);
    const bar = await sell(11);
    const barCancel = await reverse(bar);
    const barRestored = await restoreLikeBefore0163(barCancel);
    const organizer = await pages('ORGANIZER', w.fx.parties.ORG);
    expect(totals(organizer, [bar, barCancel, barRestored])['Ventes internes']).toBe(6000);
  });

  const csvRows = async (kind: string, party: string) => {
    const res = await w.get(w.eventPath(`/statements/${kind}?party_id=${party}&format=csv`));
    expect(res.status).toBe(200);
    return res.text
      .trim()
      .split('\r\n')
      .slice(1)
      .map((line) => {
        const [, type, label, amount, balance] = line.split(',');
        return { type, label, amount: Number(amount), balance: Number(balance) };
      });
  };

  it.each(['MERCHANT', 'ORGANIZER'] as const)(
    'relevé %s : CSV égal au JSON paginé ligne à ligne',
    async (kind) => {
      const party = kind === 'MERCHANT' ? w.fx.parties.FOOD : w.fx.parties.ORG;
      const json = await pages(kind, party, 3);
      const csv = await csvRows(kind, party);
      expect(json.some((l) => l.type === 'REVERSAL')).toBe(true);
      expect(csv.map((l) => [l.type, l.label, l.amount])).toEqual(
        json.map((l) => [l.type, l.label, l.amount]),
      );
    },
  );

  it('le total du relevé du commerçant égale le solde de son compte', async () => {
    const lines = await pages('MERCHANT', w.fx.parties.FOOD);
    const [account] = await w.owner<{ balance: string }>(
      `SELECT (-sum(p.amount))::text AS balance FROM posting p JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND a.code = $2`,
      [w.fx.ledgerId, `L-MCH-${w.fx.participations.FOOD}`],
    );
    const total = lines.reduce((sum, l) => sum + l.amount, 0);
    expect(total).toBe(Number(account!.balance));
    expect((await csvRows('MERCHANT', w.fx.parties.FOOD)).at(-1)!.balance).toBe(total);
  });

  /** Vente de 1 000 sans commission : deux lignes (portefeuille, commerçant). */
  async function plain(walletId: string, participationId: string) {
    const accounts = await w.owner<{ id: string; merchant: boolean }>(
      `SELECT id, purpose = 'MERCHANT' AS merchant FROM account
        WHERE ledger_id = $1 AND ((purpose = 'WALLET_PAID' AND wallet_id = $2)
          OR (purpose = 'MERCHANT' AND participation_id = $3))
        ORDER BY merchant`,
      [w.fx.ledgerId, walletId, participationId],
    );
    expect(accounts).toHaveLength(2);
    return accounts.map((a) => ({ account_id: a.id, amount: a.merchant ? -1000 : 1000 }));
  }
});
