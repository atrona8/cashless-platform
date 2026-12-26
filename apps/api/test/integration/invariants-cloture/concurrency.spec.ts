// Mission 9b, WP14 (T063) : concurrence et invariants de la clôture, vus par ce qui est ÉCRIT (transactions, lignes,
// états), jamais par le nombre de réponses. Trois blocs :
//   1. NFR-001, étapes de clôture : 50 exécutions simultanées d'une même étape (50 clés), 50 rejeux d'une même clé.
//   2. NFR-001, versements (lignes PLATFORM et LEGAL) : 50 validations d'un même lot, 50 saisies
//      puis 50 validations d'un résultat, 50 rejeux d'une demande.
//   3. SC-002 : versement au-delà du droit net (seul, par cumul de deux lots, après un FAILED recrédité) et lot
//      validé par son auteur : 100 % refusés, aucune écriture.
// Le 4e bloc (décision 14, recrédit d'un remboursement et rapprochement) est retiré avec les demandes de
// remboursement (mission B, C-006). Invariants de data-model.md 1 à 3 vérifiés à la fin de chaque bloc.
import { randomUUID } from 'node:crypto';
import { ownerRows } from '../../support/media-fixtures';
import { createClosingWorld, type ClosingWorld } from '../closing/closing-world';
import { PayoutWorld } from '../payouts/payout-fixtures';

jest.setTimeout(600_000);

describe('clôture : étapes concurrentes (NFR-001)', () => {
  let w: ClosingWorld;
  beforeAll(async () => {
    w = await createClosingWorld();
    await w.toSettling();
  });
  afterAll(async () => w.close());

  const unbalanced = () =>
    w.owner(
      `SELECT transaction_id FROM posting WHERE ledger_id = $1 GROUP BY transaction_id HAVING sum(amount) <> 0`,
      [w.fx.ledgerId],
    );

  it('50 exécutions simultanées de la même étape (50 clés) : une seule série d’écritures, aucun 500', async () => {
    const results = await Promise.all(
      Array.from({ length: 50 }, () => w.post('/closing-steps/BREAKAGE')),
    );
    expect(results.filter((r) => r.status >= 500)).toEqual([]);
    expect(results.filter((r) => r.status !== 200)).toEqual([]);
    expect(new Set(results.map((r) => JSON.stringify(r.body))).size).toBe(1);
    expect((await w.counts()).closing).toBe(1);
  });

  it('50 rejeux d’une même clé sur l’étape suivante : une seule écriture de plus', async () => {
    const key = randomUUID();
    const before = await w.counts();
    const results = await Promise.all(
      Array.from({ length: 50 }, () => w.post('/closing-steps/DEPOSIT_FORFEIT', undefined, key)),
    );
    expect(results.filter((r) => r.status >= 500)).toEqual([]);
    expect(results.filter((r) => r.status === 200).length).toBeGreaterThan(0);
    // La caution acquise s'écrit sous la clé `deposit-forfeit:<support>` : une transaction de plus, pas cinquante.
    expect((await w.counts()).total).toBe(before.total + 1);
  });

  it('invariant 1 : une étape au plus une fois par événement ; grand livre équilibré', async () => {
    const rows = await w.owner<{ step: string; n: number }>(
      `SELECT step, count(*)::int AS n FROM closing_step WHERE event_id = $1 GROUP BY step`,
      [w.fx.eventId],
    );
    expect(rows.every((r) => r.n === 1)).toBe(true);
    expect(rows.map((r) => r.step).sort()).toEqual(['BREAKAGE', 'DEPOSIT_FORFEIT']);
    expect(await unbalanced()).toEqual([]);
  });
});

describe('versements : concurrence (NFR-001) et refus (SC-002)', () => {
  let p: PayoutWorld;
  beforeAll(async () => {
    p = await PayoutWorld.create();
  }, 300_000);
  afterAll(async () => {
    await p.close();
  });
  afterEach(async () => {
    expect(await p.unbalanced()).toBe(0);
  });

  const PAYEES = ['PLATFORM', 'LEGAL'] as const;
  const exceeds = (res: { status: number; body: Record<string, unknown> }) =>
    res.status === 409 && res.body.code === 'PAYOUT_EXCEEDS_ENTITLEMENT';

  it('NFR-001 : 50 validations simultanées d’un même lot : une transaction PAYOUT_INITIATED, un jeu de lignes', async () => {
    const royalty = await p.payee('PLATFORM', 20_000);
    const legal = await p.payee('LEGAL', 20_000);
    const asked = await p.request([p.line(royalty, 5_000), p.line(legal, 7_000)]);
    const id = String(asked.body.approval_request_id);
    const before = await p.txCount('PAYOUT_INITIATED');
    const all = await Promise.all(Array.from({ length: 50 }, () => p.approve(id)));
    expect(all.filter((r) => r.status >= 500)).toEqual([]);
    expect(all.filter((r) => r.status === 200 && r.body.status === 'EXECUTED')).toHaveLength(1);
    expect(await p.txCount('PAYOUT_INITIATED')).toBe(before + 1);
    expect(await p.payoutsOf(id)).toHaveLength(2);
    expect([await p.balance(royalty), await p.balance(legal)]).toEqual([15_000, 13_000]);
  });

  it('NFR-001 : 50 saisies puis 50 validations d’un même versement : un seul PAYOUT_CONFIRMED, un seul changement d’état (invariant 3)', async () => {
    const m = await p.payee('PLATFORM', 10_000);
    const { id } = await p.batch([p.line(m, 4_000)]);
    const payout = (await p.payoutsOf(id))[0]!.id;
    const before = await p.txCount('PAYOUT_CONFIRMED');
    const entered = await Promise.all(
      Array.from({ length: 50 }, () =>
        p.enter(payout, { outcome: 'CONFIRMED', external_reference: 'REF-W14' }),
      ),
    );
    expect(entered.filter((r) => r.status !== 200 || r.body.result_entry_no !== 1)).toEqual([]);
    const validated = await Promise.all(Array.from({ length: 50 }, () => p.validate(payout)));
    expect(validated.filter((r) => r.status === 200)).toHaveLength(1);
    expect(validated.filter((r) => r.status === 409)).toHaveLength(49);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(before + 1);
    // Un résultat contraire après coup : refusé, état et écritures inchangés.
    const late = await p.enter(payout, { outcome: 'FAILED', failure_reason: 'tardif' });
    expect(late.status).toBe(409);
    expect((await p.payoutsOf(id))[0]!.status).toBe('CONFIRMED');
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(before + 1);
    expect(await p.balance(m)).toBe(6_000);
  });

  it('NFR-001 : 50 rejeux de la même clé de demande : une seule demande', async () => {
    const m = await p.payee('PLATFORM', 5_000);
    const key = randomUUID();
    const lines = [p.line(m, 137)];
    const all = await Promise.all(
      Array.from({ length: 50 }, () => p.request(lines, p.w.operatorAdminA, key)),
    );
    expect(all.filter((r) => r.status >= 500)).toEqual([]);
    expect(all.filter((r) => r.status === 202).length).toBeGreaterThan(0);
    // Le bénéficiaire est partagé par la suite : la demande se reconnaît à son grand livre et à son
    // montant, qu'aucun autre test n'emploie.
    const rows = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM approval_request
        WHERE action = 'PAYOUT' AND payload->>'ledger_id' = $1 AND payload @> $2::jsonb`,
      [p.ledger, JSON.stringify({ lines: [{ amount: 137 }] })],
    );
    expect(rows[0]!.n).toBe(1);
  });

  it('SC-002 : au-delà du droit, seul, par cumul de deux lots, après un FAILED recrédité, ou par son auteur : 100 % refusés, aucune écriture', async () => {
    let attempts = 0;
    let refused = 0;
    const initiatedBefore = await p.txCount('PAYOUT_INITIATED');
    const confirmedBefore = await p.txCount('PAYOUT_CONFIRMED');
    let legit = 0;

    // (a) seul : un franc au-dessus du droit.
    for (let i = 0; i < 10; i++) {
      const m = await p.payee(PAYEES[i % 2]!, 10_000 + i);
      attempts++;
      if (exceeds(await p.request([p.line(m, 10_001 + i)]))) refused++;
    }

    // (b) cumul : deux lots demandés chacun dans la limite, validés en parallèle ; le second est
    // refusé à la validation.
    for (let i = 0; i < 6; i++) {
      const m = await p.payee(PAYEES[i % 2]!, 10_000);
      const a = await p.request([p.line(m, 6_000)]);
      const b = await p.request([p.line(m, 5_000)]);
      expect([a.status, b.status]).toEqual([202, 202]);
      const [ra, rb] = await Promise.all([
        p.approve(a.body.approval_request_id),
        p.approve(b.body.approval_request_id),
      ]);
      expect([ra.body.status, rb.body.status].sort()).toEqual(['EXECUTED', 'FAILED']);
      legit++;
      attempts++;
      const failed = ra.body.status === 'FAILED' ? ra : rb;
      if (failed.body.failure_code === 'PAYOUT_EXCEEDS_ENTITLEMENT') refused++;
      // Le droit ne devient jamais négatif : l'un des deux lots seulement est sorti.
      expect([4_000, 5_000]).toContain(await p.balance(m));
    }

    // (c) après un FAILED recrédité : le droit revient à sa valeur, pas au-delà.
    for (let i = 0; i < 6; i++) {
      const m = await p.payee(PAYEES[i % 2]!, 10_000);
      const { id } = await p.batch([p.line(m, 10_000)]);
      legit++;
      await p.settle((await p.payoutsOf(id))[0]!.id, 'FAILED', 'échec réseau');
      expect(await p.balance(m)).toBe(10_000);
      attempts++;
      if (exceeds(await p.request([p.line(m, 10_001)]))) refused++;
      // Le recrédit n'a rien ouvert de plus : un nouveau lot exact passe, le suivant est refusé.
      const again = await p.batch([p.line(m, 10_000)]);
      legit++;
      expect(again.approved.body.status).toBe('EXECUTED');
      attempts++;
      if (exceeds(await p.request([p.line(m, 1)]))) refused++;
    }

    // (d) lot validé par son auteur : refusé, rien d'écrit.
    for (let i = 0; i < 6; i++) {
      const m = await p.payee(PAYEES[i % 2]!, 3_000);
      const asked = await p.request([p.line(m, 1_000)]);
      attempts++;
      const self = await p.approve(asked.body.approval_request_id, p.w.operatorAdminA);
      if ([403, 409].includes(self.status) && self.body.status !== 'EXECUTED') refused++;
      expect(await p.payoutsOf(String(asked.body.approval_request_id))).toHaveLength(0);
      expect(await p.balance(m)).toBe(3_000);
    }

    expect({ attempts, refused }).toEqual({ attempts, refused: attempts });
    // Seules les écritures légitimes existent : (b) un lot par cas, (c) deux lots par cas.
    expect(await p.txCount('PAYOUT_INITIATED')).toBe(initiatedBefore + legit);
    expect(await p.txCount('PAYOUT_CONFIRMED')).toBe(confirmedBefore);
  });

  it('invariant 2 : les versements INITIATED n’ont jamais fait passer un droit sous zéro', async () => {
    // Le droit net courant (`party_position`) est déjà diminué des versements en cours : jamais
    // négatif. Le compte légal, sans titulaire, se lit à part.
    const negative = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n FROM party_position WHERE ledger_id = $1 AND net_claim < 0`,
      [p.ledger],
    );
    expect(negative[0]!.n).toBe(0);
    expect(await p.balance({ kind: 'LEGAL', partyId: p.w.ops.a })).toBeGreaterThanOrEqual(0);
  });
});
