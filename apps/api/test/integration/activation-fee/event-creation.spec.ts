// Frais d'activation : la garde du plafond anonyme vaut aussi à la création d'un événement
// (ADR-441, précision 8 : « quel que soit le réglage changé en dernier »). La caution d'un lot sans
// événement vaut pour tous les événements de son organisateur, ceux à venir compris.
import { randomUUID } from 'node:crypto';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import { call } from '../../support/http-call';
import { createBatch, ownerRows as rows } from '../../support/media-fixtures';

describe('plafond anonyme à la création d’un événement (ADR-441, précision 8)', () => {
  let c: CashWorld;

  beforeAll(async () => {
    c = await createCashWorld();
    // Lot de l'organisateur, sans événement : caution de 2 000 sur le solde.
    await withOwner((db) =>
      createBatch(db, {
        operatorId: c.w.ops.a,
        organizerId: c.w.ids.organizerA,
        eventId: null,
        depositAmount: 2000,
        depositMode: 'FROM_BALANCE',
      }),
    );
  }, 180_000);
  afterAll(async () => {
    await c.close();
  });

  const profile = async (cap: number) => {
    const id = randomUUID();
    await rows(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
              breakage_destination, unidentified_max_balance)
       VALUES ($1, 'SN', (1000000 + floor(random() * 1000000000))::int, '2026-01-01',
               'ORGANIZER', $2)`,
      [id, cap],
    );
    return id;
  };

  const create = async (name: string, cap: number) =>
    call(c.app, c.w.organizerAdminA, `/operators/${c.w.ops.a}/events`, {
      organizer_id: c.w.ids.organizerA,
      name,
      currency: 'XOF',
      timezone: 'Africa/Dakar',
      jurisdiction_id: await profile(cap),
      funds_holder: 'ORGANIZER',
    });

  // Bornés au prestataire du cas : la base est partagée avec les suites voisines.
  const counts = async () =>
    (
      await rows(
        `SELECT (SELECT count(*) FROM event WHERE operator_id = $1)::int AS events,
                (SELECT count(*) FROM ledger WHERE operator_id = $1)::int AS ledgers,
                (SELECT count(*) FROM account WHERE operator_id = $1)::int AS accounts,
                (SELECT count(*) FROM config_version WHERE operator_id = $1)::int AS versions,
                (SELECT count(*) FROM audit_log
                  WHERE operator_id = $1 AND action = 'EVENT_CREATED')::int AS audits`,
        [c.w.ops.a],
      )
    )[0];

  it('plafond sous la caution : 422 qui dit pourquoi, rien de créé à moitié', async () => {
    const before = await counts();
    const res = await create('Sous le plafond', 1999);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.detail).toContain('dépassent ensemble le plafond');
    expect(await counts()).toEqual(before);
  });

  it('plafond égal à la caution : événement créé', async () => {
    const res = await create('À égalité', 2000);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('DRAFT');
  });
});
