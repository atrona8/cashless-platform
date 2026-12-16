// Intégration, vrai parallélisme : deux administrateurs se retirent en même temps (WP16, ADR-380, Q6). Le verrou de
// transaction par commerçant et le décompte laissent toujours au moins un administrateur actif.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

describe('retraits simultanés d’administrateurs du commerçant', () => {
  let w: MediaWorld;
  let app: INestApplication;

  beforeAll(async () => {
    w = await createMediaWorld();
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app.close();
  });

  async function shop(count: number) {
    const merchant = randomUUID();
    return withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
         VALUES ($1, 'MERCHANT', $2, 'Course', $3)`,
        [merchant, w.ops.a, w.ids.organizerA],
      );
      const admins: Array<{ person: TestPerson; assignmentId: string }> = [];
      for (let i = 0; i < count; i += 1) {
        const person = await w.idp.createPerson(db, {
          operatorId: w.ops.a,
          roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchant }],
        });
        const { rows } = await db.query<{ id: string }>(
          `SELECT id FROM role_assignment WHERE user_id = $1`,
          [person.userId],
        );
        admins.push({ person, assignmentId: rows[0]!.id });
      }
      return { merchant, admins };
    });
  }
  const remove = (who: TestPerson, merchant: string, assignment: string) =>
    request(app.getHttpServer())
      .post(`/v1/merchants/${merchant}/admins/${assignment}/remove`)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', randomUUID())
      .send();
  const active = (merchant: string) =>
    withOwner(async (db) =>
      Number(
        (
          await db.query(
            `SELECT count(*) FROM role_assignment WHERE scope_id = $1 AND role = 'MERCHANT_ADMIN'
                AND revoked_at IS NULL`,
            [merchant],
          )
        ).rows[0]!.count,
      ),
    );

  it('deux administrateurs : A retire B et B retire A ensemble, trois rondes : une réussite, un 409, jamais zéro', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { merchant, admins } = await shop(2);
      const [a, b] = admins as [(typeof admins)[0], (typeof admins)[0]];
      const results = await Promise.all([
        remove(a.person, merchant, b.assignmentId),
        remove(b.person, merchant, a.assignmentId),
      ]);
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 409]);
      expect(results.find((r) => r.status === 409)!.body.code).toBe('CONFLICT_STATE');
      expect(await active(merchant)).toBe(1);
    }
  });

  it('trois administrateurs : retraits croisés simultanés, jamais zéro', async () => {
    const { merchant, admins } = await shop(3);
    const [a, b, c] = admins as [(typeof admins)[0], (typeof admins)[0], (typeof admins)[0]];
    await Promise.all([
      remove(a.person, merchant, b.assignmentId),
      remove(b.person, merchant, c.assignmentId),
      remove(c.person, merchant, a.assignmentId),
    ]);
    expect(await active(merchant)).toBeGreaterThanOrEqual(1);
  });
});
