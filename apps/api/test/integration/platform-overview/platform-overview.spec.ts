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
  const seeded = {
    approvals: [] as string[],
    anomalies: [] as string[],
    closing: [] as string[],
    royalty: [] as string[],
  };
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
      seeded.closing.push(await insertEvent(w.ops.a, 'CLOSING'));
      seeded.closing.push(await insertEvent(w.ops.a, 'CLOSING'));
      await insertEvent(w.ops.a, 'LIVE');
      // Approbations en attente : deux chez A, une chez B, une de la plateforme elle-même ; une expirée (écartée).
      const approval = async (operatorId: string | null, action: string, expires = '1 hour') => {
        const r = await db.query<{ id: string }>(
          `INSERT INTO approval_request (operator_id, action, payload, requested_by, expires_at)
           VALUES ($1, $2, '{}'::jsonb, $3, clock_timestamp() + $4::interval) RETURNING id`,
          [operatorId, action, randomUUID(), expires],
        );
        seeded.approvals.push(r.rows[0]!.id);
      };
      await approval(w.ops.a, 'WAIVE_SEQ_GAP');
      await approval(w.ops.a, 'WAIVE_SEQ_GAP');
      await approval(w.ops.b, 'PAYOUT');
      await approval(null, 'PLATFORM_CONTRACT_VERSION');
      await approval(w.ops.a, 'PAYOUT', '-1 hour');
      // Anomalies : deux ouvertes (A), une résolue (écartée).
      const anomaly = async (operatorId: string, kind: string, status: string) => {
        const r = await db.query<{ id: string }>(
          `INSERT INTO anomaly (operator_id, ledger_id, kind, amount, status)
           VALUES ($1, (SELECT id FROM ledger WHERE operator_id = $1 AND scope_type = 'EVENT' LIMIT 1), $2, 1000, $3) RETURNING id`,
          [operatorId, kind, status],
        );
        seeded.anomalies.push(r.rows[0]!.id);
      };
      await anomaly(w.ops.a, 'CASH_DIFF', 'OPEN');
      await anomaly(w.ops.a, 'CASH_DIFF', 'OPEN');
      await anomaly(w.ops.a, 'CLOCK_SKEW', 'RESOLVED');
      // Redevance : trois lignes, deux statuts, une seule devise.
      const royalty = async (status: string, amount: number) => {
        const event = await insertEvent(w.ops.a, 'DRAFT');
        const r = await db.query<{ id: string }>(
          `INSERT INTO royalty_line (operator_id, event_id, event_name, operator_name, currency, amount_ttc, amount_ht, amount_tax, status,
                                  paid_on, payment_reference, paid_by)
           VALUES ($1, $2, 'Redevance', 'Prestataire A', 'XOF', $3, $3, 0, $4,
                   CASE WHEN $4 = 'PAID' THEN current_date END,
                   CASE WHEN $4 = 'PAID' THEN 'REF-1' END,
                   CASE WHEN $4 = 'PAID' THEN $5::uuid END) RETURNING id`,
          [w.ops.a, event, amount, status, randomUUID()],
        );
        seeded.royalty.push(r.rows[0]!.id);
      };
      await royalty('TO_PAY', 1000);
      await royalty('TO_PAY', 2500);
      await royalty('PAID', 400);
    });
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  // Les agrégats portent sur toute la base, que d'autres suites modifient en parallèle : une lecture de l'API et une
  // lecture de la base à deux instants différents ne se comparent pas. On lit la base avant et après l'appel et on
  // n'accepte la paire que si la base n'a pas bougé entre les deux (sinon on relit, 20 essais).
  type Totals = {
    approvals: number;
    anomalies: number;
    closing: number;
    operators: number;
    byAction: Record<string, number>;
    byKind: Record<string, number>;
    royalty: { status: string; currency: string; n: number; s: number }[];
  };
  const dbTotals = async (): Promise<Totals> => {
    const [t] = await ownerRows<Record<string, string>>(
      `SELECT (SELECT count(*) FROM approval_request WHERE status = 'PENDING' AND expires_at > clock_timestamp())::text AS approvals,
              (SELECT count(*) FROM anomaly WHERE status = 'OPEN')::text AS anomalies,
              (SELECT count(*) FROM event WHERE status = 'CLOSING')::text AS closing,
              (SELECT count(*) FROM party WHERE kind = 'OPERATOR')::text AS operators`,
    );
    const group = async (sql: string) =>
      Object.fromEntries(
        (await ownerRows<{ k: string; n: string }>(sql)).map((r) => [r.k, Number(r.n)]),
      );
    const royalty = await ownerRows<{ status: string; currency: string; n: string; s: string }>(
      `SELECT status, currency::text AS currency, count(*)::text AS n, sum(amount_ttc)::text AS s
         FROM royalty_line GROUP BY status, currency ORDER BY status, currency`,
    );
    return {
      approvals: Number(t!.approvals),
      anomalies: Number(t!.anomalies),
      closing: Number(t!.closing),
      operators: Number(t!.operators),
      byAction: await group(
        `SELECT action::text AS k, count(*)::text AS n FROM approval_request
          WHERE status = 'PENDING' AND expires_at > clock_timestamp() GROUP BY action`,
      ),
      byKind: await group(
        `SELECT kind::text AS k, count(*)::text AS n FROM anomaly WHERE status = 'OPEN' GROUP BY kind`,
      ),
      royalty: royalty.map((r) => ({
        status: r.status,
        currency: r.currency,
        n: Number(r.n),
        s: Number(r.s),
      })),
    };
  };
  const stableRead = async (): Promise<{ after: Overview; db: Totals; status: number }> => {
    for (let attempt = 1; ; attempt += 1) {
      const db1 = await dbTotals();
      const res = await read(w.platformAdmin);
      const db2 = await dbTotals();
      if (attempt >= 20 || JSON.stringify(db1) === JSON.stringify(db2))
        return { after: res.body as Overview, db: db2, status: res.status };
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };

  it('rend le total de la base, dont l’écart exact des lignes semées', async () => {
    // Les lignes semées par ce test, comptées par leurs identifiants avec les mêmes prédicats que l'API.
    const [mine] = await ownerRows<Record<string, string>>(
      `SELECT (SELECT count(*) FROM approval_request WHERE id = ANY($1::uuid[]) AND status = 'PENDING' AND expires_at > clock_timestamp())::text AS approvals,
              (SELECT count(*) FROM approval_request WHERE id = ANY($1::uuid[]) AND status = 'PENDING' AND expires_at > clock_timestamp() AND action = 'WAIVE_SEQ_GAP')::text AS waive,
              (SELECT count(*) FROM approval_request WHERE id = ANY($1::uuid[]) AND status = 'PENDING' AND expires_at > clock_timestamp() AND action = 'PAYOUT')::text AS payout,
              (SELECT count(*) FROM approval_request WHERE id = ANY($1::uuid[]) AND status = 'PENDING' AND expires_at > clock_timestamp() AND action = 'PLATFORM_CONTRACT_VERSION')::text AS contract,
              (SELECT count(*) FROM anomaly WHERE id = ANY($2::uuid[]) AND status = 'OPEN')::text AS anomalies,
              (SELECT count(*) FROM anomaly WHERE id = ANY($2::uuid[]) AND status = 'OPEN' AND kind = 'CASH_DIFF')::text AS cash_diff,
              (SELECT count(*) FROM event WHERE id = ANY($3::uuid[]) AND status = 'CLOSING')::text AS closing,
              (SELECT count(*) FROM royalty_line WHERE id = ANY($4::uuid[]) AND status = 'TO_PAY' AND currency = 'XOF')::text AS to_pay,
              (SELECT coalesce(sum(amount_ttc), 0) FROM royalty_line WHERE id = ANY($4::uuid[]) AND status = 'TO_PAY' AND currency = 'XOF')::text AS to_pay_sum,
              (SELECT coalesce(sum(amount_ttc), 0) FROM royalty_line WHERE id = ANY($4::uuid[]) AND status = 'PAID' AND currency = 'XOF')::text AS paid_sum`,
      [seeded.approvals, seeded.anomalies, seeded.closing, seeded.royalty],
    );
    expect(mine).toEqual({
      approvals: '4',
      waive: '2',
      payout: '1',
      contract: '1',
      anomalies: '2',
      cash_diff: '2',
      closing: '2',
      to_pay: '2',
      to_pay_sum: '3500',
      paid_sum: '400',
    });

    const auditActor = async () =>
      Number(
        (
          await ownerRows<{ n: string }>(
            'SELECT count(*)::text AS n FROM audit_log WHERE actor_id = $1',
            [w.platformAdmin.userId],
          )
        )[0]!.n,
      );
    const auditBefore = await auditActor();
    const { after, db, status } = await stableRead();
    expect(status).toBe(200);
    expect(contractViolations('PlatformOverview', after)).toEqual([]);
    expect(after.truncated).toBe(false);

    // Comparaison à la base : tous les prestataires, lus en propriétaire, base inchangée pendant la lecture.
    expect(after.pending_approvals.count).toBe(db.approvals);
    expect(after.open_anomalies.count).toBe(db.anomalies);
    expect(after.closing_events.count).toBe(db.closing);
    expect(after.operators_total).toBe(db.operators);
    for (const [action, n] of Object.entries(db.byAction))
      expect(count(after.pending_approvals.by_action, action)).toBe(n);
    for (const [kind, n] of Object.entries(db.byKind))
      expect(count(after.open_anomalies.by_kind, kind)).toBe(n);
    expect(after.pending_approvals.by_action).toHaveLength(Object.keys(db.byAction).length);
    expect(after.open_anomalies.by_kind).toHaveLength(Object.keys(db.byKind).length);
    expect(after.royalty).toHaveLength(db.royalty.length);
    for (const row of db.royalty)
      expect(royaltyOf(after, row.status, row.currency)).toMatchObject({
        count: row.n,
        amount_ttc: row.s,
      });
    // Les lignes semées sont comprises dans ces totaux.
    expect(db.approvals).toBeGreaterThanOrEqual(4);
    expect(db.anomalies).toBeGreaterThanOrEqual(2);
    expect(db.closing).toBeGreaterThanOrEqual(2);

    // Lecture seule : rien n'est écrit au journal d'audit par la personne qui lit ; aucune donnée nominative.
    expect(await auditActor()).toBe(auditBefore);
    const text = JSON.stringify(after);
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
