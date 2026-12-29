// Intégration (mission AL, WP05 ; migration 0152) : la reprise complète les événements même quand
// le propriétaire des tables ne contourne pas la RLS forcée (cas RDS), rétablit FORCE, et échoue
// s'il reste un grand livre d'événement sans version. Bases jetables et rôle d'essai propre au lot,
// supprimés à la fin : le rôle est commun au serveur, lancer sous `base-seule.sh`.
import { randomBytes, randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { loadMigrations } from '../../../../../packages/ledger-sql/src/migrate';
import { OWNER_URL, connect, withOwner } from '../../support/db';

jest.setTimeout(120_000);

const SUFFIX = randomBytes(4).toString('hex');
/** Hors du préfixe `cashless_` : les inventaires de rôles des suites pgTAP ne le voient pas. */
const OWNER = `al05_reprise_${SUFFIX}`;
const TABLES = ['config_version', 'event', 'ledger'];
const migrations = loadMigrations();
const at = migrations.findIndex((m) => m.version.startsWith('0152_'));

/** Donne au rôle d'essai les tables, vues et fonctions de `public` (hors extensions). */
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

describe('reprise de 0152 par un propriétaire soumis à la RLS forcée', () => {
  const databases: string[] = [];
  const clients: Client[] = [];
  const url = (database: string): string => {
    const target = new URL(OWNER_URL);
    target.pathname = `/${database}`;
    return target.toString();
  };
  const open = async (database: string): Promise<Client> => {
    const client = await connect(url(database));
    clients.push(client);
    return client;
  };
  const forced = async (db: Client) =>
    (
      await db.query<{ relname: string; relforcerowsecurity: boolean }>(
        `SELECT relname, relforcerowsecurity FROM pg_class
          WHERE relnamespace = 'public'::regnamespace AND relname = ANY($1) ORDER BY relname`,
        [TABLES],
      )
    ).rows;
  const allForced = TABLES.map((relname) => ({ relname, relforcerowsecurity: true }));
  const versions = async (db: Client) =>
    (
      await db.query<{ scope_id: string; identity_mode: string }>(
        `SELECT scope_id, settings ->> 'identity_mode' AS identity_mode FROM config_version
          WHERE scope_type = 'EVENT' ORDER BY scope_id`,
      )
    ).rows;

  /** Base arrêtée avant 0152 : deux prestataires, un événement et son grand livre chacun. */
  async function prepare(): Promise<{ database: string; admin: Client; events: string[] }> {
    const database = `cashless_al05_rls_${randomBytes(4).toString('hex')}`;
    await withOwner((owner) => owner.query(`CREATE DATABASE ${database}`));
    databases.push(database);
    const admin = await open(database);
    for (const migration of migrations.slice(0, at)) await admin.query(migration.sql);
    await admin.query(
      `INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
        WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM')`,
    );
    const profile = randomUUID();
    await admin.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
                                         breakage_destination)
       VALUES ($1, 'SN', 1, '2026-01-01', 'ORGANIZER')`,
      [profile],
    );
    const events = [randomUUID(), randomUUID()].sort();
    for (const event of events) {
      const operator = randomUUID();
      const organizer = randomUUID();
      await admin.query(`SELECT set_config('app.operator_id', $1, false)`, [operator]);
      await admin.query(
        `INSERT INTO party (id, kind, legal_name, country_code)
         VALUES ($1, 'OPERATOR', 'Prestataire', 'SN')`,
        [operator],
      );
      await admin.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur', 'SN')`,
        [organizer, operator],
      );
      await admin.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder, identity_mode)
         VALUES ($1, $2, $3, 'Sans version', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER',
                 'ACCOUNT_REQUIRED')`,
        [event, operator, organizer, profile],
      );
      await admin.query('SELECT open_event_ledger($1)', [event]);
    }
    return { database, admin, events };
  }

  /** 0152 jouée, en une transaction, par le propriétaire d'essai : connexion sans prestataire. */
  async function upgrade(database: string, admin: Client): Promise<void> {
    await admin.query(`GRANT USAGE, CREATE ON SCHEMA public TO ${OWNER}`);
    await admin.query(TRANSFER);
    const migrator = await open(database);
    await migrator.query(`SET ROLE ${OWNER}`);
    await migrator.query('BEGIN');
    try {
      await migrator.query(migrations[at]!.sql);
      await migrator.query('COMMIT');
    } catch (error) {
      await migrator.query('ROLLBACK');
      throw error;
    }
  }

  beforeAll(async () => {
    await withOwner((owner) => owner.query(`CREATE ROLE ${OWNER} NOLOGIN NOSUPERUSER NOBYPASSRLS`));
  });

  afterAll(async () => {
    await Promise.all(clients.map((client) => client.end().catch(() => undefined)));
    await withOwner(async (owner) => {
      for (const database of databases)
        await owner.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await owner.query(`DROP ROLE IF EXISTS ${OWNER}`);
    });
  });

  it('les événements de tous les prestataires sont complétés, FORCE est rétabli', async () => {
    const { database, admin, events } = await prepare();
    expect(await forced(admin)).toEqual(allForced);
    expect(await versions(admin)).toEqual([]);
    await upgrade(database, admin);
    expect(await versions(admin)).toEqual(
      events.map((scope_id) => ({ scope_id, identity_mode: 'ACCOUNT_REQUIRED' })),
    );
    expect(await forced(admin)).toEqual(allForced);
  });

  it('un grand livre d’événement resté sans version : échec clair, rien de modifié', async () => {
    const { database, admin } = await prepare();
    // Grand livre sans événement : aucune version ne peut lui être créée.
    await admin.query(
      `INSERT INTO ledger (operator_id, scope_type, scope_id, currency, issuer_id,
                           funds_holder_id)
       SELECT operator_id, 'EVENT', gen_random_uuid(), currency, issuer_id, funds_holder_id
         FROM ledger LIMIT 1`,
    );
    await expect(upgrade(database, admin)).rejects.toThrow(
      /1 grand\(s\) livre\(s\) d'événement sans version/,
    );
    expect(await versions(admin)).toEqual([]);
    expect(await forced(admin)).toEqual(allForced);
  });
});
