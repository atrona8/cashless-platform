// Au plus 100 vendeurs actifs habilités par point de vente (mission AL, WP10 ; décision du porteur
// du 27/12/2026). La liste des vendeurs d'un terminal est bornée à 100 par le contrat : la base
// refuse, sous verrou, tout ce qui ferait dépasser (création, réactivation, habilitation, passage
// en ALL, nouveau point de vente). Un point de vente déjà au-dessus ne perd rien : seul l'ajout est
// refusé. Vendeurs en nombre posés directement par le propriétaire (amorçage).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { Client } from 'pg';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { seedPos, type SeededPos } from './vendor-fixtures';

jest.setTimeout(180_000);

const HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2VsZWN0$cGxhZm9uZC1kZS1jZW50LXZlbmRldXJz';

interface Merchant extends SeededPos {
  admin: TestPerson;
}

describe('Plafond de 100 vendeurs actifs par point de vente (WP10)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let organizerAdmin: TestPerson;

  const call = (person: TestPerson, method: 'post' | 'put' | 'patch', path: string, body: object) =>
    request(app.getHttpServer())
      [method](`/v1${path}`)
      .set('Authorization', `Bearer ${person.token}`)
      .set('Idempotency-Key', randomUUID())
      .send(body);
  const create = (m: Merchant) =>
    call(m.admin, 'post', `/merchants/${m.merchantId}/vendors`, { display_name: 'Nouveau' });
  const status = (m: Merchant, id: string, value: 'ACTIVE' | 'DISABLED') =>
    call(m.admin, 'post', `/vendors/${id}/status`, { status: value });
  const access = (m: Merchant, id: string, ...posIds: string[]) =>
    call(
      m.admin,
      'put',
      `/vendors/${id}/pos-access`,
      posIds.length === 0 ? { access: 'ALL' } : { access: 'SELECTED', pos_ids: posIds },
    );
  const createPos = (m: Merchant) =>
    call(
      organizerAdmin,
      'post',
      `/operators/${w.ops.a}/participations/${m.participationId}/points-of-sale`,
      { name: 'Point de vente de plus' },
    );
  const code = (res: { status: number; body: Record<string, unknown> }) => [
    res.status,
    res.body.code,
  ];
  const FULL = [409, 'CONFLICT_STATE'];

  const merchant = async (): Promise<Merchant> =>
    withOwner(async (db) => {
      const pos = await seedPos(db, { operatorId: w.ops.a, eventId: w.ids.eventA });
      const admin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: pos.merchantId }],
      });
      return { ...pos, admin };
    });
  const secondPos = async (m: Merchant): Promise<string> => {
    const posId = randomUUID();
    await withOwner((db) =>
      db.query(
        `INSERT INTO point_of_sale (id, operator_id, participation_id, name)
         VALUES ($1, $2, $3, $4)`,
        [posId, w.ops.a, m.participationId, `Second ${posId.slice(0, 8)}`],
      ),
    );
    return posId;
  };
  /** Vendeurs ALL posés sans passer par les fonctions (amorçage, ou état antérieur au plafond). */
  const fill = async (m: Merchant, n: number, vendorStatus = 'ACTIVE'): Promise<string[]> =>
    (
      await ownerRows<{ id: string }>(
        `INSERT INTO vendor (operator_id, merchant_id, display_name, pin_hash, status,
                             failed_attempts, created_by, created_at, updated_at)
         SELECT $1, $2, 'Vendeur ' || g, $3, $4, 0, $5, now(), now()
           FROM generate_series(1, $6) g
         RETURNING id`,
        [w.ops.a, m.merchantId, HASH, vendorStatus, w.operatorAdminA.userId, n],
      )
    ).map((row) => row.id);
  /** Vendeurs actifs habilités sur un point de vente, comme la liste d'un terminal les compte. */
  const counted = async (posId: string): Promise<number> => {
    const [row] = await ownerRows<{ n: number }>(
      `SELECT count(*)::int AS n
         FROM vendor v
         JOIN merchant_participation mp ON mp.merchant_id = v.merchant_id
         JOIN point_of_sale p ON p.participation_id = mp.id AND p.id = $1
        WHERE v.status = 'ACTIVE' AND (v.pos_access = 'ALL' OR EXISTS (
          SELECT 1 FROM vendor_pos_authorization a
           WHERE a.vendor_id = v.id AND a.pos_id = p.id AND a.revoked_at IS NULL))`,
      [posId],
    );
    return row!.n;
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      organizerAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerA }],
      });
    });
    app = await createTestApp({ identity: w.idp, vendorPin: true });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('création : le centième est admis, le suivant refusé, rien d’écrit', async () => {
    const m = await merchant();
    await fill(m, 99);
    expect((await create(m)).status).toBe(201);
    const refused = await create(m);
    expect(code(refused)).toEqual(FULL);
    expect(String(refused.body.detail)).toContain('100 vendeurs');
    expect(await counted(m.posId)).toBe(100);
    const [rows] = await ownerRows<{ n: number }>(
      'SELECT count(*)::int AS n FROM vendor WHERE merchant_id = $1',
      [m.merchantId],
    );
    expect(rows!.n).toBe(100);
  });

  it('réactivation refusée au-delà ; admise une fois une place libérée', async () => {
    const m = await merchant();
    const [first] = await fill(m, 100);
    const [off] = await fill(m, 1, 'DISABLED');
    expect(code(await status(m, off!, 'ACTIVE'))).toEqual(FULL);
    expect((await status(m, first!, 'DISABLED')).status).toBe(200);
    expect((await status(m, off!, 'ACTIVE')).status).toBe(200);
    expect(await counted(m.posId)).toBe(100);
  });

  it('habilitation et passage en ALL : seul l’ajout sur un point de vente plein est refusé', async () => {
    const m = await merchant();
    const pos2 = await secondPos(m);
    const [x] = await fill(m, 100);
    // Retrait d'un point de vente : toujours admis.
    expect((await access(m, x!, pos2)).status).toBe(200);
    expect([await counted(m.posId), await counted(pos2)]).toEqual([99, 100]);
    // Le nouveau vendeur (ALL) ferait 101 sur le second point de vente.
    expect(code(await create(m))).toEqual(FULL);
    const [y] = await fill(m, 1); // état antérieur au plafond : 100 et 101
    expect(code(await access(m, x!))).toEqual(FULL);
    expect(code(await access(m, x!, m.posId, pos2))).toEqual(FULL);
    expect(code(await access(m, x!, m.posId))).toEqual(FULL);
    expect((await access(m, x!, pos2)).status).toBe(200);
    expect((await access(m, y!, m.posId)).status).toBe(200);
    expect([await counted(m.posId), await counted(pos2)]).toEqual([100, 100]);
    // Un vendeur désactivé ne compte pas : son habilitation s'écrit, sa réactivation est jugée.
    const [off] = await fill(m, 1, 'DISABLED');
    expect((await access(m, off!, m.posId)).status).toBe(200);
    expect(code(await status(m, off!, 'ACTIVE'))).toEqual(FULL);
  });

  it('déjà au-dessus : rien n’est retiré ni tronqué, seul l’ajout est refusé', async () => {
    const m = await merchant();
    const [a, b] = await fill(m, 105);
    expect((await status(m, a!, 'ACTIVE')).status).toBe(200);
    expect((await access(m, a!)).status).toBe(200);
    expect((await access(m, a!, m.posId)).status).toBe(200);
    expect((await status(m, b!, 'DISABLED')).status).toBe(200);
    expect(code(await create(m))).toEqual(FULL);
    expect(code(await status(m, b!, 'ACTIVE'))).toEqual(FULL);
    expect(code(await createPos(m))).toEqual(FULL);
    expect(await counted(m.posId)).toBe(104);
  });

  it('nouveau point de vente : refusé si les vendeurs ALL actifs du commerçant dépassent 100', async () => {
    const m = await merchant();
    const ids = await fill(m, 101);
    await fill(m, 3, 'DISABLED');
    expect(code(await createPos(m))).toEqual(FULL);
    // Un vendeur SELECTED ne compte pas sur un point de vente neuf.
    expect((await access(m, ids[0]!, m.posId)).status).toBe(200);
    expect((await createPos(m)).status).toBe(201);
  });

  it('6 créations simultanées au bord de 100 : une seule passe', async () => {
    const m = await merchant();
    await fill(m, 99);
    const results = await Promise.all(Array.from({ length: 6 }, () => create(m)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409, 409]);
    expect(await counted(m.posId)).toBe(100);
  });

  // Deux connexions : la seconde écriture attend la première et la voit.
  const race = async (
    first: (db: Client) => Promise<unknown>,
    second: (db: Client) => Promise<unknown>,
  ): Promise<string> =>
    withOwner((one) =>
      withOwner(async (two) => {
        for (const db of [one, two]) {
          await db.query('BEGIN');
          await db.query("SELECT set_config('app.operator_id', $1, true)", [w.ops.a]);
        }
        await first(one);
        let settled = false;
        const pending = second(two)
          .then(
            () => 'admis',
            (error: { code?: string }) => String(error.code),
          )
          .finally(() => (settled = true));
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(settled).toBe(false);
        await one.query('COMMIT');
        const outcome = await pending;
        await two.query('ROLLBACK');
        return outcome;
      }),
    );
  const sqlCreate = (m: Merchant) => (db: Client) =>
    db.query('SELECT create_vendor($1, $2, $3, $4)', [
      m.merchantId,
      'Concurrent',
      HASH,
      m.admin.userId,
    ]);
  const sqlStatus = (m: Merchant, id: string) => (db: Client) =>
    db.query("SELECT set_vendor_status($1, 'ACTIVE', $2)", [id, m.admin.userId]);
  const sqlAccess = (m: Merchant, id: string, posId: string) => (db: Client) =>
    db.query("SELECT set_vendor_pos_access($1, 'SELECTED', ARRAY[$2::uuid], $3)", [
      id,
      posId,
      m.admin.userId,
    ]);
  const sqlPos = (m: Merchant) => (db: Client) =>
    db.query(
      `INSERT INTO point_of_sale (operator_id, participation_id, name) VALUES ($1, $2, $3)`,
      [w.ops.a, m.participationId, `Concurrent ${randomUUID().slice(0, 8)}`],
    );

  it('création puis réactivation concurrentes : la seconde compte la première', async () => {
    const m = await merchant();
    await fill(m, 99);
    const [off] = await fill(m, 1, 'DISABLED');
    expect(await race(sqlCreate(m), sqlStatus(m, off!))).toBe('CL170');
  });

  it('réactivation puis création concurrentes', async () => {
    const m = await merchant();
    await fill(m, 99);
    const [off] = await fill(m, 1, 'DISABLED');
    expect(await race(sqlStatus(m, off!), sqlCreate(m))).toBe('CL170');
  });

  it('deux habilitations concurrentes sur le même point de vente', async () => {
    const m = await merchant();
    const pos2 = await secondPos(m);
    const ids = await fill(m, 101);
    const [a, b] = ids;
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query(
        `INSERT INTO vendor_pos_authorization (operator_id, vendor_id, pos_id, granted_by)
         SELECT $1, x, $2, $3 FROM unnest($4::uuid[]) x`,
        [w.ops.a, m.posId, m.admin.userId, [a, b]],
      );
      await db.query(`UPDATE vendor SET pos_access = 'SELECTED' WHERE id = ANY ($1::uuid[])`, [
        [a, b],
      ]);
      await db.query('COMMIT');
    });
    expect([await counted(m.posId), await counted(pos2)]).toEqual([101, 99]);
    expect(await race(sqlAccess(m, a!, pos2), sqlAccess(m, b!, pos2))).toBe('CL170');
  });

  it('nouveau point de vente et création concurrents, dans les deux ordres', async () => {
    const m = await merchant();
    await fill(m, 100);
    const [off] = await fill(m, 1, 'DISABLED');
    await withOwner((db) =>
      db.query(
        `UPDATE vendor SET status = 'DISABLED'
          WHERE id = (SELECT id FROM vendor
                       WHERE merchant_id = $1 AND status = 'ACTIVE' LIMIT 1)`,
        [m.merchantId],
      ),
    );
    expect(await race(sqlStatus(m, off!), sqlPos(m))).toBe('admis');
    const full = await merchant();
    await fill(full, 100);
    const [spare] = await fill(full, 1, 'DISABLED');
    await withOwner((db) => db.query('DELETE FROM point_of_sale WHERE id = $1', [full.posId]));
    // Sans point de vente, rien à compter : la réactivation passe, puis le point de vente est
    // refusé.
    expect(await race(sqlStatus(full, spare!), sqlPos(full))).toBe('CL170');
    expect(await race(sqlPos(m), sqlCreate(m))).toBe('CL170');
  });
});
