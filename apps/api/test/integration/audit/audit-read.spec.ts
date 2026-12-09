// `GET /audit-events` (`listAuditEvents`, mission 14h WP04 ; FR-007, NFR-001, NFR-002, ADR-327) : périmètre par
// prestataire, lignes de la plateforme seules pour `PLATFORM_ADMIN`, filtres dans le SQL, pagination, colonnes.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const FORBIDDEN_KEYS = ['chain_key', 'seq', 'prev_hash', 'row_hash', 'operator_id'];

describe('GET /audit-events', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let operatorAdminB: TestPerson;
  const tag = `T${Date.now().toString(36)}`;
  const actor = randomUUID();
  const platformObject = `plateforme-${tag}`;
  const objectA = `objet-a-${tag}`;
  const objectB = `objet-b-${tag}`;
  let beforeSeed: string;
  let afterSeed: string;

  const get = (person: TestPerson, query = '') =>
    request(app.getHttpServer())
      .get(`/v1/audit-events${query}`)
      .set('Authorization', `Bearer ${person.token}`);

  const insert = (
    db: import('pg').Client,
    operatorId: string | null,
    objectId: string,
    extra: { action?: string; objectType?: string; actorId?: string | null } = {},
  ) =>
    db.query(
      `INSERT INTO audit_log (operator_id, actor_id, actor_role, action, object_type, object_id, before, after)
       VALUES ($1, $2, 'OPERATOR_ADMIN', $3, $4, $5, '{"a":1}'::jsonb, '{"a":2}'::jsonb)`,
      [
        operatorId,
        extra.actorId ?? null,
        extra.action ?? 'PROBE_ACTION',
        extra.objectType ?? 'PROBE',
        objectId,
      ],
    );

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      beforeSeed = (await db.query<{ t: string }>(`SELECT clock_timestamp()::text AS t`)).rows[0]!
        .t;
      await insert(db, null, platformObject);
      await insert(db, w.ops.a, objectA, { actorId: actor, action: 'ALPHA' });
      await insert(db, w.ops.a, `${objectA}-2`, { objectType: 'AUTRE' });
      for (let i = 0; i < 7; i += 1) await insert(db, w.ops.a, `${objectA}-p${i}`);
      await insert(db, w.ops.b, objectB);
      afterSeed = (await db.query<{ t: string }>(`SELECT clock_timestamp()::text AS t`)).rows[0]!.t;
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app?.close();
  });

  const objects = (res: request.Response): string[] =>
    (res.body.data as Array<{ object_id: string }>).map((row) => row.object_id);
  const mine = (res: request.Response, prefix: string): string[] =>
    objects(res).filter((id) => id?.startsWith(prefix));

  it('le prestataire A voit ses lignes, jamais celles de B ni de la plateforme', async () => {
    const res = await get(w.operatorAdminA, '?limit=200');
    expect(res.status).toBe(200);
    expect(contractViolations('AuditEventPage', res.body)).toEqual([]);
    const got = objects(res);
    expect(got).toContain(objectA);
    expect(got).not.toContain(objectB);
    expect(got).not.toContain(platformObject);
  });

  it('la plateforme voit les lignes sans prestataire, jamais celles de A ou de B (ADR-327)', async () => {
    const res = await get(w.platformAdmin, '?limit=200');
    expect(res.status).toBe(200);
    const got = objects(res);
    expect(got).toContain(platformObject);
    expect(got).not.toContain(objectA);
    expect(got).not.toContain(objectB);
  });

  it('chaque filtre réduit le résultat attendu', async () => {
    const base = `?limit=200&object_type=AUTRE`;
    expect(objects(await get(w.operatorAdminA, base))).toEqual([`${objectA}-2`]);
    expect(objects(await get(w.operatorAdminA, `?action=ALPHA&limit=200`))).toEqual([objectA]);
    expect(objects(await get(w.operatorAdminA, `?actor_id=${actor}&limit=200`))).toEqual([objectA]);
    expect(objects(await get(w.operatorAdminA, `?object_id=${objectA}-2&limit=200`))).toEqual([
      `${objectA}-2`,
    ]);
    const bounded = await get(
      w.operatorAdminA,
      `?from=${new Date(beforeSeed).toISOString()}&to=${new Date(afterSeed).toISOString()}&limit=200`,
    );
    expect(mine(bounded, objectA).length).toBe(9);
    const none = await get(
      w.operatorAdminA,
      `?to=${new Date(beforeSeed).toISOString()}&object_id=${objectA}`,
    );
    expect(objects(none)).toEqual([]);
    const combined = await get(w.operatorAdminA, `?action=ALPHA&object_type=AUTRE&limit=200`);
    expect(objects(combined)).toEqual([]);
  });

  it('`to` est exclu et `from` inclus', async () => {
    const all = await get(w.operatorAdminA, `?object_id=${objectA}`);
    const at = all.body.data[0].occurred_at as string;
    const upTo = await get(w.operatorAdminA, `?object_id=${objectA}&to=${at}`);
    expect(objects(upTo)).toEqual([]);
    const from = await get(w.operatorAdminA, `?object_id=${objectA}&from=${at}`);
    expect(objects(from)).toEqual([objectA]);
  });

  it('valeurs mal formées : 422', async () => {
    for (const query of [
      '?from=abc',
      '?to=2026-13-45',
      '?actor_id=x',
      `?action=${'a'.repeat(65)}`,
      `?object_type=${'a'.repeat(65)}`,
      `?object_id=${'a'.repeat(129)}`,
      '?limit=0',
      '?limit=201',
      '?cursor=forge',
      `?cursor=${Buffer.from('["x","y"]').toString('base64url')}`,
    ]) {
      const res = await get(w.operatorAdminA, query);
      expect([query, res.status]).toEqual([query, 422]);
    }
  });

  it('pagination sans perte ni doublon', async () => {
    const seen: string[] = [];
    let cursor = '';
    for (let page = 0; page < 20; page += 1) {
      const res = await get(
        w.operatorAdminA,
        `?limit=2&object_type=PROBE${cursor ? `&cursor=${cursor}` : ''}`,
      );
      expect(res.status).toBe(200);
      seen.push(...mine(res, objectA));
      if (!res.body.has_more) {
        expect(res.body.next_cursor).toBeNull();
        break;
      }
      cursor = res.body.next_cursor as string;
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toHaveLength(8);
  });

  it('aucune colonne de chaîne ni de prestataire dans la réponse', async () => {
    const res = await get(w.operatorAdminA, '?limit=200');
    const keys = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object')
        for (const [key, inner] of Object.entries(value)) {
          keys.add(key);
          if (key !== 'before' && key !== 'after') walk(inner);
        }
    };
    walk(res.body.data);
    for (const key of FORBIDDEN_KEYS) expect(keys.has(key)).toBe(false);
  });

  it('le prestataire B ne voit aucune ligne de A', async () => {
    const res = await get(operatorAdminB, '?limit=200');
    expect(res.status).toBe(200);
    expect(objects(res)).toContain(objectB);
    expect(JSON.stringify(res.body)).not.toContain(objectA);
    const probe = await get(operatorAdminB, `?object_id=${objectA}`);
    expect(objects(probe)).toEqual([]);
  });

  it('ORGANIZER_ADMIN, SUPERVISOR, MERCHANT_ADMIN : 403', async () => {
    for (const who of [w.organizerAdminA, w.supervisorA, w.cashierA]) {
      expect((await get(who)).status).toBe(403);
    }
  });

  it('sans jeton : 401', async () => {
    expect((await request(app.getHttpServer()).get('/v1/audit-events')).status).toBe(401);
  });

  const latency = process.env.SKIP_LATENCY ? it.skip : it;
  latency('latence p95 < 300 ms sur 20 appels', async () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const start = performance.now();
      const res = await get(w.operatorAdminA, '?limit=50');
      times.push(performance.now() - start);
      expect(res.status).toBe(200);
    }
    times.sort((a, b) => a - b);
    expect(times[Math.floor(times.length * 0.95) - 1]!).toBeLessThan(300);
  });
});
