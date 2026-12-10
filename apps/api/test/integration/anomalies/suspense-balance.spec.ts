// Intégration : `getEventSuspenseBalance` (mission 14m, WP08 ; FR-013, NFR-004, ORG-15). Le solde rendu est celui du
// compte `S-ATTENTE` du grand livre de l'événement, comparé à la base ; portée : OPERATOR_ADMIN du prestataire,
// ORGANIZER_ADMIN de l'organisateur de l'événement ; tout le reste est un 404 identique ou un 403.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

describe('compte d’attente d’un événement (getEventSuspenseBalance)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let otherOrganizerAdmin: TestPerson; // organisateur du même prestataire, autre que celui de l'événement
  let operatorAdminB: TestPerson;

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const otherOrganizer = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [otherOrganizer, w.ops.a],
      );
      otherOrganizerAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: otherOrganizer }],
      });
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const read = (person: TestPerson, eventId: string = w.ids.eventA) =>
    request(app.getHttpServer())
      .get(`/v1/events/${eventId}/suspense-balance`)
      .set('Authorization', `Bearer ${person.token}`);
  const same = (body: Record<string, unknown>) => ({ ...body, instance: undefined });

  /** Solde de la base : somme des soldes du compte `S-ATTENTE` du grand livre de l'événement. */
  const dbBalance = async () =>
    Number(
      (
        await ownerRows<{ balance: string }>(
          `SELECT coalesce(sum(ab.balance), 0)::text AS balance FROM account a
             JOIN account_balance ab ON ab.account_id = a.id
            WHERE a.ledger_id = $1 AND a.code = 'S-ATTENTE'`,
          [w.ids.ledgerA],
        )
      )[0]!.balance,
    );

  it('rend le solde de la base, à zéro puis après une écriture en attente', async () => {
    const before = await read(w.operatorAdminA);
    expect(before.status).toBe(200);
    expect(contractViolations('EventSuspenseBalance', before.body)).toEqual([]);
    expect(before.body).toMatchObject({
      event_id: w.ids.eventA,
      ledger_id: w.ids.ledgerA,
      currency: 'XOF',
      account_code: 'S-ATTENTE',
      balance: await dbBalance(),
    });
    expect(before.body.is_zero).toBe(before.body.balance === 0);
    const start = before.body.balance as number;

    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      await db.query(
        `SELECT post_transaction($1, 'TOPUP', $2, now(), 'PSP_WEBHOOK', jsonb_build_array(
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', 1234::bigint),
           jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = 'L-OPE-PERTES'), 'amount', -1234::bigint)))`,
        [w.ids.ledgerA, `test-suspense:${randomUUID()}`],
      );
    });
    const after = await read(w.organizerAdminA);
    expect(after.status).toBe(200);
    expect(after.body.balance).toBe(start + 1234);
    expect(after.body.balance).toBe(await dbBalance());
    expect(after.body.is_zero).toBe(false);
  });

  it('hors portée : même 404 (autre organisateur, autre prestataire, inconnu)', async () => {
    const unknown = await read(w.operatorAdminA, randomUUID());
    expect(unknown.status).toBe(404);
    for (const person of [otherOrganizerAdmin, operatorAdminB]) {
      const res = await read(person);
      expect(res.status).toBe(404);
      expect(same(res.body)).toEqual(same(unknown.body));
    }
    expect((await read(w.operatorAdminA, 'pas-un-uuid')).status).toBe(404);
  });

  it('refuse les autres rôles (403) et l’absence de jeton (401)', async () => {
    for (const person of [w.supervisorA, w.cashierA, w.platformAdmin])
      expect((await read(person)).status).toBe(403);
    const res = await request(app.getHttpServer()).get(
      `/v1/events/${w.ids.eventA}/suspense-balance`,
    );
    expect(res.status).toBe(401);
  });
});
