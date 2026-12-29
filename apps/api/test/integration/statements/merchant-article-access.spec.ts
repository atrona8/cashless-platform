// Droits du relevé par article (mission AL, lot WP16) : ceux de `getPartyStatement` pour un
// commerçant, par la même fonction. Le festival de référence donne aussi le recoupement avec ce
// relevé : ses ventes n'ont pas de détail d'article, leur total égale « Ventes brutes » et
// « Annulations ».
import { createStatementsWorld, expected, type StatementsWorld } from './statements-world';

jest.setTimeout(600_000);

describe('relevé par article : lecteurs et recoupement avec getPartyStatement', () => {
  let w: StatementsWorld;
  beforeAll(async () => {
    w = await createStatementsWorld();
    await w.replayTo(expected.after_closing.after_tx);
  });
  afterAll(async () => w.close());

  const path = (merchant?: string) =>
    w.eventPath(`/statements/merchant-articles${merchant ? `?party_id=${merchant}` : ''}`);
  const status = async (merchant: string | undefined, token?: string) =>
    (await w.get(path(merchant), token)).status;

  it('ventes et annulations égales à celles du relevé du commerçant', async () => {
    for (const key of ['FOOD', 'TEE', 'BAR'] as const) {
      const merchant = w.fx.parties[key];
      const party = await w.get(w.eventPath(`/statements/MERCHANT?party_id=${merchant}&limit=200`));
      const sum = (category: string) =>
        (party.body.data as Array<{ label: string; amount: number }>)
          .filter((l) => l.label === category)
          .reduce((total, l) => total + l.amount, 0);
      const res = await w.get(path(merchant));
      expect(res.status).toBe(200);
      const lines = res.body.data as Array<{ sold_amount: number; voided_amount: number }>;
      expect({
        sold: lines.reduce((total, l) => total + l.sold_amount, 0),
        voided: lines.reduce((total, l) => total + l.voided_amount, 0),
      }).toEqual({ sold: sum('Ventes brutes'), voided: 0 - sum('Annulations') });
      expect(sum('Ventes brutes')).toBeGreaterThan(0);
    }
  });

  it('MERCHANT_ADMIN : son commerçant seulement', async () => {
    const food = w.people.merchantFood.token;
    const { FOOD, TEE, BAR, ORG } = w.fx.parties;
    expect(await status(FOOD, food)).toBe(200);
    for (const other of [TEE, BAR, ORG, w.fx.participations.FOOD])
      expect(await status(other, food)).toBe(404);
    expect(await status(undefined, food)).toBe(404);
  });

  it('ORGANIZER_ADMIN et OPERATOR_ADMIN : leur portée ; un autre organisateur : 404', async () => {
    const { FOOD } = w.fx.parties;
    expect(await status(FOOD, w.fx.people.organizerAdmin.token)).toBe(200);
    expect(await status(FOOD, w.fx.people.operatorAdmin.token)).toBe(200);
    expect(await status(FOOD, w.people.foreignOrganizer.token)).toBe(404);
  });

  it('PLATFORM_ADMIN, SUPERVISOR, CASHIER : 403 ; sans jeton : 401', async () => {
    const { FOOD } = w.fx.parties;
    for (const person of [w.fx.people.platformAdmin, w.people.supervisor, w.people.cashier]) {
      expect(await status(FOOD, person.token)).toBe(403);
      // Le refus de rôle ne dépend pas de l'existence du commerçant.
      expect(await status('00000000-0000-4000-8000-000000000999', person.token)).toBe(403);
    }
    expect((await w.get(path(FOOD)).set('Authorization', '')).status).toBe(401);
  });

  it('commerçant sans participation à l’événement : 404', async () => {
    const [stray] = await w.owner<{ id: string }>(
      `INSERT INTO party (kind, operator_id, legal_name, parent_id)
       VALUES ('MERCHANT', $1, 'Sans stand',
         (SELECT id FROM party WHERE kind = 'ORGANIZER' AND operator_id = $1 ORDER BY id LIMIT 1))
       RETURNING id`,
      [w.fx.parties.OPE],
    );
    expect(await status(stray!.id)).toBe(404);
  });

  it('autre prestataire : 404, par notre chemin comme par le sien', async () => {
    const foreign = w.people.foreignOperator.token;
    const { FOOD, OPE } = w.fx.parties;
    expect(await status(FOOD, foreign)).toBe(404);
    const own = w.eventPath(
      `/statements/merchant-articles?party_id=${FOOD}`,
      w.people.foreignOperatorId,
    );
    expect((await w.get(own, foreign)).status).toBe(404);
    const theirs = `/v1/operators/${OPE}/events/${w.people.foreignOperatorEventId}/statements/merchant-articles?party_id=${FOOD}`;
    expect((await w.get(theirs)).status).toBe(404);
  });
});
