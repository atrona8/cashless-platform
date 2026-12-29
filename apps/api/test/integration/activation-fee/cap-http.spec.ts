// Plafond anonyme, frais du moyen de paiement (AL WP20, ADR-441, point 8) : ce que rendent les
// routes quand la garde refuse. Le motif sert au back-office à dire pourquoi.
import { randomInt } from 'node:crypto';
import { withOwner } from '../../support/db';
import { createBatch } from '../../support/media-fixtures';
import { createPspWorld, type PspWorld } from '../psp-configurations/psp-config-fixtures';

jest.setTimeout(240_000);

describe('plafond anonyme : frais du moyen de paiement par les routes', () => {
  let w: PspWorld;
  let op: string;
  let org: string;
  const why = /dépassent ensemble le plafond/;

  beforeAll(async () => {
    w = await createPspWorld();
    op = w.fx.parties.OPE;
    org = w.fx.parties.ORG;
    const eventId = await w.createEvent();
    await withOwner((db) =>
      createBatch(db, {
        operatorId: op,
        organizerId: org,
        eventId: null,
        depositAmount: 2000,
        depositMode: 'FROM_BALANCE',
      }),
    );
    // 2 000 de caution tiennent sous 2 010 ; à 1,5 % au festivalier il faut payer 2 030.
    const [profile] = await w.owner<{ id: string }>(
      `INSERT INTO jurisdiction_profile (country_code, version, valid_from, breakage_destination,
              unidentified_max_balance)
       VALUES ('SN', $1, '2026-01-01', 'ORGANIZER', 2010) RETURNING id`,
      [randomInt(10_000, 2_000_000_000)],
    );
    await w.owner('UPDATE event SET jurisdiction_id = $2 WHERE id = $1', [eventId, profile!.id]);
  });
  afterAll(async () => {
    await w?.close();
  });

  const bearer = (value: string) =>
    w.api(w.op1, 'post', `/operators/${op}/organizers/${org}/config-versions`, {
      settings: { psp_fee_bearer: value },
    });

  it('activation d’une configuration PSP : demande FAILED qui dit pourquoi', async () => {
    const id = await w.createConfig(w.op1);
    await w.addFeeRule(w.op1, id);
    expect((await bearer('CUSTOMER')).status).toBe(201);
    const request = await w.requestChange(w.op1, id, { status: 'ACTIVE', compliance_ref: 'KYB' });
    const res = await w.approve(w.op2, request.approval_request_id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'FAILED', failure_code: 'VALIDATION_FAILED' });
    expect(res.body.failure_reason).toMatch(why);
    expect((await bearer('ORGANIZER')).status).toBe(201);
  });

  it('frais au festivalier refusés : 422 avec un motif, rien d’écrit', async () => {
    await w.activeConfig({ method: 'ORANGE_MONEY', provider: 'ORANGE_MONEY' });
    const count = () =>
      w.owner(`SELECT count(*)::int AS n FROM config_version WHERE scope_id = $1`, [org]);
    const before = await count();
    const res = await bearer('CUSTOMER');
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      reason: 'FIRST_CREDIT_OVER_CAP',
    });
    expect(res.body.detail).toMatch(why);
    expect(await count()).toEqual(before);
  });
});
