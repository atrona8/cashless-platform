// Deux vraies sessions (AL WP20, ADR-441, point 8) : deux changements qui tiennent chacun sous le
// plafond anonyme, mais pas ensemble. La seconde attend la première (verrou consultatif de la garde),
// relit après sa validation et est refusée. Sans le verrou, les deux passent.
import { randomInt, randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { OWNER_URL, withOwner } from '../../support/db';

interface World {
  operator: string;
  organizer: string;
  platform: string;
  profile: string;
  event: string;
}

type Write = (db: Client, w: World) => Promise<unknown>;

const insertProfile = async (db: Client, cap: number): Promise<string> => {
  const id = randomUUID();
  await db.query(
    `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
                                       breakage_destination, unidentified_max_balance)
     VALUES ($1, 'SN', $2, '2026-01-01', 'ORGANIZER', $3)`,
    [id, randomInt(10_000, 2_000_000_000), cap],
  );
  return id;
};

const insertEvent = (db: Client, w: World, id: string): Promise<unknown> =>
  db.query(
    `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                        funds_holder)
     VALUES ($1, $2, $3, $4, 'XOF', 'Africa/Dakar', $5, 'ORGANIZER')`,
    [id, w.operator, w.organizer, `E ${id}`, w.profile],
  );

const batch =
  (amount: number): Write =>
  (db, w) =>
    db.query(
      `INSERT INTO media_batch (operator_id, organizer_id, kind, quantity, key_index,
                                deposit_amount, deposit_mode)
       VALUES ($1, $2, 'PUBLIC', 1, 1, $3, 'FROM_BALANCE')`,
      [w.operator, w.organizer, amount],
    );

const activationFee =
  (amount: number): Write =>
  (db, w) =>
    db.query(
      `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                             basis, fixed_amount, trigger, valid_from)
       VALUES ($1, 'EVENT', $2, 'WALLET_PAID', 'ORG_FFEST', 'PER_MEDIA', $3, 'REALTIME',
               clock_timestamp())`,
      [w.operator, w.event, amount],
    );

const bearer =
  (scope: 'EVENT' | 'OPERATOR'): Write =>
  (db, w) =>
    db.query(
      `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
       VALUES ($1, $2, $3, 0, clock_timestamp(), '{"psp_fee_bearer":"CUSTOMER"}')`,
      [w.operator, scope, scope === 'EVENT' ? w.event : w.operator],
    );

/** Règle à 10 % sur la configuration PSP active de l'organisateur. */
const pspRule: Write = (db, w) =>
  db.query(
    `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                           basis, rate_bps, trigger, valid_from)
     SELECT operator_id, 'PSP_CONFIGURATION', psp_configuration_id, 'ORG_FPSP', 'PSP_FRAIS',
            'TOPUP_AMOUNT', 1000, 'REALTIME', clock_timestamp()
       FROM psp_configuration WHERE organizer_id = $1`,
    [w.organizer],
  );

const newEvent: Write = (db, w) => insertEvent(db, w, randomUUID());

/** Prestataire, organisateur, événement au plafond donné, clé de lot et configuration PSP active. */
async function world(cap: number): Promise<World> {
  return withOwner(async (db) => {
    const w = {
      operator: randomUUID(),
      organizer: randomUUID(),
      platform: '',
      profile: '',
      event: randomUUID(),
    };
    await db.query(
      `INSERT INTO party (id, kind, legal_name, country_code) VALUES ($1, 'OPERATOR', $2, 'SN')`,
      [w.operator, `P ${w.operator}`],
    );
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, $3, 'SN')`,
      [w.organizer, w.operator, `O ${w.organizer}`],
    );
    await db.query(
      `INSERT INTO party (kind, legal_name) SELECT 'PLATFORM', 'Plateforme'
        WHERE NOT EXISTS (SELECT 1 FROM party WHERE kind = 'PLATFORM')`,
    );
    const platform = await db.query<{ id: string }>(`SELECT id FROM party WHERE kind = 'PLATFORM'`);
    w.platform = platform.rows[0]!.id;
    w.profile = await insertProfile(db, cap);
    await insertEvent(db, w, w.event);
    await db.query(
      `INSERT INTO tag_key (operator_id, key_index, kms_key_ref, status)
       VALUES ($1, 1, $2, 'ACTIVE')`,
      [w.operator, `test:cap-${w.operator}`],
    );
    const users = [randomUUID(), randomUUID()];
    for (const user of users)
      await db.query(
        `INSERT INTO app_user (id, operator_id, issuer, subject, display_name, email)
         VALUES ($1, $2, 'al', $3, 'P', $3)`,
        [user, w.operator, `${user}@example.test`],
      );
    await db.query(
      `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
              secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by,
              activated_at)
       VALUES ($1, $2, 'WAVE', 'WAVE', $3, $4, 'KYB', 'ACTIVE', true, '2026-01-01', $5, $6, now())`,
      [w.operator, w.organizer, w.platform, `psp/${w.platform}/${w.event}`, ...users],
    );
    return w;
  });
}

/** Attend que la session `pid` soit bloquée par un verrou, ou que son écriture finisse. */
async function waitsOnLock(pid: number, settled: () => boolean): Promise<boolean> {
  return withOwner(async (db) => {
    for (let i = 0; i < 200 && !settled(); i += 1) {
      const { rows } = await db.query(
        `SELECT 1 FROM pg_stat_activity
          WHERE pid = $1 AND wait_event_type = 'Lock'`,
        [pid],
      );
      if (rows.length > 0) return true;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return false;
  });
}

/** `first` écrit sans valider, `second` écrit dans une autre session ; `first` valide ensuite. */
async function race(w: World, first: Write, second: Write) {
  const a = new Client({ connectionString: OWNER_URL });
  const b = new Client({ connectionString: OWNER_URL });
  await a.connect();
  await b.connect();
  try {
    const me = await b.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await a.query('BEGIN');
    await b.query('BEGIN');
    await first(a, w);
    let done = false;
    const outcome = second(b, w)
      .then(
        () => 'accepté',
        (error: { code?: string }) => error.code,
      )
      .finally(() => {
        done = true;
      });
    const waited = await waitsOnLock(me.rows[0]!.pid, () => done);
    await a.query('COMMIT');
    const result = await outcome;
    await b.query('ROLLBACK');
    return { waited, result };
  } finally {
    await a.end();
    await b.end();
  }
}

describe('plafond anonyme : changements simultanés (ADR-441, point 8)', () => {
  const refused = { waited: true, result: 'CL160' };

  it.each<[string, number, Write | undefined, Write, Write]>([
    ['lot puis événement créé', 3000, undefined, batch(3500), newEvent],
    ['événement créé puis lot', 3000, undefined, newEvent, batch(3500)],
    ['frais d’activation puis caution', 3500, batch(2000), activationFee(1200), batch(2400)],
    ['caution puis frais d’activation', 3500, batch(2000), batch(2400), activationFee(1200)],
    ['frais PSP puis caution', 3500, bearerAndDeposit(2000), pspRule, batch(3400)],
    ['caution puis frais PSP', 3500, bearerAndDeposit(2000), batch(3400), pspRule],
    ['prestataire puis organisateur', 3500, ruleAndDeposit(2000), bearer('OPERATOR'), batch(3400)],
    ['organisateur puis prestataire', 3500, ruleAndDeposit(2000), batch(3400), bearer('OPERATOR')],
  ])('%s', async (_label, cap, setup, first, second) => {
    // Profil de l'événement existant : large pour le cas « création », sinon le plafond du cas.
    const w = await world(cap);
    if (setup) await withOwner((db) => setup(db, w));
    if (first === newEvent || second === newEvent)
      await withOwner(async (db) => {
        w.profile = await insertProfile(db, cap);
        await db.query('UPDATE event SET jurisdiction_id = $2 WHERE id = $1', [
          w.event,
          await insertProfile(db, 1_000_000),
        ]);
      });
    expect(await race(w, first, second)).toEqual(refused);
  });

  it('événement passé chez un autre organisateur puis frais d’activation', async () => {
    const w = await world(3000);
    // Second organisateur du même prestataire, avec une caution de 2 000 ; rien chez le premier.
    const organizer = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, $3, 'SN')`,
        [organizer, w.operator, `O ${organizer}`],
      );
      await batch(2000)(db, { ...w, organizer });
    });
    const move: Write = (db) =>
      db.query('UPDATE event SET organizer_id = $2 WHERE id = $1', [w.event, organizer]);
    expect(await race(w, move, activationFee(1500))).toEqual(refused);
  });

  function bearerAndDeposit(amount: number): Write {
    return async (db, w) => {
      await bearer('EVENT')(db, w);
      await batch(amount)(db, w);
    };
  }

  function ruleAndDeposit(amount: number): Write {
    return async (db, w) => {
      await pspRule(db, w);
      await batch(amount)(db, w);
    };
  }
});
