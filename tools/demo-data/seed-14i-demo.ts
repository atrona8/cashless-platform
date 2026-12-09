// Données de DÉMONSTRATION de la mission 14i (appels des stands, redevance, jours fermés). Développement seulement :
// refuse NODE_ENV=production, la configuration de production et toute base hors de `seed-guard.ts`
// (`cashless_dev|test|demo|wp*`) ; toutes les URL de base que le processus utilisera doivent viser la même base.
// À lancer APRÈS `seed-demo.ts`, `seed-staff.ts` et `seed-backoffice-demo.ts` :
//   node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-14i-demo.ts
//
// Écrit (idempotent : identifiants fixes, relancer ne duplique rien) :
//   1. un événement « Démo 14i — redevance » du prestataire A, mené au statut CLOSED avec une étape PLATFORM_FEE
//      (écritures PLT_REDEV et PLT_TAX) : le déclencheur de la base fait naître la ligne de redevance (À VALIDER) ;
//   2. deux appels de stand sur l'événement A (en cours) : un OUVERT, un PRIS par `superviseur.demo` ;
//   3. le calendrier du Sénégal : samedi et dimanche (hebdomadaires), 4 avril (annuel), Tabaski de l'année suivante.
//
// DÉROGATION CONSIGNÉE (démo seulement, comme `seed-platform-demo.ts`) : amorçage par le rôle propriétaire. Le passage
// au statut CLOSED suspend la garde de statut de l'événement le temps de la mise à jour (la clôture complète est
// éprouvée par les tests de clôture) et les écritures PLATFORM_FEE sont posées avec les déclencheurs du grand livre
// suspendus (comme `apps/api/test/integration/royalty/royalty-fixtures.ts`) : ce chemin ne doit JAMAIS tourner en
// production, d'où la garde ci-dessous (refus avant toute écriture, vérifié par `apps/api/test/unit/seed-14i-guard.spec.ts`).
import 'reflect-metadata';
import { loadConfig } from '../../apps/api/src/config/config';
import * as dbSupport from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';
import { guardTarget } from './seed-14i-guard';

const OP = demoId('operator:A');
const ORG = demoId('organizer:A');
const EVENT_A = demoId('event:A');
/** Événement mené au CLOSED de la démo (fixe : relancer ne crée rien de plus). */
export const EVENT_ROYALTY = demoId('event:14I-ROYALTY');
export const EVENT_ROYALTY_NAME = 'Démo 14i — redevance';
export const REDEV = 250_000;
export const TAX = 45_000;
const SUPERVISOR_SUBJECT = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003';
const PLATFORM_SUBJECT = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0005';

const { withOwner } = dbSupport;
const log = (message: string): void => console.log(`[seed-14i-demo] ${message}`);

/** Tabaski (Aïd el-Kébir) : dates indicatives, À CONFIRMER chaque année par la plateforme (annoncée à la lune). */
export const TABASKI: Record<number, string> = {
  2027: '2027-05-17',
  2028: '2028-05-06',
  2029: '2029-04-25',
};

async function main(): Promise<void> {
  const config = loadConfig();
  const urls = Object.fromEntries(
    Object.entries(dbSupport).filter(
      ([name, value]) => name.endsWith('_URL') && typeof value === 'string',
    ),
  ) as Record<string, string>;
  const fromEnv = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name, value]) =>
        name.startsWith('DATABASE_URL_') && name !== 'DATABASE_URL_OWNER' && value !== undefined,
    ),
  ) as Record<string, string>;
  const target = guardTarget(process.env.NODE_ENV, config.production, {
    ...urls,
    ...fromEnv,
  });
  log(
    `base visée : ${target.database} (${target.endpoint}) ; URL vérifiées : ${target.urls.join(', ')}`,
  );

  await withOwner(async (db) => {
    const event = await db.query(`SELECT 1 FROM event WHERE id = $1`, [EVENT_A]);
    if (event.rowCount === 0)
      throw new Error(
        "Événement de démo A absent : lancer d'abord seed-demo.ts puis seed-staff.ts.",
      );

    // ----- 1. événement CLOSED avec PLATFORM_FEE -> ligne de redevance
    const exists = await db.query(`SELECT 1 FROM event WHERE id = $1`, [EVENT_ROYALTY]);
    if (exists.rowCount === 0) {
      await db.query('BEGIN');
      try {
        await db.query(`SELECT set_config('app.operator_id', $1, true)`, [OP]);
        await db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
           SELECT $1, $2, $3, $4, 'XOF', 'Africa/Dakar', jurisdiction_id, 'ORGANIZER' FROM event WHERE id = $5`,
          [EVENT_ROYALTY, OP, ORG, EVENT_ROYALTY_NAME, EVENT_A],
        );
        const ledger = (
          await db.query<{ l: string }>('SELECT open_event_ledger($1) AS l', [EVENT_ROYALTY])
        ).rows[0]!.l;
        const tx = demoId('tx:14I-PLATFORM-FEE');
        await db.query('SET LOCAL session_replication_role = replica');
        await db.query(
          `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at, source)
           VALUES ($1, $2, $3, $4, 'PLATFORM_FEE', 'demo-14i-platform-fee', 'demo', now(), 'BATCH')`,
          [tx, OP, ledger, EVENT_ROYALTY],
        );
        for (const [line, purpose, amount] of [
          [1, 'PLT_REDEV', REDEV],
          [2, 'PLT_TAX', TAX],
        ] as const)
          await db.query(
            `INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
             VALUES ($1, $2, $3, $4, (SELECT id FROM account WHERE ledger_id = $2 AND purpose = $5), $6)`,
            [OP, ledger, tx, line, purpose, -amount],
          );
        await db.query('SET LOCAL session_replication_role = DEFAULT');
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }
      await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
      try {
        await db.query(`UPDATE event SET status = 'CLOSED' WHERE id = $1`, [EVENT_ROYALTY]);
      } finally {
        await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
      }
      log(`événement « ${EVENT_ROYALTY_NAME} » mené au CLOSED avec PLATFORM_FEE (${REDEV + TAX}).`);
    } else log('événement de redevance déjà présent.');
    const line = await db.query<{ status: string; amount_ttc: string }>(
      `SELECT status, amount_ttc::text FROM royalty_line WHERE event_id = $1`,
      [EVENT_ROYALTY],
    );
    log(
      line.rowCount === 0
        ? 'ATTENTION : aucune ligne de redevance née (déclencheur absent ?).'
        : `ligne de redevance : ${line.rows[0]!.status}, ${line.rows[0]!.amount_ttc} TTC.`,
    );

    // ----- 2. deux appels de stand sur l'événement A (un ouvert, un pris)
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OP]);
    const devices = await db.query<{ id: string; pos_id: string }>(
      `SELECT d.id, d.pos_id FROM device d JOIN event e ON e.id = d.event_id AND e.status = 'LIVE'
        WHERE d.event_id = $1 AND d.pos_id IS NOT NULL AND d.status = 'ACTIVE' ORDER BY d.serial LIMIT 2`,
      [EVENT_A],
    );
    const supervisor = await db.query<{ id: string }>(
      `SELECT id FROM app_user WHERE subject = $1 LIMIT 1`,
      [SUPERVISOR_SUBJECT],
    );
    if (devices.rowCount! < 2 || supervisor.rowCount === 0)
      log(
        'appels de stand NON posés : il faut deux terminaux actifs avec point de vente sur l’événement A (seed-backoffice-demo.ts) et superviseur.demo (seed-staff.ts).',
      );
    else {
      const open = await db.query(
        `INSERT INTO stand_call (id, operator_id, event_id, device_id, pos_id, reason, note)
         VALUES ($1, $2, $3, $4, $5, 'CASH', 'Monnaie manquante au stand') ON CONFLICT DO NOTHING`,
        [demoId('stand-call:open'), OP, EVENT_A, devices.rows[0]!.id, devices.rows[0]!.pos_id],
      );
      const taken = await db.query(
        `INSERT INTO stand_call (id, operator_id, event_id, device_id, pos_id, reason, status, taken_by, taken_at)
         VALUES ($1, $2, $3, $4, $5, 'TERMINAL', 'TAKEN', $6, clock_timestamp()) ON CONFLICT DO NOTHING`,
        [
          demoId('stand-call:taken'),
          OP,
          EVENT_A,
          devices.rows[1]!.id,
          devices.rows[1]!.pos_id,
          supervisor.rows[0]!.id,
        ],
      );
      log(
        `appels de stand : ${open.rowCount} ouvert et ${taken.rowCount} pris écrits (0 = déjà présent).`,
      );
    }

    // ----- 3. calendrier du Sénégal
    const platform = await db.query<{ id: string }>(
      `SELECT id FROM app_user WHERE subject = $1 LIMIT 1`,
      [PLATFORM_SUBJECT],
    );
    if (platform.rowCount === 0)
      log('jours fermés NON posés : plateforme.demo absente (seed-staff.ts).');
    else {
      const by = platform.rows[0]!.id;
      const nextYear = new Date().getFullYear() + 1;
      const days: Array<[string, number | null, string | null, string | null, string]> = [
        ['WEEKLY', 6, null, null, 'Samedi'],
        ['WEEKLY', 7, null, null, 'Dimanche'],
        ['FIXED', null, '04-04', null, 'Fête de l’indépendance'],
      ];
      const tabaski = TABASKI[nextYear];
      if (tabaski)
        days.push(['DATED', null, null, tabaski, `Tabaski ${nextYear} (date à confirmer)`]);
      else log(`Tabaski ${nextYear} : date non connue du script, à ajouter par PLT-08.`);
      let written = 0;
      for (const [kind, weekday, monthDay, onDate, label] of days) {
        const r = await db.query(
          `INSERT INTO closed_day (country_code, kind, weekday, month_day, on_date, label, created_by)
           VALUES ('SN', $1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [kind, weekday, monthDay, onDate, label, by],
        );
        written += r.rowCount ?? 0;
      }
      log(`jours fermés du Sénégal : ${written} écrits (0 = déjà présents).`);
    }
  });
}

if (require.main === module)
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
