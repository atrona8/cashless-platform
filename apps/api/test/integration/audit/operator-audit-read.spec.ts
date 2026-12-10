// `GET /operators/{operator_id}/audit-events` (`listOperatorAuditEvents`, mission 14m WP09 ; COM-06, FR-015, ADR-337) :
// lecture croisée par la plateforme, motif obligatoire, réauthentification récente, trace `AUDIT_READ_BY_PLATFORM` dans
// la chaîne du prestataire lu (une par page, même vide), motif jamais journalisé ni rendu.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

interface TraceAfter {
  reason: string;
  page_size: number;
  filters: Record<string, unknown>;
}

const REASON = 'Contr%C3%B4le%20de%20conformit%C3%A9%20demand%C3%A9%20par%20le%20r%C3%A9gulateur';
const REASON_DECODED = 'Contrôle de conformité demandé par le régulateur';

describe('GET /operators/{operator_id}/audit-events', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const tag = `T${Date.now().toString(36)}`;
  const objectA = `objet-a-${tag}`;
  const objectB = `objet-b-${tag}`;
  const nowS = () => Math.floor(Date.now() / 1000);

  const get = (
    token: string,
    operatorId: string,
    query = '',
    headers: Record<string, string> = { 'X-Audit-Reason': REASON },
  ) =>
    request(app.getHttpServer())
      .get(`/v1/operators/${operatorId}/audit-events${query}`)
      .set({ Authorization: `Bearer ${token}`, ...headers });
  const platform = (operatorId: string, query = '', headers?: Record<string, string>) =>
    get(w.platformAdmin.token, operatorId, query, headers);
  const traces = (operatorId: string) =>
    ownerRows<{
      id: string;
      actor_id: string | null;
      actor_role: string | null;
      after: TraceAfter;
    }>(
      `SELECT id::text AS id, actor_id, actor_role, after FROM audit_log a
        WHERE operator_id = $1 AND action = 'AUDIT_READ_BY_PLATFORM' ORDER BY a.id`,
      [operatorId],
    );
  const objects = (res: request.Response): string[] =>
    (res.body.data as Array<{ object_id: string }>).map((row) => row.object_id);

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const insert = (operatorId: string | null, objectId: string, action = 'PROBE_ACTION') =>
        db.query(
          `INSERT INTO audit_log (operator_id, action, object_type, object_id, after)
           VALUES ($1, $2, 'PROBE', $3, '{"a":2}'::jsonb)`,
          [operatorId, action, objectId],
        );
      await insert(w.ops.a, objectA);
      for (let i = 0; i < 3; i += 1) await insert(w.ops.a, `${objectA}-p${i}`, 'ALPHA');
      await insert(w.ops.b, objectB);
      await insert(null, `plateforme-${tag}`);
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('rend les lignes du seul prestataire visé, au schéma du contrat', async () => {
    const res = await platform(w.ops.a, '?limit=200');
    expect(res.status).toBe(200);
    expect(contractViolations('AuditEventPage', res.body)).toEqual([]);
    const got = objects(res);
    expect(got).toContain(objectA);
    expect(got).not.toContain(objectB);
    expect(got).not.toContain(`plateforme-${tag}`);
    for (const key of ['chain_key', 'seq', 'prev_hash', 'row_hash', 'operator_id'])
      expect(JSON.stringify(res.body)).not.toContain(`"${key}"`);
    const other = await platform(w.ops.b, '?limit=200');
    expect(objects(other)).toContain(objectB);
    expect(objects(other)).not.toContain(objectA);
  });

  it('chaque filtre est appliqué ; la pagination par curseur couvre toutes les lignes', async () => {
    expect(objects(await platform(w.ops.a, `?object_id=${objectA}&limit=200`))).toEqual([objectA]);
    const alpha = await platform(w.ops.a, '?action=ALPHA&limit=200');
    expect(objects(alpha).sort()).toEqual([0, 1, 2].map((i) => `${objectA}-p${i}`));
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: request.Response = await platform(
        w.ops.a,
        `?action=ALPHA&limit=2${cursor ? `&cursor=${cursor}` : ''}`,
      );
      expect(page.status).toBe(200);
      seen.push(...objects(page));
      cursor = page.body.next_cursor as string | null;
    } while (cursor);
    expect(seen.sort()).toEqual([0, 1, 2].map((i) => `${objectA}-p${i}`));
  });

  it('une trace AUDIT_READ_BY_PLATFORM par page lue, dans la chaîne du prestataire lu, avec le motif décodé', async () => {
    const beforeA = (await traces(w.ops.a)).length;
    const beforeB = (await traces(w.ops.b)).length;
    expect((await platform(w.ops.a, '?action=ALPHA&limit=2')).status).toBe(200);
    const after = await traces(w.ops.a);
    expect(after.length).toBe(beforeA + 1);
    const trace = after[after.length - 1]!;
    expect(trace.actor_id).toBe(w.platformAdmin.userId);
    expect(trace.actor_role).toBe('PLATFORM_ADMIN');
    expect(trace.after.reason).toBe(REASON_DECODED);
    expect(trace.after.page_size).toBe(2);
    expect(trace.after.filters.action).toBe('ALPHA');
    // Pas chez un autre prestataire.
    expect((await traces(w.ops.b)).length).toBe(beforeB);
    // Chaîne intacte : la ligne porte la séquence et l'empreinte posées par la base.
    const chain = await ownerRows<{ seq: string; row_hash: string | null }>(
      `SELECT seq::text, row_hash FROM audit_log WHERE id = $1::bigint`,
      [trace.id],
    );
    expect(chain[0]!.row_hash).toBeTruthy();
  });

  it('le prestataire voit la trace dans son propre journal (listAuditEvents)', async () => {
    await platform(w.ops.a, '?limit=1');
    const res = await request(app.getHttpServer())
      .get('/v1/audit-events?action=AUDIT_READ_BY_PLATFORM&limit=200')
      .set('Authorization', `Bearer ${w.operatorAdminA.token}`);
    expect(res.status).toBe(200);
    expect((res.body.data as unknown[]).length).toBeGreaterThan(0);
    // Chez un autre prestataire : seules ses propres traces (lues plus haut), jamais celles de A.
    const b = await withOwner(async (db) =>
      w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      }),
    );
    const resB = await request(app.getHttpServer())
      .get('/v1/audit-events?action=AUDIT_READ_BY_PLATFORM&limit=200')
      .set('Authorization', `Bearer ${b.token}`);
    expect((resB.body.data as unknown[]).length).toBe((await traces(w.ops.b)).length);
  });

  it('une page vide inscrit aussi une trace', async () => {
    const before = (await traces(w.ops.a)).length;
    const res = await platform(w.ops.a, `?object_id=inexistant-${tag}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect((await traces(w.ops.a)).length).toBe(before + 1);
  });

  it('motif absent, trop court, trop long ou mal encodé : 422 sans trace', async () => {
    const before = (await traces(w.ops.a)).length;
    const bad: Array<Record<string, string>> = [
      {},
      { 'X-Audit-Reason': 'court' },
      { 'X-Audit-Reason': '%20%20%20%20%20%20%20%20%20%20%20%20' },
      { 'X-Audit-Reason': 'a'.repeat(501) },
      { 'X-Audit-Reason': `%E0%A4${'a'.repeat(20)}` },
      { 'X-Audit-Reason': `${'a'.repeat(20)}%07` },
    ];
    for (const headers of bad) {
      const res = await platform(w.ops.a, '', headers);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('VALIDATION_FAILED');
    }
    // 500 caractères exactement : accepté.
    expect(
      (await platform(w.ops.a, '?limit=1', { 'X-Audit-Reason': 'a'.repeat(500) })).status,
    ).toBe(200);
    expect((await traces(w.ops.a)).length).toBe(before + 1);
  });

  it('filtre invalide : 422 sans trace', async () => {
    const before = (await traces(w.ops.a)).length;
    expect((await platform(w.ops.a, '?limit=0')).status).toBe(422);
    expect((await platform(w.ops.a, '?cursor=forge')).status).toBe(422);
    expect((await traces(w.ops.a)).length).toBe(before);
  });

  it('sans réauthentification récente : 401 REAUTH_REQUIRED, avant tout effet', async () => {
    const before = (await traces(w.ops.a)).length;
    const stale = await w.idp.accessToken(w.platformAdmin.subject, { auth_time: nowS() - 301 });
    const none = await w.idp.accessToken(w.platformAdmin.subject, { auth_time: undefined });
    for (const token of [stale, none]) {
      const res = await get(token, w.ops.a);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
    }
    expect((await traces(w.ops.a)).length).toBe(before);
  });

  it('rôle absent : 403 ; prestataire inconnu : 404 ; sans jeton : 401 ; aucune trace dans ces cas', async () => {
    const before = (await traces(w.ops.a)).length;
    for (const person of [w.operatorAdminA, w.organizerAdminA, w.supervisorA, w.cashierA]) {
      const res = await get(person.token, w.ops.a);
      expect(res.status).toBe(403);
    }
    const unknown = await platform(randomUUID());
    expect(unknown.status).toBe(404);
    expect(
      (await request(app.getHttpServer()).get(`/v1/operators/${w.ops.a}/audit-events`)).status,
    ).toBe(401);
    expect((await traces(w.ops.a)).length).toBe(before);
  });

  it('la lecture échoue si la trace ne peut pas être écrite (même transaction)', async () => {
    // Le prestataire existe pour la lecture mais l'écriture de la trace est refusée par la base : rien n'est rendu.
    await ownerRows(
      `CREATE OR REPLACE FUNCTION wp09_refuse_trace() RETURNS trigger LANGUAGE plpgsql AS $$
       BEGIN RAISE EXCEPTION 'trace refusée (test)' USING ERRCODE = 'P0001'; END $$`,
    );
    await ownerRows(
      `CREATE TRIGGER wp09_refuse_trace BEFORE INSERT ON audit_log FOR EACH ROW
         WHEN (NEW.action = 'AUDIT_READ_BY_PLATFORM') EXECUTE FUNCTION wp09_refuse_trace()`,
    );
    try {
      const before = (await traces(w.ops.a)).length;
      const res = await platform(w.ops.a, '?limit=5');
      expect(res.status).toBeGreaterThanOrEqual(500);
      expect(res.body.data).toBeUndefined();
      expect((await traces(w.ops.a)).length).toBe(before);
    } finally {
      await ownerRows('DROP TRIGGER IF EXISTS wp09_refuse_trace ON audit_log');
      await ownerRows('DROP FUNCTION IF EXISTS wp09_refuse_trace()');
    }
  });

  it('le motif n’est ni journalisé ni rendu : absent des sorties du processus et de la réponse', async () => {
    const secret = `Motif-secret-${randomUUID()}`;
    const chunks: string[] = [];
    const spies = (['stdout', 'stderr'] as const).map((name) => {
      const original = process[name].write.bind(process[name]);
      process[name].write = ((chunk: unknown, ...rest: unknown[]) => {
        chunks.push(String(chunk));
        return (original as (...args: unknown[]) => boolean)(chunk, ...rest);
      }) as typeof process.stdout.write;
      return () => {
        process[name].write = original;
      };
    });
    const logs: string[] = [];
    const consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => {
      const original = console[level];
      console[level] = (...args: unknown[]) => {
        logs.push(args.map(String).join(' '));
      };
      return () => {
        console[level] = original;
      };
    });
    let res: request.Response;
    try {
      res = await platform(w.ops.a, '?limit=1', { 'X-Audit-Reason': encodeURIComponent(secret) });
      // Refus aussi (422 : motif trop court) : le motif ne sort pas non plus.
      await platform(w.ops.a, '?limit=0', { 'X-Audit-Reason': encodeURIComponent(secret) });
    } finally {
      consoleSpies.forEach((restore) => restore());
      spies.forEach((restore) => restore());
    }
    expect(res.status).toBe(200);
    expect(res.text).not.toContain(secret);
    expect([...chunks, ...logs].join('\n')).not.toContain(secret);
    // Seule la ligne de trace du prestataire le porte.
    const rows = await ownerRows<{ n: string }>(
      `SELECT count(*)::text AS n FROM audit_log WHERE (coalesce(before::text, '') || coalesce(after::text, '')) LIKE $1`,
      [`%${secret}%`],
    );
    expect(Number(rows[0]!.n)).toBe(1);
    const idem = await ownerRows<{ n: string }>(
      `SELECT count(*)::text AS n FROM api_idempotency WHERE response_body::text LIKE $1`,
      [`%${secret}%`],
    );
    expect(Number(idem[0]!.n)).toBe(0);
  });
});
