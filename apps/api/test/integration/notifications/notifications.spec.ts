// Notifications du personnel (mission 14m, WP05 ; COM-08) : portée = la personne du jeton, pagination, marquage lu
// idempotent et sans audit, notification d'autrui 404, personne de la plateforme : liste vide.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

describe('notifications du personnel', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const mine: string[] = [];
  let theirs: string;
  const who = (): TestPerson => w.organizerAdminA;

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const ins = async (user: string, no: number, at: string) =>
        (
          await db.query<{ id: string }>(
            `INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no, created_at)
             VALUES ($1, $2, 'CLOSING_REMINDER', $3, 'CLOSING', $4, $5) RETURNING id`,
            [w.ops.a, user, w.ids.eventA, no, at],
          )
        ).rows[0]!.id;
      for (let i = 1; i <= 3; i += 1)
        mine.push(await ins(who().userId, i, `2031-01-0${i}T10:00:00Z`));
      theirs = await ins(w.operatorAdminA.userId, 1, '2031-01-01T10:00:00Z');
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, p: TestPerson = who()) =>
    request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${p.token}`);
  const read = (id: string, p: TestPerson = who(), key: string = randomUUID()) =>
    request(app.getHttpServer())
      .post(`/v1/staff/me/notifications/${id}/read`)
      .set('Authorization', `Bearer ${p.token}`)
      .set('Idempotency-Key', key)
      .send({});

  it('liste de la personne seule, du plus récent au plus ancien, libellés sans texte stocké, conforme au contrat', async () => {
    const res = await get('/staff/me/notifications');
    expect(res.status).toBe(200);
    expect(res.body.data.map((n: { id: string }) => n.id)).toEqual([...mine].reverse());
    expect(res.body.data[0]).toMatchObject({
      kind: 'CLOSING_REMINDER',
      event_id: w.ids.eventA,
      expected_step: 'CLOSING',
      reminders_before_escalation: 3,
      read_at: null,
    });
    expect(JSON.stringify(res.body)).not.toContain(theirs);
    expect(contractViolations('StaffNotificationPage', res.body)).toEqual([]);
  });

  it('pagination par curseur ; limite hors bornes 400 ; curseur illisible 422', async () => {
    const p1 = await get('/staff/me/notifications?limit=2');
    expect(p1.body.data).toHaveLength(2);
    expect(p1.body.has_more).toBe(true);
    const p2 = await get(`/staff/me/notifications?limit=2&cursor=${p1.body.next_cursor}`);
    expect(p2.body.data.map((n: { id: string }) => n.id)).toEqual([mine[0]]);
    expect(p2.body.has_more).toBe(false);
    expect((await get('/staff/me/notifications?limit=0')).status).toBe(400);
    expect((await get('/staff/me/notifications?cursor=zzz')).status).toBe(422);
  });

  it('compte des non lues, marquage lu idempotent et sans audit', async () => {
    const before = await get('/staff/me/notifications/unread-count');
    expect(before.body).toEqual({ count: 3 });
    // Seulement ce que ce test touche : les lignes dont l'acteur est la personne du jeton ou dont l'objet est l'une de
    // ses notifications (la base est partagée avec d'autres suites qui écrivent au journal en parallèle).
    const audits = async () =>
      withOwner(async (db) =>
        Number(
          (
            await db.query<{ n: string }>(
              `SELECT count(*)::text AS n FROM audit_log
                WHERE actor_id = $1 OR approver_id = $1 OR object_id = ANY($2::text[])`,
              [who().userId, [...mine, theirs]],
            )
          ).rows[0]!.n,
        ),
      );
    const a0 = await audits();
    const key = randomUUID();
    const r1 = await read(mine[0]!, who(), key);
    expect(r1.status).toBe(200);
    expect(r1.body.read_at).not.toBeNull();
    const again = await read(mine[0]!);
    expect(again.status).toBe(200);
    expect(again.body.read_at).toBe(r1.body.read_at);
    expect(contractViolations('StaffNotification', r1.body)).toEqual([]);
    expect((await get('/staff/me/notifications/unread-count')).body).toEqual({ count: 2 });
    expect(await audits()).toBe(a0);
  });

  it('notification d’une autre personne ou inconnue ou identifiant illisible : 404 neutre, rien n’est marqué', async () => {
    for (const id of [theirs, randomUUID(), 'pas-un-uuid'])
      expect((await read(id)).status).toBe(404);
    const unread = await withOwner(
      async (db) =>
        (
          await db.query('SELECT 1 FROM staff_notification WHERE id = $1 AND read_at IS NULL', [
            theirs,
          ])
        ).rowCount,
    );
    expect(unread).toBe(1);
  });

  it('personne de la plateforme : liste vide, compte 0, marquage 404', async () => {
    const p = w.platformAdmin;
    expect((await get('/staff/me/notifications', p)).body).toEqual({
      data: [],
      next_cursor: null,
      has_more: false,
    });
    expect((await get('/staff/me/notifications/unread-count', p)).body).toEqual({ count: 0 });
    expect((await read(mine[1]!, p)).status).toBe(404);
  });

  it('sans jeton : 401', async () => {
    expect((await request(app.getHttpServer()).get('/v1/staff/me/notifications')).status).toBe(401);
  });
});
