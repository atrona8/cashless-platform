// Intégration : `getPlatformOverview` (mission 14m, WP08 ; FR-014, NFR-004, PLT-01). Les agrégats rendus sont comparés
// à la base de test (somme de tous les prestataires, lue en propriétaire) et à l'écart exact des lignes semées ;
// PLATFORM_ADMIN seul ; aucune donnée nominative ; lecture seule (aucune écriture au journal d'audit).
// La base partagée de la batterie complète dépasse le plafond de 200 prestataires : la comparaison exacte relève le
// plafond du service (champ `cap`), le passage à `truncated` est vérifié à part avec un plafond bas.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import {
  OVERVIEW_OPERATOR_CAP,
  PlatformOverviewService,
} from '../../../src/organization/platform/platform-overview.service';

type Overview = {
  pending_approvals: { count: number; by_action: { action: string; count: number }[] };
  open_anomalies: { count: number; by_kind: { kind: string; count: number }[] };
  closing_events: { count: number };
  royalty: { status: string; currency: string; count: number; amount_ttc: number }[];
  operators_total: number;
  truncated: boolean;
  computed_at: string;
};

describe('vue d’ensemble de la plateforme (getPlatformOverview)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let before: Overview;
  let service: PlatformOverviewService;

  const read = (person: TestPerson) =>
    request(app.getHttpServer())
      .get('/v1/platform/overview')
      .set('Authorization', `Bearer ${person.token}`);
  const count = (rows: { action?: string; kind?: string; count: number }[], key: string) =>
    rows.find((row) => (row.action ?? row.kind) === key)?.count ?? 0;
  const royaltyOf = (o: Overview, status: string, currency: string) =>
    o.royalty.find((row) => row.status === status && row.currency === currency) ?? {
      count: 0,
      amount_ttc: 0,
    };

  beforeAll(async () => {
    w = await createMediaWorld();
    app = await createTestApp({ identity: w.idp });
    service = app.get(PlatformOverviewService);
    service.cap = Number.MAX_SAFE_INTEGER;
    before = (await read(w.platformAdmin)).body as Overview;
    await withOwner(async (db) => {
      const insertEvent = async (operatorId: string, status: string, currency = 'XOF') => {
        const id = randomUUID();
        await db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
           SELECT $1, operator_id, organizer_id, $2, $3, timezone, jurisdiction_id, funds_holder, $4::event_status
             FROM event WHERE id = $5`,
          [id, `Événement ${status} ${id.slice(0, 4)}`, currency, status, w.ids.eventA],
        );
        return id;
      };
      await insertEvent(w.ops.a, 'CLOSING');
      await insertEvent(w.ops.a, 'CLOSING');
      await insertEvent(w.ops.a, 'LIVE');
      // Approbations en attente : deux chez A, une chez B, une de la plateforme elle-même ; une expirée (écartée).
      const approval = (operatorId: string | null, action: string, expires = '1 hour') =>
        db.query(
          `INSERT INTO approval_request (operator_id, action, payload, requested_by, expires_at)
           VALUES ($1, $2, '{}'::jsonb, $3, clock_timestamp() + $4::interval)`,
          [operatorId, action, randomUUID(), expires],
        );
      await approval(w.ops.a, 'WAIVE_SEQ_GAP');
      await approval(w.ops.a, 'WAIVE_SEQ_GAP');
      await approval(w.ops.b, 'PAYOUT');
      await approval(null, 'PLATFORM_CONTRACT_VERSION');
      await approval(w.ops.a, 'PAYOUT', '-1 hour');
      // Anomalies : deux ouvertes (A), une résolue (écartée).
      const anomaly = (operatorId: string, kind: string, status: string) =>
        db.query(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, amount, status)
           VALUES ($1, (SELECT id FROM ledger WHERE operator_id = $1 AND scope_type = 'EVENT' LIMIT 1), $2, 1000, $3)`,
          [operatorId, kind, status],
        );
      await anomaly(w.ops.a, 'CASH_DIFF', 'OPEN');
      await anomaly(w.ops.a, 'CASH_DIFF', 'OPEN');
      await anomaly(w.ops.a, 'CLOCK_SKEW', 'RESOLVED');
      // Redevance : trois lignes, deux statuts, une seule devise.
      const royalty = async (status: string, amount: number) => {
        const event = await insertEvent(w.ops.a, 'DRAFT');
        await db.query(
          `INSERT INTO royalty_line (operator_id, event_id, event_name, operator_name, currency, amount_ttc, amount_ht, amount_tax, status,
                                  paid_on, payment_reference, paid_by)
           VALUES ($1, $2, 'Redevance', 'Prestataire A', 'XOF', $3, $3, 0, $4,
                   CASE WHEN $4 = 'PAID' THEN current_date END,
                   CASE WHEN $4 = 'PAID' THEN 'REF-1' END,
                   CASE WHEN $4 = 'PAID' THEN $5::uuid END)`,
          [w.ops.a, event, amount, status, randomUUID()],
        );
      };
      await royalty('TO_PAY', 1000);
      await royalty('TO_PAY', 2500);
      await royalty('PAID', 400);
    });
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  it('rend l’écart exact des lignes semées et le total de la base', async () => {
    const auditBefore = await ownerRows<{ n: string }>('SELECT count(*)::text AS n FROM audit_log');
    const res = await read(w.platformAdmin);
    expect(res.status).toBe(200);
    expect(contractViolations('PlatformOverview', res.body)).toEqual([]);
    const after = res.body as Overview;
    expect(after.truncated).toBe(false);

    expect(after.pending_approvals.count - before.pending_approvals.count).toBe(4);
    expect(
      count(after.pending_approvals.by_action, 'WAIVE_SEQ_GAP') -
        count(before.pending_approvals.by_action, 'WAIVE_SEQ_GAP'),
    ).toBe(2);
    expect(
      count(after.pending_approvals.by_action, 'PAYOUT') -
        count(before.pending_approvals.by_action, 'PAYOUT'),
    ).toBe(1);
    expect(
      count(after.pending_approvals.by_action, 'PLATFORM_CONTRACT_VERSION') -
        count(before.pending_approvals.by_action, 'PLATFORM_CONTRACT_VERSION'),
    ).toBe(1);
    expect(after.open_anomalies.count - before.open_anomalies.count).toBe(2);
    expect(
      count(after.open_anomalies.by_kind, 'CASH_DIFF') -
        count(before.open_anomalies.by_kind, 'CASH_DIFF'),
    ).toBe(2);
    expect(after.closing_events.count - before.closing_events.count).toBe(2);
    expect(royaltyOf(after, 'TO_PAY', 'XOF').count - royaltyOf(before, 'TO_PAY', 'XOF').count).toBe(
      2,
    );
    expect(
      royaltyOf(after, 'TO_PAY', 'XOF').amount_ttc - royaltyOf(before, 'TO_PAY', 'XOF').amount_ttc,
    ).toBe(3500);
    expect(
      royaltyOf(after, 'PAID', 'XOF').amount_ttc - royaltyOf(before, 'PAID', 'XOF').amount_ttc,
    ).toBe(400);

    // Comparaison à la base : tous les prestataires, lus en propriétaire.
    const [db] = await ownerRows<Record<string, string>>(
      `SELECT (SELECT count(*) FROM approval_request WHERE status = 'PENDING' AND expires_at > clock_timestamp())::text AS approvals,
              (SELECT count(*) FROM anomaly WHERE status = 'OPEN')::text AS anomalies,
              (SELECT count(*) FROM event WHERE status = 'CLOSING')::text AS closing,
              (SELECT count(*) FROM party WHERE kind = 'OPERATOR')::text AS operators`,
    );
    expect(after.pending_approvals.count).toBe(Number(db!.approvals));
    expect(after.open_anomalies.count).toBe(Number(db!.anomalies));
    expect(after.closing_events.count).toBe(Number(db!.closing));
    expect(after.operators_total).toBe(Number(db!.operators));
    const royaltyDb = await ownerRows<{ status: string; currency: string; n: string; s: string }>(
      `SELECT status, currency::text AS currency, count(*)::text AS n, sum(amount_ttc)::text AS s
         FROM royalty_line GROUP BY status, currency`,
    );
    expect(after.royalty).toHaveLength(royaltyDb.length);
    for (const row of royaltyDb)
      expect(royaltyOf(after, row.status, row.currency)).toMatchObject({
        count: Number(row.n),
        amount_ttc: Number(row.s),
      });

    // Lecture seule : rien n'est écrit au journal d'audit ; aucune donnée nominative.
    const auditAfter = await ownerRows<{ n: string }>('SELECT count(*)::text AS n FROM audit_log');
    expect(auditAfter[0]!.n).toBe(auditBefore[0]!.n);
    const text = JSON.stringify(res.body);
    for (const secret of [w.ops.a, w.ops.b, w.operatorAdminA.userId, 'Prestataire A', 'Redevance'])
      expect(text).not.toContain(secret);
  }, 120_000);

  it('passe à truncated au-delà du plafond, total de la base toujours exact', async () => {
    expect(OVERVIEW_OPERATOR_CAP).toBe(200);
    service.cap = 1;
    try {
      const res = await read(w.platformAdmin);
      expect(res.status).toBe(200);
      expect(contractViolations('PlatformOverview', res.body)).toEqual([]);
      const capped = res.body as Overview;
      const [db] = await ownerRows<{ operators: string }>(
        `SELECT count(*)::text AS operators FROM party WHERE kind = 'OPERATOR'`,
      );
      expect(capped.operators_total).toBe(Number(db!.operators));
      expect(capped.operators_total).toBeGreaterThan(1);
      expect(capped.truncated).toBe(true);
    } finally {
      service.cap = Number.MAX_SAFE_INTEGER;
    }
  });

  it('refuse tout autre rôle (403) et l’absence de jeton (401)', async () => {
    for (const person of [
      w.operatorAdminA,
      w.organizerAdminA,
      w.supervisorA,
      w.cashierA,
      w.personalizerA,
    ])
      expect((await read(person)).status).toBe(403);
    expect((await request(app.getHttpServer()).get('/v1/platform/overview')).status).toBe(401);
  });
});
