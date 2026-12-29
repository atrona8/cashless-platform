// Intégration (mission AL, WP05 ; migration 0152) : la version de configuration créée pour un
// événement qui n'en avait pas ne change rien à la cascade. Elle porte l'instantané de ses
// colonnes, que ce soit à l'ouverture du grand livre (déclencheur) ou à la reprise des grands
// livres déjà ouverts. Base jetable : la reprise se joue sur un schéma arrêté avant 0152.
import { randomBytes, randomUUID } from 'node:crypto';
import { types, type Client } from 'pg';
import { loadMigrations } from '../../../../../packages/ledger-sql/src/migrate';
import { CascadeService, eventSnapshot } from '../../../src/configuration/cascade.service';
import { eventColumnKeys } from '../../../src/configuration/settings-catalog';
import { OWNER_URL, connect, withOwner } from '../../support/db';

jest.setTimeout(120_000);
types.setTypeParser(20, (value: string) => BigInt(value));

const DB = `cashless_al_snapshot_${randomBytes(4).toString('hex')}`;
const dbUrl = (): string => {
  const url = new URL(OWNER_URL);
  url.pathname = `/${DB}`;
  return url.toString();
};
/** Une valeur différente du défaut pour chaque réglage porté par une colonne. */
const COLUMNS: Record<string, unknown> = {
  identity_mode: 'ACCOUNT_REQUIRED',
  activation_modes: ['DESK', 'SELF_APP'],
  lost_media_policy: 'REACTIVATE',
  deposit_cash_return_single_max: '1234',
  other_payment_proof_threshold: '111',
  other_payment_supervisor_threshold: '222',
  reversal_window_minutes: 3,
  tap_replay_window_seconds: 5,
  sync_deadline_hours: 9,
  // Au-delà de 2^53 : la forme JSON est un texte.
  card_topup_daily_max_per_card: '9007199254740993',
  card_alert_cards_per_wallet: 4,
  online_connect_timeout_ms: 1500,
  online_total_timeout_ms: 2500,
  online_retries: 1,
  pending_sync_seconds: 20,
  reconcile_sync_seconds: 90,
  heartbeat_seconds: 45,
  local_retention_days: 9,
};
const KEYS = eventColumnKeys()
  .filter((definition) => definition.resolved)
  .map((definition) => definition.key);

describe('version de configuration créée par 0152 : la cascade ne change pas', () => {
  let db: Client;
  const operatorId = randomUUID();
  const organizerId = randomUUID();
  const profileId = randomUUID();
  const migrations = loadMigrations();
  const at = migrations.findIndex((m) => m.version.startsWith('0152_'));

  const newEvent = async (): Promise<string> => {
    const id = randomUUID();
    const names = Object.keys(COLUMNS);
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                          funds_holder, ${names.join(', ')})
       VALUES ($1, $2, $3, 'Sans version', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER',
               ${names.map((_n, i) => `$${i + 5}`).join(', ')})`,
      [id, operatorId, organizerId, profileId, ...Object.values(COLUMNS)],
    );
    return id;
  };
  const cascade = async (eventId: string) => {
    const view = await new CascadeService(null as never).resolve(db, {
      operatorId,
      organizerId,
      eventId,
    });
    return Object.fromEntries(KEYS.map((key) => [key, view[key]!.value]));
  };
  const versions = async (eventId: string) =>
    (
      await db.query<{ settings: Record<string, unknown> }>(
        `SELECT settings FROM config_version WHERE scope_type = 'EVENT' AND scope_id = $1`,
        [eventId],
      )
    ).rows.map((row) => row.settings);
  const snapshot = async (eventId: string) =>
    eventSnapshot((await db.query('SELECT * FROM event WHERE id = $1', [eventId])).rows[0]!);
  const openLedger = (eventId: string) => db.query('SELECT open_event_ledger($1)', [eventId]);

  let resumed: string;
  let before: Record<string, unknown>;

  beforeAll(async () => {
    expect(at).toBeGreaterThan(0);
    await withOwner((owner) => owner.query(`CREATE DATABASE ${DB}`));
    db = await connect(dbUrl());
    for (const migration of migrations.slice(0, at)) await db.query(migration.sql);
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
    await db.query(
      `INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme (test)'
        WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM')`,
    );
    await db.query(
      `INSERT INTO party (id, kind, legal_name, country_code)
       VALUES ($1, 'OPERATOR', 'Prestataire', 'SN')`,
      [operatorId],
    );
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur', 'SN')`,
      [organizerId, operatorId],
    );
    await db.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
                                         breakage_destination)
       VALUES ($1, 'SN', 1, '2026-01-01', 'ORGANIZER')`,
      [profileId],
    );
    resumed = await newEvent();
    await openLedger(resumed);
    before = await cascade(resumed);
    expect(await versions(resumed)).toEqual([]);
    for (const migration of migrations.slice(at)) await db.query(migration.sql);
  });

  afterAll(async () => {
    await db?.end();
    await withOwner((owner) => owner.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`));
  });

  it('chaque réglage en colonne est essayé avec une valeur différente de son défaut', () => {
    expect(Object.keys(COLUMNS).sort()).toEqual([...KEYS].sort());
    for (const definition of eventColumnKeys().filter((d) => d.resolved))
      expect(before[definition.key]).not.toEqual(definition.default);
  });

  it('reprise : mêmes valeurs avant et après, instantané des colonnes', async () => {
    expect(await cascade(resumed)).toEqual(before);
    expect(await versions(resumed)).toEqual([await snapshot(resumed)]);
  });

  it('ouverture du grand livre : mêmes valeurs avant et après, instantané', async () => {
    const eventId = await newEvent();
    const columns = await cascade(eventId);
    await openLedger(eventId);
    expect(await cascade(eventId)).toEqual(columns);
    expect(await versions(eventId)).toEqual([await snapshot(eventId)]);
  });
});
