// Intégration (mission 14k, WP04 ; ADR-330) : `listKycVerifications` (GET /kyc-verifications). OPERATOR_ADMIN de son
// prestataire, ORGANIZER_ADMIN d'un événement de son organisateur (`event_id` obligatoire), aucun autre rôle ; 4
// derniers caractères de la pièce seulement ; aucune clé hors du schéma ; autre prestataire et autre organisateur : 404.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { toKycListItem } from '../../../src/kyc/kyc-list.service';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { freshPhone } from '../../support/customer-auth';
import { givePhones } from './agent-phones';
import { withOwner } from '../../support/db';
import { createTestCustomer } from '../../support/fake-customer';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const KEYS = [
  'kyc_verification_id',
  'customer_id',
  'wallet_id',
  'method',
  'agent_id',
  'id_type',
  'id_country',
  'id_last4',
  'id_expires_on',
  'status',
  'verified_at',
  'revoked_at',
  'revoked_by',
  'revoked_reason',
].sort();
// Valeur qu'aucune réponse ne doit contenir en entier : la pièce complète n'est jamais stockée, mais un test de
// fuite par une autre colonne garde la limite.
const LAST4 = 'K4P7';

describe('liste des identifications (GET /kyc-verifications)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let organizerAdminB: TestPerson;
  let operatorAdminB: TestPerson;
  let orgAdmin2: TestPerson; // ORGANIZER_ADMIN d'un autre organisateur du même prestataire A
  let event2: string;
  const kycA: string[] = [];
  let kycOtherEvent = '';
  let kycOpB = '';
  const get = (p: TestPerson | null, query = '') => {
    const req = request(app.getHttpServer()).get(`/v1/kyc-verifications${query}`);
    return p ? req.set({ Authorization: `Bearer ${p.token}` }) : req;
  };

  /** Identification posée par le propriétaire (la RLS s'applique aussi à lui : le prestataire est nommé). */
  async function seed(operatorId: string, ledgerId: string, agent: string, last4: string) {
    return withOwner(async (db) => {
      const customer = await createTestCustomer(db, operatorId);
      await db.query(
        'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
        [customer.customerId, operatorId, freshPhone()],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
      const wallet = (
        await db.query<{ id: string }>(
          `INSERT INTO wallet (operator_id, ledger_id, customer_id) VALUES ($1, $2, $3) RETURNING id`,
          [operatorId, ledgerId, customer.customerId],
        )
      ).rows[0]!.id;
      const { rows } = await db.query<{ id: string }>(
        `SELECT id FROM create_kyc_verification($1, NULL, 'NATIONAL_ID', 'SN', $2, '2031-05-31', $3)`,
        [wallet, last4, agent],
      );
      return rows[0]!.id;
    });
  }

  beforeAll(async () => {
    w = await createMediaWorld();
    const organizer2 = randomUUID();
    event2 = randomUUID();
    let ledger2 = '';
    await withOwner(async (db) => {
      organizerAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [organizer2, w.ops.a],
      );
      const profile = (
        await db.query<{ jurisdiction_id: string }>(
          'SELECT jurisdiction_id FROM event WHERE id = $1',
          [w.ids.eventA],
        )
      ).rows[0]!.jurisdiction_id;
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES ($1, $2, $3, 'Événement A2', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [event2, w.ops.a, organizer2, profile],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      ledger2 = (
        await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [event2])
      ).rows[0]!.ledger;
      orgAdmin2 = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer2 }],
      });
    });
    await givePhones(w.cashierA, w.cashierB);
    for (let i = 0; i < 3; i++)
      kycA.push(await seed(w.ops.a, w.ids.ledgerA, w.cashierA.userId, i === 0 ? LAST4 : `A${i}Z9`));
    kycOtherEvent = await seed(w.ops.a, ledger2, w.cashierA.userId, 'Q2Q2');
    // Révocation d'une identification de l'événement A (pour le filtre `status`).
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      await db.query(
        `UPDATE kyc_verification SET status = 'REVOKED', revoked_at = clock_timestamp(), revoked_by = $2, revoked_reason = 'Pièce falsifiée' WHERE id = $1`,
        [kycA[2], w.operatorAdminA.userId],
      );
    });
    // Prestataire B : un grand livre d'événement et une identification.
    const ledgerB = await withOwner(async (db) => {
      const orgB = w.ids.organizerB;
      const evB = randomUUID();
      const profile = (
        await db.query<{ jurisdiction_id: string }>(
          'SELECT jurisdiction_id FROM event WHERE id = $1',
          [w.ids.eventA],
        )
      ).rows[0]!.jurisdiction_id;
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES ($1, $2, $3, 'Événement B', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [evB, w.ops.b, orgB, profile],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.b]);
      return (await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [evB]))
        .rows[0]!.ledger;
    });
    kycOpB = await seed(w.ops.b, ledgerB, w.cashierB.userId, 'B7B7');
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('OPERATOR_ADMIN : toutes les identifications de son prestataire, plus récente d abord, aucune clé hors schéma', async () => {
    const res = await get(w.operatorAdminA);
    expect(res.status).toBe(200);
    const ids = res.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id);
    expect(ids).toEqual(expect.arrayContaining([...kycA, kycOtherEvent]));
    expect(ids).not.toContain(kycOpB);
    for (const item of res.body.data) expect(Object.keys(item).sort()).toEqual(KEYS);
    expect(contractViolations('KycVerificationPage', res.body)).toEqual([]);
    const dates = res.body.data.map((k: { verified_at: string }) => k.verified_at);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('4 derniers caractères de la pièce seulement ; aucun numéro complet ni colonne cachée dans la réponse', async () => {
    const res = await get(w.operatorAdminA);
    for (const item of res.body.data) expect(item.id_last4.length).toBeLessThanOrEqual(4);
    expect(toKycListItem({ ...fakeRow(), id_last4: 'ABCD1234' }, true).id_last4).toBe('1234');
    expect(JSON.stringify(res.body)).toContain(LAST4);
    expect(JSON.stringify(res.body)).not.toMatch(/id_number|document_number|national_id_number/);
  });

  it('ORGANIZER_ADMIN : event_id de son événement ; sans event_id 422 ; autre organisateur ou prestataire 404', async () => {
    const ok = await get(w.organizerAdminA, `?event_id=${w.ids.eventA}`);
    expect(ok.status).toBe(200);
    const ids = ok.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id);
    expect(ids.sort()).toEqual([...kycA].sort());
    expect(ids).not.toContain(kycOtherEvent);
    // Motif de révocation (texte libre) : jamais rendu à l'organisateur, rendu au prestataire.
    const revoked = (
      id: string,
      body: { data: { kyc_verification_id: string; revoked_reason: string | null }[] },
    ) => body.data.find((k) => k.kyc_verification_id === id)!;
    expect(revoked(kycA[2]!, ok.body).revoked_reason).toBeNull();
    expect(JSON.stringify(ok.body)).not.toContain('Pièce falsifiée');
    expect(revoked(kycA[2]!, (await get(w.operatorAdminA)).body).revoked_reason).toBe(
      'Pièce falsifiée',
    );
    expect((await get(w.organizerAdminA)).status).toBe(422);
    // Événement d'un autre organisateur du même prestataire.
    expect((await get(w.organizerAdminA, `?event_id=${event2}`)).status).toBe(404);
    expect((await get(orgAdmin2, `?event_id=${w.ids.eventA}`)).status).toBe(404);
    expect((await get(orgAdmin2, `?event_id=${event2}`)).body.data).toHaveLength(1);
    // Événement inconnu, ou d'un autre prestataire.
    expect((await get(w.organizerAdminA, `?event_id=${randomUUID()}`)).status).toBe(404);
    expect((await get(organizerAdminB, `?event_id=${w.ids.eventA}`)).status).toBe(404);
    expect((await get(operatorAdminB, `?event_id=${w.ids.eventA}`)).status).toBe(404);
    expect((await get(w.organizerAdminA, '?event_id=pas-un-uuid')).status).toBe(422);
  });

  it('prestataire B ne voit rien du prestataire A ; OPERATOR_ADMIN avec event_id filtre', async () => {
    const b = await get(operatorAdminB);
    expect(b.status).toBe(200);
    const text = JSON.stringify(b.body);
    for (const id of [...kycA, kycOtherEvent]) expect(text).not.toContain(id);
    expect(b.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id)).toEqual([
      kycOpB,
    ]);
    const f = await get(w.operatorAdminA, `?event_id=${event2}`);
    expect(f.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id)).toEqual([
      kycOtherEvent,
    ]);
  });

  it('refus : superviseur, caissier, administrateur de la plateforme (403), anonyme (401)', async () => {
    for (const p of [w.supervisorA, w.cashierA, w.platformAdmin])
      expect((await get(p, `?event_id=${w.ids.eventA}`)).status).toBe(403);
    expect((await get(null)).status).toBe(401);
  });

  it('filtre status, pagination par curseur (limit <= 50), curseur ou filtre invalide', async () => {
    const revoked = await get(w.operatorAdminA, '?status=REVOKED');
    expect(
      revoked.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id),
    ).toEqual([kycA[2]]);
    expect(revoked.body.data[0].revoked_reason).toBe('Pièce falsifiée');
    const seen: string[] = [];
    let cursor = '';
    for (let page = 0; page < 10; page++) {
      const res = await get(w.operatorAdminA, `?limit=1${cursor}`);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(1);
      seen.push(
        ...res.body.data.map((k: { kyc_verification_id: string }) => k.kyc_verification_id),
      );
      if (!res.body.has_more) break;
      expect(res.body.next_cursor).toEqual(expect.any(String));
      cursor = `&cursor=${encodeURIComponent(res.body.next_cursor)}`;
    }
    expect(seen.sort()).toEqual([...kycA, kycOtherEvent].sort());
    expect(new Set(seen).size).toBe(seen.length);
    expect((await get(w.operatorAdminA, '?limit=51')).status).toBe(400);
    expect((await get(w.operatorAdminA, '?cursor=%%%')).status).toBe(422);
    expect((await get(w.operatorAdminA, '?status=AUTRE')).status).toBe(422);
  });

  it('lecture seule : aucune ligne d audit ni identification de plus', async () => {
    const count = () =>
      ownerRows<{ n: string }>(
        `SELECT (SELECT count(*) FROM audit_log WHERE operator_id = $1)::text || '/' ||
                (SELECT count(*) FROM kyc_verification WHERE operator_id = $1)::text AS n`,
        [w.ops.a],
      );
    const before = await count();
    await get(w.operatorAdminA);
    expect(await count()).toEqual(before);
  });
});

function fakeRow() {
  return {
    id: randomUUID(),
    customer_id: randomUUID(),
    wallet_id: null,
    method: 'DESK' as const,
    agent_id: randomUUID(),
    id_type: 'PASSPORT',
    id_country: 'SN',
    id_last4: 'AAAA',
    id_expires_on: '2031-01-01',
    status: 'VERIFIED' as const,
    verified_at: new Date(),
    verified_cursor: new Date().toISOString(),
    revoked_at: null,
    revoked_by: null,
    revoked_reason: null,
  };
}
