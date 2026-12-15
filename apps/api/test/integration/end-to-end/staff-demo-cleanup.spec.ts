// Données de démonstration du personnel et nettoyage de la migration 0128 (WP14, T071 ; SC-002, FR-008 ; NFR-002) :
//   - `seed-staff.ts` pose un caissier et un vendeur `SELF_CHOSEN` À ACTIVER, avec un code TIRÉ (jamais fixe, jamais
//     écrit ailleurs que dans la valeur rendue), idempotent, refusé hors des bases de développement ;
//   - un témoin HORS RÈGLE (rôle attribué par un `OPERATOR_ADMIN`, portée `ORGANIZER`, comme avant 0128) est retiré par
//     `retire_out_of_rule_roles()` : autant de retraits que de lignes d'audit (origine `MIGRATION_0128`), un témoin
//     conforme est intact. Le nettoyage tourne dans une transaction annulée : rien n'est retiré chez les autres suites.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkSeedTarget } from '../../../../../tools/demo-data/seed-guard';
import {
  CASHIER_TO_ACTIVATE,
  seedActivationDemo,
  seedOutOfRuleWitness,
  STAFF,
  VENDOR_TO_ACTIVATE_NAME,
} from '../../../../../tools/demo-data/seed-staff';
import { demoId } from '../../../../../tools/demo-data/seed-demo';
import { withOwner } from '../../support/db';

jest.setTimeout(120_000);

const OPERATOR = demoId('operator:A');
const ORGANIZER = demoId('organizer:A');
const EVENT = demoId('event:A');
const ISSUER = `https://demo-staff-${randomUUID()}.test`;

describe('données de démonstration du personnel et nettoyage 0128', () => {
  let conforming: { userId: string; assignmentId: string };
  const merchant = demoId('merchant:staff-demo-cleanup');

  beforeAll(async () => {
    await withOwner(async (db) => {
      // Amorçage minimal (les mêmes identifiants que `seed-demo.ts` ; inoffensif s'ils existent déjà).
      await db.query(
        `INSERT INTO party (id, kind, legal_name, country_code) VALUES ($1, 'OPERATOR', 'Prestataire démo', 'SN')
         ON CONFLICT (id) DO NOTHING`,
        [OPERATOR],
      );
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Organisateur démo', 'SN')
         ON CONFLICT (id) DO NOTHING`,
        [ORGANIZER, OPERATOR],
      );
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
         VALUES ($1, 'MERCHANT', $2, 'Commerçant du nettoyage', 'SN', $3) ON CONFLICT (id) DO NOTHING`,
        [merchant, OPERATOR, ORGANIZER],
      );
      const jurisdiction = randomUUID();
      await db.query(
        `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
         VALUES ($1, 'SN', (floor(random() * 1000000000) + 1000000)::int, '2026-01-01', 'ORGANIZER')`,
        [jurisdiction],
      );
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, 'Festival démo', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER') ON CONFLICT (id) DO NOTHING`,
        [EVENT, OPERATOR, ORGANIZER, jurisdiction],
      );
      await db.query(
        `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
         SELECT gen_random_uuid(), $1, $2, $3, 'EXTERNAL', $3
          WHERE NOT EXISTS (SELECT 1 FROM merchant_participation WHERE event_id = $2 AND merchant_id = $3)`,
        [OPERATOR, EVENT, merchant],
      );
      for (const p of STAFF.slice(0, 2))
        await db.query(
          `INSERT INTO app_user (operator_id, issuer, subject, email, display_name) VALUES ($1, $2, $3, $5, $4)
           ON CONFLICT (issuer, subject) DO NOTHING`,
          [OPERATOR, ISSUER, p.subject, p.displayName, p.email],
        );
      const { rows } = await db.query<{ id: string; subject: string }>(
        'SELECT id, subject FROM app_user WHERE issuer = $1',
        [ISSUER],
      );
      const id = (subject: string) => rows.find((r) => r.subject === subject)!.id;
      for (const [staff, role] of [
        [STAFF[0]!, ['ORGANIZER_ADMIN', 'ORGANIZER', ORGANIZER]],
        [STAFF[1]!, ['OPERATOR_ADMIN', 'OPERATOR', OPERATOR]],
      ] as const)
        await db.query(
          `INSERT INTO role_assignment (user_id, role, scope_type, scope_id) VALUES ($1, $2, $3, $4)`,
          [id(staff.subject), ...role],
        );
    });
  });

  const session = async <T>(
    fn: (db: Parameters<Parameters<typeof withOwner>[0]>[0]) => Promise<T>,
  ) =>
    withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OPERATOR]);
      return fn(db);
    });

  afterAll(async () => {
    // Rien de hors règle ne reste actif après la suite (le témoin est un amorçage de test).
    await withOwner((db) =>
      db.query(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = user_id
          WHERE user_id IN (SELECT id FROM app_user WHERE issuer = $1) AND revoked_at IS NULL
            AND role <> 'OPERATOR_ADMIN'`,
        [ISSUER],
      ),
    );
  });

  it('caissier et vendeur à activer : codes tirés, une fois, idempotent ; seule l’empreinte est en base', async () => {
    const first = await session((db) => seedActivationDemo(db, ISSUER, true));
    expect(first.cashierCode).toMatch(/^[0-9]{8}$/);
    expect(first.vendorCode).toMatch(/^[0-9]{8}$/);
    // Un code encore ouvert n'est pas réémis (rien de nouveau, rien d'affiché).
    const second = await session((db) => seedActivationDemo(db, ISSUER, false));
    expect(second).toEqual({});
    // Le code suivant est tiré de nouveau (jamais une valeur fixe de dépôt).
    const third = await session((db) => seedActivationDemo(db, ISSUER, true));
    expect(third.cashierCode).not.toBe(first.cashierCode);
    // Base : empreintes seulement ; le caissier n'a aucun PIN, le vendeur aucune empreinte de PIN.
    const stored = await session(async (db) => ({
      cashier: (
        await db.query<{ code_hmac: string }>(
          `SELECT c.code_hmac FROM cashier_activation_code c JOIN app_user u ON u.id = c.user_id
            WHERE u.issuer = $1 AND u.subject = $2 AND c.cancelled_at IS NULL`,
          [ISSUER, CASHIER_TO_ACTIVATE.subject],
        )
      ).rows,
      vendor: (
        await db.query<{ pin_hash: string | null }>(
          'SELECT pin_hash FROM vendor WHERE display_name = $1',
          [VENDOR_TO_ACTIVATE_NAME],
        )
      ).rows,
      everything: (
        await db.query<{ t: string }>(
          `SELECT coalesce(string_agg(a::text, ' '), '') AS t FROM audit_log a WHERE a.operator_id = $1`,
          [OPERATOR],
        )
      ).rows[0]!.t,
    }));
    expect(stored.cashier).toHaveLength(1);
    expect(stored.cashier[0]!.code_hmac).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.vendor.every((v) => v.pin_hash === null)).toBe(true);
    for (const code of [
      first.cashierCode!,
      first.vendorCode!,
      third.cashierCode!,
      third.vendorCode!,
    ])
      expect(stored.everything).not.toContain(code);
  });

  it('refus hors développement : production et bases inconnues', () => {
    const owner = 'postgres://u@127.0.0.1:5433/cashless_dev';
    expect(() => checkSeedTarget('production', owner, {})).toThrow(/production/);
    expect(() => checkSeedTarget(undefined, 'postgres://u@db.prod.example/cashless', {})).toThrow(
      /refusée/,
    );
    expect(() => checkSeedTarget('development', owner, {})).not.toThrow();
    // Le script lui-même passe par la garde, avant toute écriture (le `main` n'est pas lancé ici).
    const script = readFileSync(
      join(__dirname, '../../../../../tools/demo-data/seed-staff.ts'),
      'utf8',
    );
    expect(script.indexOf('checkSeedTarget(process.env.NODE_ENV')).toBeGreaterThan(0);
    expect(script.indexOf('checkSeedTarget(process.env.NODE_ENV')).toBeLessThan(
      script.indexOf('await withOwner(async (db) => {\n    const operator'),
    );
  });

  it('SC-002 : autant de retraits que de lignes d’audit MIGRATION_0128 ; témoin conforme intact', async () => {
    const witness = await session((db) =>
      seedOutOfRuleWitness(db, ISSUER, `hors-regle-${randomUUID()}`),
    );
    const operatorAdmin = (
      await session((db) =>
        db.query<{ id: string }>('SELECT id FROM app_user WHERE issuer = $1 AND subject = $2', [
          ISSUER,
          STAFF[1]!.subject,
        ]),
      )
    ).rows[0]!.id;
    const organizerAdmin = (
      await session((db) =>
        db.query<{ id: string }>('SELECT id FROM app_user WHERE issuer = $1 AND subject = $2', [
          ISSUER,
          STAFF[0]!.subject,
        ]),
      )
    ).rows[0]!.id;
    expect(operatorAdmin).toBeDefined();
    // Témoin conforme : CASHIER de portée EVENT attribué par l'ORGANIZER_ADMIN de l'organisateur.
    conforming = await session(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO app_user (operator_id, issuer, subject, email, display_name) VALUES ($1, $2, $3, $3 || '@test.local', 'Témoin conforme') RETURNING id`,
        [OPERATOR, ISSUER, `conforme-${randomUUID()}`],
      );
      const assignment = await db.query<{ id: string }>(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
         VALUES ($1, 'CASHIER', 'EVENT', $2, $3) RETURNING id`,
        [rows[0]!.id, EVENT, organizerAdmin],
      );
      return { userId: rows[0]!.id, assignmentId: assignment.rows[0]!.id };
    });

    const report = await withOwner(async (db) => {
      await db.query('BEGIN');
      try {
        const removed = Number(
          (await db.query<{ n: number }>('SELECT retire_out_of_rule_roles() AS n')).rows[0]!.n,
        );
        const audited = Number(
          (
            await db.query<{ n: string }>(
              `SELECT count(*) AS n FROM audit_log WHERE origin = 'MIGRATION_0128'
                AND action = 'ROLE_REVOKED' AND occurred_at >= transaction_timestamp()`,
            )
          ).rows[0]!.n,
        );
        const state = async (id: string) =>
          (
            await db.query<{ revoked_at: Date | null; by: string | null }>(
              'SELECT revoked_at, revoked_by AS by FROM role_assignment WHERE id = $1',
              [id],
            )
          ).rows[0]!;
        const lines = async (id: string) =>
          Number(
            (
              await db.query<{ n: string }>(
                `SELECT count(*) AS n FROM audit_log WHERE object_id = $1 AND action = 'ROLE_REVOKED'
                    AND origin = 'MIGRATION_0128' AND actor_id IS NULL`,
                [id],
              )
            ).rows[0]!.n,
          );
        return {
          removed,
          audited,
          witness: {
            ...(await state(witness.assignmentId)),
            lines: await lines(witness.assignmentId),
          },
          conforming: {
            ...(await state(conforming.assignmentId)),
            lines: await lines(conforming.assignmentId),
          },
        };
      } finally {
        await db.query('ROLLBACK');
      }
    });
    expect(report.removed).toBeGreaterThanOrEqual(1);
    expect(report.audited).toBe(report.removed);
    // Le témoin hors règle est retiré par lui-même (R-17), une ligne d'audit sans auteur ; le conforme n'est pas touché.
    expect(report.witness.revoked_at).not.toBeNull();
    expect(report.witness.by).toBe(witness.userId);
    expect(report.witness.lines).toBe(1);
    expect(report.conforming.revoked_at).toBeNull();
    expect(report.conforming.lines).toBe(0);
    // Annulée : rien n'est retiré pour de bon.
    const after = await withOwner((db) =>
      db.query('SELECT revoked_at FROM role_assignment WHERE id = $1', [witness.assignmentId]),
    );
    expect(after.rows[0].revoked_at).toBeNull();
  });
});
