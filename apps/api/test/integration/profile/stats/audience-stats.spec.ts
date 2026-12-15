// Intégration (mission K, WP08) : `GET /events/{event_id}/audience-stats` (spec.md récit 5 ;
// FR-011, FR-012, ADR-355). Grille de 18 cases lue sur la réponse HTTP : case de 1 à 4 masquée,
// aucun total ni marge, événement d'un autre organisateur (403) ou prestataire (404) refusé. Vraie
// base sous `cashless_app`.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../../support/app';
import { contractViolations } from '../../../support/contract-schema';
import { withOwner } from '../../../support/db';
import type { TestPerson } from '../../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../../support/media-fixtures';
import { createProfileCustomer, createProfileStaff } from '../profile-fixtures';

jest.setTimeout(120_000);

describe('statistiques du public (GET /events/{event_id}/audience-stats)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let adminB: TestPerson;
  let merchantAdminA: TestPerson;
  let organizerAdminOther: TestPerson; // ORGANIZER_ADMIN d'un autre organisateur du prestataire A
  let eventB = '';

  const get = (eventId: string, who: TestPerson | null) => {
    const req = request(app.getHttpServer()).get(`/v1/events/${eventId}/audience-stats`);
    return who ? req.set({ Authorization: `Bearer ${who.token}` }) : req;
  };
  const cell = (body: { cells: Array<Record<string, unknown>> }, band: string, sex: string) =>
    body.cells.find((c) => c.age_band === band && c.sex === sex);

  /**
   * Festivalier avec portefeuille sur le grand livre de l'événement A et un profil donné (posé par
   * le propriétaire).
   */
  async function seed(birthDate: string | null, sex: string | null, anonymized = false) {
    await withOwner(async (db) => {
      const c = await createProfileCustomer(db, w.ops.a);
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      await db.query(
        'INSERT INTO wallet (operator_id, ledger_id, customer_id) VALUES ($1, $2, $3)',
        [w.ops.a, w.ids.ledgerA, c.customerId],
      );
      await db.query(
        `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, anonymized_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [c.customerId, w.ops.a, birthDate, sex, anonymized ? new Date() : null],
      );
    });
  }

  beforeAll(async () => {
    w = await createMediaWorld();
    eventB = randomUUID();
    const organizer2 = randomUUID();
    await withOwner(async (db) => {
      adminB = await createProfileStaff(w.idp, db, w.ops.b);
      const merchant = (
        await db.query<{ id: string }>(
          `INSERT INTO party (kind, operator_id, legal_name, country_code, parent_id)
           VALUES ('MERCHANT', $1, 'Commerçant A', 'SN', $2) RETURNING id`,
          [w.ops.a, w.ids.organizerA],
        )
      ).rows[0]!.id;
      merchantAdminA = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchant }],
      });
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1,
          'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [organizer2, w.ops.a],
      );
      organizerAdminOther = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer2 }],
      });
      const profile = (
        await db.query<{ jurisdiction_id: string }>(
          'SELECT jurisdiction_id FROM event WHERE id = $1',
          [w.ids.eventA],
        )
      ).rows[0]!.jurisdiction_id;
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
          jurisdiction_id, funds_holder) VALUES ($1, $2, $3, 'Événement B', 'XOF', 'Africa/Dakar',
            $4, 'ORGANIZER')`,
        [eventB, w.ops.b, w.ids.organizerB, profile],
      );
      // Date de début fixe : l'âge est calculé à cette date.
      await db.query(`UPDATE event SET starts_at = '2026-07-01T10:00:00Z' WHERE id = $1`, [
        w.ids.eventA,
      ]);
    });
    // Récit 5 : 12 femmes de 18-24 ans, 3 hommes de 25-34 ans ; profils exclus : incomplet,
    // anonymisé.
    for (let i = 0; i < 12; i += 1) await seed('2005-03-10', 'FEMALE');
    for (let i = 0; i < 3; i += 1) await seed('1996-03-10', 'MALE');
    await seed(null, 'FEMALE');
    await seed('2005-03-10', null);
    await seed(null, null, true);
    // Bornes du seuil de 5 : 1 et 4 masquées, 5 visible (35-44 ans le 1er juillet 2026).
    await seed('1986-03-10', 'MALE');
    for (let i = 0; i < 4; i += 1) await seed('1986-03-10', 'UNDISCLOSED');
    for (let i = 0; i < 5; i += 1) await seed('1986-03-10', 'FEMALE');
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('récit 5 : 12 visible, 3 masqué, 18 cases, aucun total, conforme au contrat', async () => {
    for (const who of [w.organizerAdminA, w.operatorAdminA]) {
      const res = await get(w.ids.eventA, who);
      expect(res.status).toBe(200);
      expect(res.body.event_id).toBe(w.ids.eventA);
      expect(res.body.age_reference_date).toBe('2026-07-01');
      expect(res.body.min_cell_size).toBe(5);
      expect(res.body.cells).toHaveLength(18);
      expect(cell(res.body, '18_24', 'FEMALE')).toEqual({
        age_band: '18_24',
        sex: 'FEMALE',
        count: 12,
        masked: false,
      });
      expect(cell(res.body, '25_34', 'MALE')).toEqual({
        age_band: '25_34',
        sex: 'MALE',
        count: null,
        masked: true,
      });
      expect(cell(res.body, '55_PLUS', 'UNDISCLOSED')).toMatchObject({ count: 0, masked: false });
      expect(contractViolations('AudienceStats', res.body)).toEqual([]);
      expect(res.headers['cache-control']).toBe('no-store');
    }
  });

  it(
    'aucune clé de total ni de marge dans le corps, aucune case masquée avec un ' + 'nombre',
    async () => {
      const res = await get(w.ids.eventA, w.organizerAdminA);
      expect(Object.keys(res.body).sort()).toEqual([
        'age_reference_date',
        'cells',
        'event_id',
        'min_cell_size',
      ]);
      expect(JSON.stringify(res.body)).not.toMatch(/total|sum|margin/i);
      for (const c of res.body.cells) {
        expect(Object.keys(c).sort()).toEqual(['age_band', 'count', 'masked', 'sex']);
        if (c.masked) expect(c.count).toBeNull();
        else expect(c.count).not.toBeNull();
      }
    },
  );

  it(
    'ORGANIZER_ADMIN d un autre organisateur : 403 ; OPERATOR_ADMIN d un autre prestataire ' +
      ': 404',
    async () => {
      expect((await get(w.ids.eventA, organizerAdminOther)).status).toBe(403);
      expect((await get(w.ids.eventA, adminB)).status).toBe(404);
      expect((await get(eventB, w.operatorAdminA)).status).toBe(404);
      expect((await get(randomUUID(), w.operatorAdminA)).status).toBe(404);
    },
  );

  it('bornes du seuil : 1 et 4 masquées, 5 visible, sans total pour les déduire', async () => {
    const res = await get(w.ids.eventA, w.operatorAdminA);
    expect(res.status).toBe(200);
    expect(cell(res.body, '35_44', 'MALE')).toEqual({
      age_band: '35_44',
      sex: 'MALE',
      count: null,
      masked: true,
    });
    expect(cell(res.body, '35_44', 'UNDISCLOSED')).toEqual({
      age_band: '35_44',
      sex: 'UNDISCLOSED',
      count: null,
      masked: true,
    });
    expect(cell(res.body, '35_44', 'FEMALE')).toEqual({
      age_band: '35_44',
      sex: 'FEMALE',
      count: 5,
      masked: false,
    });
    // Les cases masquées ne laissent filtrer aucun nombre, ni dans la grille ni ailleurs.
    expect(JSON.stringify(res.body)).not.toMatch(/"count":(1|4)[,}]/);
    expect(contractViolations('AudienceStats', res.body)).toEqual([]);
  });

  it('rôles exclus et appel sans jeton : refusés en code exact', async () => {
    for (const who of [
      w.platformAdmin,
      merchantAdminA,
      w.supervisorA,
      w.cashierA,
      w.personalizerA,
    ]) {
      const res = await get(w.ids.eventA, who);
      expect([res.status, res.body.code]).toEqual([403, 'FORBIDDEN']);
    }
    const none = await get(w.ids.eventA, null);
    expect([none.status, none.body.code]).toEqual([401, 'UNAUTHENTICATED']);
  });
});
