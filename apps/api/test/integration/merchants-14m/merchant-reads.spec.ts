// Intégration : `listMerchantPayouts` et `listMerchantAdmins` (mission 14m, WP08 ; FR-010, FR-011, NFR-004).
// Colonnes listées (jamais d'IBAN, de numéro, d'auteur, de lot), deux commerçants d'un même événement isolés,
// autre commerçant, autre prestataire et inconnu : même 404 ; pagination ; curseur forgé : 422 ; rôles : 403.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

const SECRET_IBAN = 'SN08SN0100152000048500003035';
const SECRET_MSISDN = '+221770000042';

describe('lectures du commerçant (versements, administrateurs)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let m1: string;
  let m2: string;
  let mB: string;
  let admin1: TestPerson;
  let admin1bis: TestPerson;
  let admin2: TestPerson;
  let adminB: TestPerson;
  const payouts: { m1: string[]; m2: string } = { m1: [], m2: '' };

  beforeAll(async () => {
    w = await createMediaWorld();
    [m1, m2, mB] = [randomUUID(), randomUUID(), randomUUID()];
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
           ($1, 'MERCHANT', $4, 'Commerçant 1', $6), ($2, 'MERCHANT', $4, 'Commerçant 2', $6),
           ($3, 'MERCHANT', $5, 'Commerçant B', $7)`,
        [m1, m2, mB, w.ops.a, w.ops.b, w.ids.organizerA, w.ids.organizerB],
      );
      const person = (
        operatorId: string,
        scope: string,
        name: string,
        extra: { status?: 'ACTIVE' | 'DISABLED' } = {},
      ) =>
        w.idp
          .createPerson(db, {
            operatorId,
            roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: scope }],
            ...extra,
          })
          .then(async (created) => {
            await db.query(`UPDATE app_user SET display_name = $2 WHERE id = $1`, [
              created.userId,
              name,
            ]);
            return created;
          });
      admin1 = await person(w.ops.a, m1, 'Awa Premier');
      admin1bis = await person(w.ops.a, m1, 'Binta Second');
      admin2 = await person(w.ops.a, m2, 'Cheikh Autre');
      adminB = await person(w.ops.b, mB, 'Dame Étranger');
      await person(w.ops.a, m1, 'Fatou Désactivée', { status: 'DISABLED' });
      // Une attribution révoquée ne se lit pas.
      const gone = await person(w.ops.a, m1, 'Eli Révoqué');
      await db.query(
        `UPDATE role_assignment SET revoked_at = now(), revoked_by = $2 WHERE user_id = $1`,
        [gone.userId, admin1.userId],
      );
      // Versements : deux au commerçant 1, un au commerçant 2, dans le même grand livre d'événement.
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      // Commerçants EXTERNES : un commerçant interne n'a pas d'administrateur propre (ADR-284, WP16).
      for (const merchant of [m1, m2]) {
        await db.query(
          `WITH p AS (
             INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type, payout_to)
             VALUES ($1, $2, $3, 'EXTERNAL', $3) RETURNING id)
           SELECT open_participation_account(id) FROM p`,
          [w.ops.a, w.ids.eventA, merchant],
        );
      }
      const tx = (
        await db.query<{ id: string }>(
          `SELECT post_transaction($1, 'TOPUP', $2, now(), 'PSP_WEBHOOK', jsonb_build_array(
             jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND purpose = 'BANK'), 'amount', 10::bigint),
             jsonb_build_object('account_id', (SELECT id FROM account WHERE ledger_id = $1 AND code = 'S-ATTENTE'), 'amount', -10::bigint))) AS id`,
          [w.ids.ledgerA, `test:${randomUUID()}`],
        )
      ).rows[0]!.id;
      const insert = async (
        beneficiary: string,
        amount: number,
        ageDays: number,
        done: boolean,
      ): Promise<string> => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, external_ref,
                               initiated_at, initiated_by, approved_by, initiated_tx_id, settled_tx_id,
                               msisdn, confirmed_by, confirmed_at)
           VALUES ($1, $2, $3, $4, 'WAVE', $5, $6, now() - make_interval(days => $7), $8, $9, $10, $11, $12, $13, $14)
           RETURNING id`,
          [
            w.ops.a,
            w.ids.ledgerA,
            beneficiary,
            amount,
            done ? 'CONFIRMED' : 'INITIATED',
            done ? 'WAVE-REF-1' : null,
            ageDays,
            w.operatorAdminA.userId,
            w.organizerAdminA.userId,
            tx,
            done ? tx : null,
            SECRET_MSISDN,
            done ? w.organizerAdminA.userId : null,
            done ? new Date().toISOString() : null,
          ],
        );
        return rows[0]!.id;
      };
      payouts.m1.push(await insert(m1, 5000, 1, true)); // le plus récent
      payouts.m1.push(await insert(m1, 7000, 3, false));
      payouts.m2 = await insert(m2, 9000, 2, false);
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (person: TestPerson, path: string) =>
    request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${person.token}`);
  const same = (body: Record<string, unknown>) => ({ ...body, instance: undefined });

  it('rend les versements du commerçant seulement, du plus récent au plus ancien, colonnes listées', async () => {
    const res = await get(admin1, `/merchants/${m1}/payouts`);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantPayoutPage', res.body)).toEqual([]);
    const data = res.body.data as Record<string, unknown>[];
    expect(data.map((p) => p.payout_id)).toEqual(payouts.m1);
    expect(data[0]).toMatchObject({
      amount: 5000,
      currency: 'XOF',
      status: 'CONFIRMED',
      method: 'WAVE',
      event_id: w.ids.eventA,
      event_name: 'Événement A',
    });
    expect(data[1]).toMatchObject({
      status: 'INITIATED',
      confirmed_at: null,
    });
    expect(Object.keys(data[0]!).sort()).toEqual(
      [
        'amount',
        'confirmed_at',
        'currency',
        'event_id',
        'event_name',
        'initiated_at',
        'method',
        'payout_id',
        'status',
      ].sort(),
    );
    const text = JSON.stringify(res.body);
    for (const secret of [
      'WAVE-REF-1',
      SECRET_IBAN,
      SECRET_MSISDN,
      payouts.m2,
      w.operatorAdminA.userId,
      w.organizerAdminA.userId,
    ])
      expect(text).not.toContain(secret);
    // Le second commerçant du même événement ne voit que le sien.
    const other = await get(admin2, `/merchants/${m2}/payouts`);
    expect((other.body.data as { payout_id: string }[]).map((p) => p.payout_id)).toEqual([
      payouts.m2,
    ]);
  });

  it('rend les administrateurs actifs : liste blanche de six clés (WP16), jamais d’identifiant de personne', async () => {
    const res = await get(admin1, `/merchants/${m1}/admins`);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantAdminPage', res.body)).toEqual([]);
    const data = res.body.data as Record<string, unknown>[];
    expect(data.map((a) => a.display_name).sort()).toEqual(['Awa Premier', 'Binta Second']);
    for (const row of data)
      expect(Object.keys(row).sort()).toEqual([
        'assignment_id',
        'can_remove',
        'can_resend_invitation',
        'display_name',
        'granted_at',
        'is_self',
      ]);
    const text = JSON.stringify(res.body);
    for (const secret of [
      admin1.userId,
      admin1bis.userId,
      admin2.userId,
      'Cheikh Autre',
      'Eli Révoqué',
    ])
      expect(text).not.toContain(secret);
  });

  it('autre commerçant, autre prestataire, inconnu ou mal formé : même 404', async () => {
    for (const leaf of ['payouts', 'admins']) {
      const unknown = await get(admin1, `/merchants/${randomUUID()}/${leaf}`);
      expect(unknown.status).toBe(404);
      for (const [person, merchant] of [
        [admin1, m2],
        [admin1, mB],
        [adminB, m1],
        [admin2, m1],
      ] as const) {
        const res = await get(person, `/merchants/${merchant}/${leaf}`);
        expect(res.status).toBe(404);
        expect(same(res.body)).toEqual(same(unknown.body));
      }
      expect((await get(admin1, `/merchants/pas-un-uuid/${leaf}`)).status).toBe(404);
    }
  });

  it('pagine sans doublon ni perte ; curseur forgé : 422 ; limite hors bornes : 400', async () => {
    const first = await get(admin1, `/merchants/${m1}/payouts?limit=1`);
    expect(first.body).toMatchObject({ has_more: true });
    const second = await get(
      admin1,
      `/merchants/${m1}/payouts?limit=1&cursor=${encodeURIComponent(first.body.next_cursor as string)}`,
    );
    expect(second.body.has_more).toBe(false);
    const ids = [...first.body.data, ...second.body.data].map(
      (p: { payout_id: string }) => p.payout_id,
    );
    expect(ids).toEqual(payouts.m1);
    for (const leaf of ['payouts', 'admins']) {
      const forged = await get(admin1, `/merchants/${m1}/${leaf}?cursor=pas-un-curseur`);
      expect(forged.status).toBe(422);
      expect((forged.body as { code?: string }).code).toBe('VALIDATION_FAILED');
      expect((await get(admin1, `/merchants/${m1}/${leaf}?limit=0`)).status).toBe(400);
    }
  });

  it('refuse les autres rôles (403) et l’absence de jeton (401)', async () => {
    for (const leaf of ['payouts', 'admins']) {
      for (const person of [w.operatorAdminA, w.organizerAdminA, w.supervisorA, w.platformAdmin])
        expect((await get(person, `/merchants/${m1}/${leaf}`)).status).toBe(403);
      expect((await request(app.getHttpServer()).get(`/v1/merchants/${m1}/${leaf}`)).status).toBe(
        401,
      );
    }
  });
});
