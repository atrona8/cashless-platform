// Intégration : caution figée après la sortie de DRAFT de l'événement du lot (mission RS, WP13 ; FR-202 ;
// ADR-412, ADR-411 ; SPEC §7.9). La règle est dans la base (`CL097`, migration 0139) : l'API ne la recopie pas, elle
// la traduit en `409 DEPOSIT_FROZEN` par `sqlstate-map.ts`.
import { withOwner } from '../../support/db';
import { client, createBatchWorld, KEY, rows, type BatchWorld } from './batch-fixtures';

describe('caution figée après la publication', () => {
  let w: BatchWorld;
  let api: ReturnType<typeof client>;
  const A = () => `/v1/operators/${w.ops.a}/media-batches`;
  const create = async (body: object) => {
    const res = await api.post(w.orgAdmin, A(), {
      organizer_id: w.ids.a1,
      kind: 'PUBLIC',
      quantity: 50,
      key_index: KEY.shared,
      event_id: w.ids.eventA1bis,
      ...body,
    });
    expect(res.status).toBe(201);
    return res.body as { batch_id: string };
  };

  beforeAll(async () => {
    w = await createBatchWorld();
    api = client(w);
  });

  afterAll(async () => {
    await w.app.close();
  });

  it('événement en DRAFT : la caution change ; événement LIVE : 409 DEPOSIT_FROZEN, rien n’est modifié', async () => {
    const batch = await create({ deposit_amount: 500, deposit_mode: 'SEPARATE' });
    const url = `${A()}/${batch.batch_id}`;
    const draft = await api.patch(w.orgAdmin, url, { deposit_amount: 700 });
    expect(draft.status).toBe(200);
    expect(draft.body.deposit_amount).toBe(700);

    // Publication simulée : l'événement quitte DRAFT (event.published_at n'existe pas encore, SPEC §7.9).
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.event_status_change', 'on', false)`);
      await db.query(`UPDATE event SET status = 'LIVE' WHERE id = $1`, [w.ids.eventA1bis]);
    });

    const frozen = await api.patch(w.orgAdmin, url, { deposit_amount: 900 });
    expect(frozen.status).toBe(409);
    expect(frozen.body.code).toBe('DEPOSIT_FROZEN');
    const mode = await api.patch(w.orgAdmin, url, { deposit_mode: 'FROM_BALANCE' });
    expect(mode.status).toBe(409);
    expect(mode.body.code).toBe('DEPOSIT_FROZEN');
    const retire = await api.patch(w.orgAdmin, url, { deposit_amount: 0, deposit_mode: null });
    expect(retire.status).toBe(409);
    expect(retire.body.code).toBe('DEPOSIT_FROZEN');
    expect(
      await rows(
        `SELECT deposit_amount::int AS a, deposit_mode AS m FROM media_batch WHERE id = $1`,
        [batch.batch_id],
      ),
    ).toEqual([{ a: 700, m: 'SEPARATE' }]);
    // Aucun journal d'une modification qui n'a pas eu lieu.
    expect(
      await rows(
        `SELECT count(*)::int AS n FROM audit_log WHERE object_id = $1 AND action = 'MEDIA_BATCH_UPDATED'`,
        [batch.batch_id],
      ),
    ).toEqual([{ n: 1 }]);
  });

  it('un autre champ du lot reste modifiable après la publication (seule la caution est figée)', async () => {
    const batch = await create({});
    const res = await api.patch(w.orgAdmin, `${A()}/${batch.batch_id}`, {
      print_order_ref: 'BC-9',
    });
    expect(res.status).toBe(200);
    expect(res.body.print_order_ref).toBe('BC-9');
  });
});
