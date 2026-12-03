// FR-001, FR-002, FR-004 : ordre et statut des étapes (six étapes, toutes en SETTLING, casse d'abord) ; accès (404, 403) ; conditions de passage.
import { createClosingWorld, type ClosingWorld } from './closing-world';

jest.setTimeout(300_000);

describe('ordre et conditions des étapes de clôture', () => {
  let w: ClosingWorld;
  beforeAll(async () => {
    w = await createClosingWorld();
    await w.replay(1, 24);
  });
  afterAll(async () => w.close());

  it('FR-001 : RECONCILING refusé avec une session de caisse ouverte (texte en français et en anglais)', async () => {
    const conditions = async (language: string) =>
      (await w.get('/status-conditions?to=RECONCILING').set('Accept-Language', language)).body as {
        code: string;
        met: boolean;
        detail: string;
      }[];
    // Le scénario a fermé l'événement (CLOSING) avec la session de caisse encore ouverte : condition non remplie.
    const fr = (await conditions('fr')).find((c) => c.code === 'NO_OPEN_CASH_SESSION');
    expect(fr).toMatchObject({ met: false });
    expect(fr!.detail).toMatch(/session de caisse/);
    const en = (await conditions('en')).find((c) => c.code === 'NO_OPEN_CASH_SESSION');
    expect(en!.detail).toMatch(/cash session/);
    const refused = await w.post('/status-transitions').send({ to: 'RECONCILING' });
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('CLOSING_CONDITION_NOT_MET');
    expect(refused.body.detail).toContain('NO_OPEN_CASH_SESSION');
    // Session en cours de fermeture (CLOSING) : même refus.
    await w.tamper(
      'cash_session',
      `UPDATE cash_session SET status = 'CLOSING', counted_amount = 0, expected_amount = 0,
              closed_by = opened_by WHERE event_id = $1`,
      [w.fx.eventId],
    );
    const closing = await w.post('/status-transitions').send({ to: 'RECONCILING' });
    expect([closing.status, closing.body.code]).toEqual([409, 'CLOSING_CONDITION_NOT_MET']);
    expect(closing.body.detail).toContain('NO_OPEN_CASH_SESSION');
  });

  it('FR-004 : étapes refusées hors phase et hors ordre, rien d’écrit', async () => {
    await w.replay(25, 29);
    const before = await w.counts();
    // L'événement est encore en CLOSING ou RECONCILING : aucune étape n'est permise.
    const early = await w.post('/closing-steps/BREAKAGE');
    expect(early.status).toBe(409);
    expect(early.body.code).toBe('CLOSING_CONDITION_NOT_MET');
    expect(early.body.detail).toMatch(/doit être en SETTLING/);
    expect(await w.counts()).toEqual(before);
  });

  it('FR-004 : étape sautée refusée 409, étape retirée ou inconnue 400, rien d’écrit', async () => {
    await w.settle();
    const before = await w.counts();
    for (const step of [
      'DEPOSIT_FORFEIT',
      'PROMO_EXPIRY',
      'PITCH_FEES',
      'OPERATOR_FEE',
      'PLATFORM_FEE',
    ]) {
      const res = await w.post(`/closing-steps/${step}`);
      expect({ step, status: res.status, code: res.body.code }).toEqual({
        step,
        status: 409,
        code: 'CLOSING_CONDITION_NOT_MET',
      });
    }
    expect((await w.post('/closing-steps/OPERATOR_FEE_REGULARIZATION')).status).toBe(400);
    expect((await w.get('/closing-steps/OPERATOR_FEE_REGULARIZATION/preview')).status).toBe(400);
    expect((await w.post('/closing-steps/NOPE')).status).toBe(400);
    expect((await w.get('/closing-steps/NOPE/preview')).status).toBe(400);
    expect(await w.counts()).toEqual(before);
  });

  it('FR-001, FR-002 : CLOSED refusé tant que les six étapes ne sont pas faites ; REFUND_WINDOW refusé', async () => {
    const refund = await w.post('/status-transitions').send({ to: 'REFUND_WINDOW' });
    expect(refund.status).toBe(422);
    const early = await w.post('/status-transitions').send({ to: 'CLOSED' });
    expect(early.status).toBe(409);
    expect(early.body.detail).toContain('CLOSING_STEPS_DONE');
  });

  it('six étapes en SETTLING dans l’ordre, la casse d’abord ; puis versements et CLOSED direct', async () => {
    expect((await w.post('/closing-steps/BREAKAGE')).status).toBe(200);
    const res = await w.post('/closing-steps/PITCH_FEES');
    expect(res.status).toBe(409);
    expect(res.body.detail).toMatch(/DEPOSIT_FORFEIT|PROMO_EXPIRY/);
    for (const step of [
      'DEPOSIT_FORFEIT',
      'PROMO_EXPIRY',
      'PITCH_FEES',
      'OPERATOR_FEE',
      'PLATFORM_FEE',
    ])
      expect((await w.post(`/closing-steps/${step}`)).status).toBe(200);
    await w.payOutMerchants();
    await w.replay(44, 46);
    const closed = await w.post('/status-transitions').send({ to: 'CLOSED' });
    expect([closed.status, closed.body.detail]).toEqual([200, undefined]);
  });

  it('FR-008 : grand livre LOCKED : relevé vide, étape refusée (409 CONFLICT_STATE)', async () => {
    const [ledger] = await w.owner<{ status: string }>('SELECT status FROM ledger WHERE id = $1', [
      w.fx.ledgerId,
    ]);
    expect(ledger!.status).toBe('LOCKED');
    const res = await w.get('/remaining-balances');
    expect(res.body).toMatchObject({
      wallet_count: 0,
      paid_total: 0,
      promo_total: 0,
    });
    const csv = await w.get('/remaining-balances?format=csv').buffer(true);
    expect(csv.text.trim()).toBe('wallet_id,paid,promo');
    const step = await w.post('/closing-steps/PITCH_FEES');
    expect([step.status, step.body.code]).toEqual([409, 'CONFLICT_STATE']);
  });

  it('accès : autre prestataire (404) ou organisateur non administré (403), aucune écriture', async () => {
    const before = await w.counts();
    const paths = ['/closing-steps', '/closing-steps/PITCH_FEES/preview', '/remaining-balances'];
    const foreign = await w.foreignOperator();
    for (const path of paths) expect((await w.get(path, foreign)).status).toBe(404);
    expect((await w.post('/closing-steps/PITCH_FEES', foreign)).status).toBe(404);
    const stranger = await w.stranger();
    for (const path of paths) expect((await w.get(path, stranger)).status).toBe(403);
    expect((await w.post('/closing-steps/PITCH_FEES', stranger)).status).toBe(403);
    expect(await w.counts()).toEqual(before);
  });
});
