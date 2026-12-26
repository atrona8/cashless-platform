// Intégration : droits nets (route 5) et liste des versements (route 7) (mission 9b, lot WP08, T035
// et T037 ;
// FR-009, FR-011, NFR-004).
import { PayoutWorld, IBAN } from './payout-fixtures';

jest.setTimeout(120_000);

describe('droits nets et liste', () => {
  let p: PayoutWorld;
  beforeAll(async () => {
    p = await PayoutWorld.create();
  }, 240_000);
  afterAll(async () => {
    await p.close();
  });

  const entitlements = (who = p.w.operatorAdminA, query = '') =>
    p.bo('GET', `/ledgers/${p.ledger}/payout-entitlements${query}`, who);
  const find = (body: Record<string, unknown>, id: string) =>
    (body.data as Array<Record<string, unknown>>).find((e) => e.party_id === id);

  it('décision 8 : INITIATED laisse net_claim, monte pending_payouts, baisse available ; CONFIRMED et FAILED', async () => {
    const m = await p.payee('PLATFORM', 39_225);
    const row = async () => find((await entitlements()).body, m.partyId);
    expect(await row()).toMatchObject({
      party_kind: 'PLATFORM',
      net_claim: 39_225,
      pending_payouts: 0,
      available: 39_225,
    });
    const { id } = await p.batch([p.line(m, 30_000)]);
    const payout = (await p.payoutsOf(id))[0]!.id;
    expect(await row()).toMatchObject({
      net_claim: 39_225,
      pending_payouts: 30_000,
      available: 9_225,
    });
    expect((await p.request([p.line(m, 9_226)])).status).toBe(409);
    expect((await p.request([p.line(m, 9_225)])).status).toBe(202);
    // CONFIRMED : net_claim et pending_payouts baissent, available inchangé.
    await p.settle(payout, 'CONFIRMED', 'R');
    expect(await row()).toMatchObject({ net_claim: 9_225, pending_payouts: 0, available: 9_225 });
    // FAILED sur un second versement : retour à l'état d'avant.
    const second = await p.batch([p.line(m, 5_000)]);
    expect(await row()).toMatchObject({
      net_claim: 9_225,
      pending_payouts: 5_000,
      available: 4_225,
    });
    const p2 = (await p.payoutsOf(second.id))[0]!.id;
    await p.settle(p2, 'FAILED', 'échec');
    expect(await row()).toMatchObject({ net_claim: 9_225, pending_payouts: 0, available: 9_225 });
  });

  it('un droit nul reste listé, jamais négatif', async () => {
    const m = await p.payee('PLATFORM', 0);
    const body = (await entitlements()).body;
    expect(find(body, m.partyId)).toMatchObject({ net_claim: 0, available: 0 });
    // Droit du prestataire en créance : `available` reste à zéro.
    await p.fund('L-OPE-VERS', -500);
    expect(find((await entitlements()).body, p.w.ops.a)).toMatchObject({
      net_claim: -500,
      available: 0,
    });
    await p.fund('L-OPE-VERS', 500);
  });

  it('pages : curseur opaque, limite bornée, curseur illisible 400', async () => {
    await p.payee('PLATFORM', 100);
    const first = await entitlements(p.w.operatorAdminA, '?limit=1');
    expect(first.status).toBe(200);
    expect(first.body.has_more).toBe(true);
    const second = await entitlements(
      p.w.operatorAdminA,
      `?limit=1&cursor=${first.body.next_cursor}`,
    );
    expect((second.body.data as unknown[])[0]).not.toEqual((first.body.data as unknown[])[0]);
    expect((await entitlements(p.w.operatorAdminA, '?cursor=zzz')).status).toBe(400);
    expect((await entitlements(p.w.operatorAdminA, '?limit=0')).status).toBe(400);
  });

  it('rôles : organisateur, SUPERVISOR et CASHIER 403 ; grand livre d’un autre prestataire 404', async () => {
    for (const who of [p.w.organizerAdminA, p.w.supervisorA, p.w.cashierA]) {
      expect((await entitlements(who)).status).toBe(403);
      expect((await p.bo('GET', `/ledgers/${p.ledger}/payouts`, who)).status).toBe(403);
    }
    expect((await entitlements(p.operatorAdminB)).status).toBe(404);
    expect((await p.bo('GET', `/ledgers/${p.ledger}/payouts`, p.operatorAdminB)).status).toBe(404);
    // L'organisateur n'a plus de rôle de versement : refusé avant toute lecture (403).
    expect(
      (await p.bo('GET', `/ledgers/${p.ledger}/payout-entitlements`, p.organizerAdminB)).status,
    ).toBe(403);
  });

  it('FR-011 : la liste des versements ne porte jamais l’IBAN ni le numéro ; filtres status et lot', async () => {
    const m = await p.payee('PLATFORM', 10_000);
    const { id } = await p.batch([
      p.line(m, 4_000, { method: 'BANK_TRANSFER', msisdn: undefined, iban: IBAN }),
    ]);
    const list = await p.bo(
      'GET',
      `/ledgers/${p.ledger}/payouts?approval_request_id=${id}`,
      p.w.operatorAdminA,
    );
    expect(list.status).toBe(200);
    const data = list.body.data as Array<Record<string, unknown>>;
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({
      approval_request_id: id,
      beneficiary_party_id: m.partyId,
      amount: 4_000,
      method: 'BANK_TRANSFER',
      status: 'INITIATED',
      initiated_by: p.w.operatorAdminA.userId,
      approved_by: p.operatorAdmin2.userId,
    });
    expect(list.text).not.toContain(IBAN);
    expect(list.text).not.toContain('iban');
    expect(list.text).not.toContain('msisdn');
    const initiated = await p.bo(
      'GET',
      `/ledgers/${p.ledger}/payouts?status=INITIATED&limit=200`,
      p.w.operatorAdminA,
    );
    expect(initiated.status).toBe(200);
    expect(
      (await p.bo('GET', `/ledgers/${p.ledger}/payouts?status=NOPE`, p.w.operatorAdminA)).status,
    ).toBe(400);
    expect(
      (await p.bo('GET', `/ledgers/${p.ledger}/payouts?approval_request_id=xx`, p.w.operatorAdminA))
        .status,
    ).toBe(400);
  });

  it('NFR-004 : les routes 5 et 7 émettent le même nombre de requêtes pour 1 ou 50 lignes (pas de N+1)', async () => {
    for (let i = 0; i < 6; i++) {
      const m = await p.payee('PLATFORM', 1_000);
      await p.batch([p.line(m, 100)]);
    }
    const read5 = (limit: number) => async () => {
      expect((await entitlements(p.w.operatorAdminA, `?limit=${limit}`)).status).toBe(200);
    };
    const read7 = (limit: number) => async () => {
      const res = await p.bo(
        'GET',
        `/ledgers/${p.ledger}/payouts?limit=${limit}`,
        p.w.operatorAdminA,
      );
      expect(res.status).toBe(200);
    };
    for (const read of [read5, read7]) {
      await read(1)();
      const one = await p.countQueries(read(1));
      const many = await p.countQueries(read(50));
      expect(many).toBe(one);
    }
  });
});
