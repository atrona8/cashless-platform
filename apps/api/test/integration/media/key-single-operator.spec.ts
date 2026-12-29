// Une référence de clé de bracelets appartient à un seul prestataire (mission AL, lot WP21 ;
// ADR-442) : la garde tient entre deux transactions simultanées. Les refus simples, les droits et la
// reprise de l'existant sont en pgTAP (tests_al_key_single_operator.sql).
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { connect, OWNER_URL, withOwner } from '../../support/db';
import { createOperators, type Operators } from '../transverse/fixtures';

const INSERT = 'INSERT INTO tag_key (operator_id, key_index, kms_key_ref) VALUES ($1, $2, $3)';
const REFUSED = { code: '23503', constraint: 'tag_key_ref_owner_fkey' };

describe('référence de clé : un seul prestataire, sous concurrence', () => {
  let ops: Operators;
  let first: Client;
  let second: Client;
  let index = 0;

  beforeAll(async () => {
    ops = await createOperators();
  });
  beforeEach(async () => {
    [first, second] = await Promise.all([connect(OWNER_URL), connect(OWNER_URL)]);
  });
  afterEach(async () => {
    await Promise.all([first.end(), second.end()]);
  });

  /** Attend que la seconde session bute sur le verrou de la première. */
  const blocked = async () => {
    const { rows } = await second.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    return async () => {
      for (let waited = 0; waited < 10_000; waited += 20) {
        const state = await withOwner((db) =>
          db.query('SELECT 1 FROM pg_stat_activity WHERE pid = $1 AND wait_event_type = $2', [
            rows[0]!.pid,
            'Lock',
          ]),
        );
        if (state.rowCount) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error('la seconde transaction n’attend pas la première');
    };
  };

  /** `first` écrit sans valider, `second` écrit ensuite, puis `first` termine par `end`. */
  const race = async (
    write: [string, unknown[]],
    concurrent: [string, unknown[]],
    end: 'COMMIT' | 'ROLLBACK',
    isolation = 'READ COMMITTED',
  ) => {
    const waitBlocked = await blocked();
    await second.query(`BEGIN ISOLATION LEVEL ${isolation}`);
    await second.query('SELECT 1');
    await first.query('BEGIN');
    await first.query(...write);
    const pending = second.query(...concurrent).then(
      () => 'ok' as const,
      (error: { code: string; constraint?: string }) => ({
        code: error.code,
        constraint: error.constraint,
      }),
    );
    await waitBlocked();
    await first.query(end);
    const outcome = await pending;
    await second.query(outcome === 'ok' ? 'COMMIT' : 'ROLLBACK');
    return outcome;
  };
  const insert = (operatorId: string, ref: string): [string, unknown[]] => [
    INSERT,
    [operatorId, (index += 1), ref],
  ];
  const owners = async (ref: string) =>
    withOwner(async (db) =>
      (
        await db.query<{ operator_id: string }>(
          'SELECT DISTINCT operator_id FROM tag_key WHERE kms_key_ref = $1',
          [ref],
        )
      ).rows.map((row) => row.operator_id),
    );

  it('deux insertions simultanées de deux prestataires : la seconde est refusée', async () => {
    const ref = `fake-kms:hmac:${randomUUID()}`;
    expect(await race(insert(ops.a, ref), insert(ops.b, ref), 'COMMIT')).toEqual(REFUSED);
    expect(await owners(ref)).toEqual([ops.a]);
  });

  it('première insertion annulée : la référence reste libre pour la seconde', async () => {
    const ref = `fake-kms:hmac:${randomUUID()}`;
    expect(await race(insert(ops.a, ref), insert(ops.b, ref), 'ROLLBACK')).toBe('ok');
    expect(await owners(ref)).toEqual([ops.b]);
  });

  it('deux insertions simultanées du même prestataire : les deux passent', async () => {
    const ref = `fake-kms:hmac:${randomUUID()}`;
    expect(await race(insert(ops.a, ref), insert(ops.a, ref), 'COMMIT')).toBe('ok');
    expect(await owners(ref)).toEqual([ops.a]);
  });

  it('modification simultanée vers une référence en cours d’insertion : refusée', async () => {
    const ref = `fake-kms:hmac:${randomUUID()}`;
    const mine = insert(ops.b, `fake-kms:hmac:${randomUUID()}`);
    await withOwner((db) => db.query(...mine));
    const update: [string, unknown[]] = [
      'UPDATE tag_key SET kms_key_ref = $3 WHERE operator_id = $1 AND key_index = $2',
      [ops.b, index, ref],
    ];
    expect(await race(insert(ops.a, ref), update, 'COMMIT')).toEqual(REFUSED);
    expect(await owners(ref)).toEqual([ops.a]);
  });

  it('isolation SERIALIZABLE : la seconde échoue, sans partage', async () => {
    const ref = `fake-kms:hmac:${randomUUID()}`;
    const outcome = await race(insert(ops.a, ref), insert(ops.b, ref), 'COMMIT', 'SERIALIZABLE');
    expect(outcome).toMatchObject({ code: '40001' });
    expect(await owners(ref)).toEqual([ops.a]);
  });
});
