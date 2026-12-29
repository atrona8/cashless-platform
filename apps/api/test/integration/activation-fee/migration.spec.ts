// Migration 0160 (AL WP20, ADR-441 points 4 et 9) jouée par un propriétaire soumis à la RLS forcée
// (cas RDS) : anciennes règles de frais d'événement fermées, et marque « premier crédit passé »
// posée seulement quand un crédit payé est reçu depuis le rattachement. Base jetable et rôle
// d'essai supprimés à la fin : le rôle est commun au serveur, lancer sous `base-seule.sh`.
import { randomBytes, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { loadMigrations } from '../../../../../packages/ledger-sql/src/migrate';
import { ensurePlatformParty, fundWallet } from '../../support/conforming-ledger';
import { OWNER_URL, connect, withOwner } from '../../support/db';

jest.setTimeout(120_000);

const SUFFIX = randomBytes(4).toString('hex');
/** Hors du préfixe `cashless_` : les inventaires de rôles des suites pgTAP ne le voient pas. */
const OWNER = `al20_reprise_${SUFFIX}`;
const TABLES = ['account', 'fee_rule', 'journal_transaction', 'media_assignment', 'posting'];
const migrations = loadMigrations();
const at = migrations.findIndex((m) => m.version.startsWith('0160_'));

const TRANSFER = `DO $$
DECLARE o record;
BEGIN
  FOR o IN SELECT format('ALTER %s %s OWNER TO ${OWNER}',
             CASE c.relkind WHEN 'v' THEN 'VIEW' ELSE 'TABLE' END, c.oid::regclass) AS sql
             FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
              AND c.relkind IN ('r', 'p', 'v')
  LOOP EXECUTE o.sql; END LOOP;
  FOR o IN SELECT format('ALTER ROUTINE %s OWNER TO ${OWNER}', p.oid::regprocedure) AS sql
             FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass
                                 AND d.objid = p.oid AND d.deptype = 'e')
  LOOP EXECUTE o.sql; END LOOP;
END $$`;

describe('migration 0160 par un propriétaire soumis à la RLS forcée', () => {
  const database = `cashless_al20_rls_${randomBytes(4).toString('hex')}`;
  const clients: Client[] = [];
  const open = async (): Promise<Client> => {
    const target = new URL(OWNER_URL);
    target.pathname = `/${database}`;
    const client = await connect(target.toString());
    clients.push(client);
    return client;
  };

  beforeAll(async () => {
    await withOwner(async (owner) => {
      await owner.query(`CREATE ROLE ${OWNER} NOLOGIN NOSUPERUSER NOBYPASSRLS`);
      await owner.query(`CREATE DATABASE ${database}`);
    });
  });
  afterAll(async () => {
    await Promise.all(clients.map((client) => client.end().catch(() => undefined)));
    await withOwner(async (owner) => {
      await owner.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await owner.query(`DROP ROLE IF EXISTS ${OWNER}`);
    });
  });

  it('règles fermées, reprise par rattachement, FORCE rétabli', async () => {
    const db = await open();
    for (const migration of migrations.slice(0, at)) await db.query(migration.sql);
    await ensurePlatformParty(db);
    const [operator, organizer, event, profile] = [0, 1, 2, 3].map(() => randomUUID());
    await db.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
                                         breakage_destination)
       VALUES ($1, 'SN', 1, '2026-01-01', 'ORGANIZER')`,
      [profile],
    );
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operator]);
    await db.query(
      `INSERT INTO party (id, kind, legal_name, country_code)
       VALUES ($1, 'OPERATOR', 'Prestataire', 'SN')`,
      [operator],
    );
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur', 'SN')`,
      [organizer, operator],
    );
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                          jurisdiction_id, funds_holder)
       VALUES ($1, $2, $3, 'Reprise', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
      [event, operator, organizer, profile],
    );
    const ledger = (await db.query<{ id: string }>('SELECT open_event_ledger($1) AS id', [event]))
      .rows[0]!.id;
    // Ancienne règle en cours et règle future : toutes deux fermées.
    for (const [version, from] of [
      [1, '2026-01-01'],
      [2, '2099-01-01'],
    ] as const)
      await db.query(
        `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                               beneficiary_purpose, basis, fixed_amount, trigger, version,
                               valid_from, valid_to)
         VALUES ($1, 'EVENT', $2, 'ORG_FFEST', 'ORG_FFEST', 'PER_MEDIA', 500, 'REALTIME', $3,
                 $4::timestamptz, CASE WHEN $3 = 1 THEN '2099-01-01'::timestamptz END)`,
        [operator, event, version, from],
      );

    const wallet = async () =>
      (await db.query<{ id: string }>('SELECT open_event_wallet($1) AS id', [event])).rows[0]!.id;
    const media = async (walletId: string | null) =>
      (
        await db.query<{ id: string }>(
          `INSERT INTO media (operator_id, kind, token_hash, status, wallet_id)
           VALUES ($1, 'NFC_TAG', $2, $3, $4) RETURNING id`,
          [operator, randomBytes(32), walletId ? 'ACTIVE' : 'PERSONALIZED', walletId],
        )
      ).rows[0]!.id;
    const credit = async (walletId: string) => {
      const account = (
        await db.query<{ id: string }>(
          `SELECT id FROM account WHERE wallet_id = $1 AND purpose = 'WALLET_PAID'`,
          [walletId],
        )
      ).rows[0]!.id;
      await fundWallet(db, ledger, account, 5000);
    };

    const credited = await wallet();
    const afterCredit = await media(credited);
    await credit(credited);
    const loaded = await wallet();
    await credit(loaded);
    const reused = await media(loaded);
    const never = await media(await wallet());
    // Crédit reçu par l'ancien bracelet puis remplacement : le remplaçant n'a rien à repayer.
    const replaced = await wallet();
    const old = await media(replaced);
    await credit(replaced);
    const next = await media(null);
    await db.query('SELECT replace_media($1, $2)', [old, next]);

    await db.query(`GRANT USAGE, CREATE ON SCHEMA public TO ${OWNER}`);
    await db.query(TRANSFER);
    const migrator = await open();
    await migrator.query(`SET ROLE ${OWNER}`);
    await migrator.query('BEGIN');
    await migrator.query(migrations[at]!.sql);
    await migrator.query('COMMIT');

    const settled = async (id: string) =>
      (
        await db.query<{ settled: boolean }>(
          `SELECT activation_settled_at IS NOT NULL AS settled FROM media_assignment
            WHERE media_id = $1 AND released_at IS NULL`,
          [id],
        )
      ).rows[0]!.settled;
    expect({
      creditedSinceAttachment: await settled(afterCredit),
      walletLoadedBefore: await settled(reused),
      neverCredited: await settled(never),
      replacement: await settled(next),
    }).toEqual({
      creditedSinceAttachment: true,
      walletLoadedBefore: false,
      neverCredited: false,
      replacement: true,
    });
    const open_ = await db.query(
      `SELECT 1 FROM fee_rule WHERE scope_type = 'EVENT' AND (valid_to IS NULL OR valid_to > now())
          AND valid_from <= now()`,
    );
    expect(open_.rowCount).toBe(0);
    const closed = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM fee_rule WHERE scope_type = 'EVENT' AND valid_to IS NOT NULL`,
    );
    expect(closed.rows[0]!.n).toBe(2);
    const forced = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_class
        WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1) AND relforcerowsecurity`,
      [TABLES],
    );
    expect(forced.rows[0]!.n).toBe(TABLES.length);
  });
});
