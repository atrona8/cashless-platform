// Données de DÉMONSTRATION de la mission 14m (back-office, écrans restants). Développement seulement : refuse
// NODE_ENV=production, la configuration de production et toute base hors de `seed-guard.ts`
// (`cashless_dev|test|demo|wp*`) ; toutes les URL de base que le processus utilisera doivent viser la même base.
// À lancer APRÈS `seed-demo.ts`, `seed-staff.ts` et `seed-backoffice-demo.ts` (ventes, terminaux, vendeurs) :
//   node --require ./tools/demo-data/swc-register.cjs tools/demo-data/seed-14m-demo.ts
//
// Écrit (idempotent : identifiants fixes ou `ON CONFLICT DO NOTHING`, relancer ne duplique rien) :
//   1. SUP-08 : trois demandes d'annulation sur des ventes de l'événement A (deux en attente, un refus décidé) ;
//   2. OPE-14 : un portefeuille de l'app bloqué par une contestation (recharge, contestation, portefeuille BLOCKED) ;
//   3. COM-08 : un événement « Soirée de clôture Sons du Fleuve » encore LIVE dont la fin est dépassée de trois heures ;
//      la fonction de la base `ops_issue_closing_reminders` pose le rappel et les notifications des organisateurs ;
//   4. PLT-09 : un compte SMS FACTICE (fournisseur FAKE_A, expéditeur TERANGA, inactif, sans secret) pour le prestataire A ;
//   5. MCH-07 : trois versements du commerçant « Le Comptoir du Baobab » (en cours, confirmé, échoué).
//
// DÉROGATION CONSIGNÉE (démo seulement, comme `seed-14i-demo.ts`) : amorçage par le rôle propriétaire. La contestation
// et le portefeuille bloqué sont posés avec les déclencheurs suspendus (`session_replication_role = replica`, comme
// `apps/api/test/integration/reconciliation/statement-fixtures.ts`) : la chaîne réelle (notification signée du PSP)
// est éprouvée par les tests de la mission 6. Ce chemin et le compte SMS factice ne doivent JAMAIS tourner en
// production, d'où la garde ci-dessous (refus avant toute écriture, vérifié par
// `apps/api/test/unit/tools/seed-14m-guard.spec.ts`).
import 'reflect-metadata';
import type { Client } from 'pg';
import { loadConfig } from '../../apps/api/src/config/config';
import * as dbSupport from '../../apps/api/test/support/db';
import { demoId } from './seed-demo';
import { guardTarget } from './seed-14m-guard';

const OP = demoId('operator:A');
const ORG = demoId('organizer:A');
const EVENT_A = demoId('event:A');
const MERCHANT = demoId('merchant:Bar Démo');
/** Événement LIVE à fin dépassée (fixe : relancer ne crée rien de plus). */
export const EVENT_LATE = demoId('event:14M-LATE-CLOSING');
export const EVENT_LATE_NAME = 'Soirée de clôture Sons du Fleuve';
const SUPERVISOR_SUBJECT = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0003';
const OPERATOR_SUBJECT = '5f0c6a3e-0b1d-4c6e-9a51-6d2f1e7a0002';

const { withOwner } = dbSupport;
const log = (message: string): void => console.log(`[seed-14m-demo] ${message}`);

async function userBySubject(db: Client, subject: string): Promise<string | undefined> {
  const r = await db.query<{ id: string }>(`SELECT id FROM app_user WHERE subject = $1 LIMIT 1`, [
    subject,
  ]);
  return r.rows[0]?.id;
}

/** 1. SUP-08 : demandes d'annulation sur des ventes existantes (jamais de vente créée ici). */
async function reversalRequests(db: Client, supervisor: string | undefined): Promise<void> {
  const sales = await db.query<{
    tx: string;
    device_id: string;
    vendor_id: string;
    session: string;
  }>(
    `SELECT t.id AS tx, t.device_id, a.vendor_id,
            (SELECT s.id FROM vendor_session s WHERE s.device_id = t.device_id AND s.vendor_id = a.vendor_id
              ORDER BY s.opened_at DESC LIMIT 1) AS session
       FROM journal_transaction t
       JOIN sale_attribution a ON a.transaction_id = t.id AND a.vendor_id IS NOT NULL
      WHERE t.event_id = $1 AND t.type = 'PURCHASE' AND t.device_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM approval_request ar WHERE ar.target_id = t.id AND ar.status = 'PENDING')
      ORDER BY t.occurred_at, t.id LIMIT 3`,
    [EVENT_A],
  );
  const usable = sales.rows.filter((s) => s.session);
  if (usable.length < 3 || !supervisor) {
    log(
      'demandes d’annulation NON posées : il faut trois ventes de l’événement A avec session de vendeur (seed-backoffice-demo.ts) et superviseur.demo (seed-staff.ts).',
    );
    return;
  }
  const specs = [
    { key: 'pending-1', reason: 'INPUT_ERROR', note: 'Prix saisi deux fois', refused: null },
    { key: 'pending-2', reason: 'CUSTOMER_CANCELLED', note: null, refused: null },
    {
      key: 'refused-1',
      reason: 'OTHER',
      note: 'Client mécontent',
      refused: 'Montant conforme au ticket de caisse',
    },
  ];
  let written = 0;
  for (const [i, spec] of specs.entries()) {
    const sale = usable[i]!;
    const r = await db.query(
      `INSERT INTO sale_reversal_request (id, operator_id, event_id, transaction_id, device_id, vendor_id,
                                          vendor_session_id, reason, note, status, decided_by, decided_at,
                                          refusal_reason, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now() - ($14 || ' minutes')::interval)
       ON CONFLICT DO NOTHING`,
      [
        demoId(`sale-reversal:${spec.key}`),
        OP,
        EVENT_A,
        sale.tx,
        sale.device_id,
        sale.vendor_id,
        sale.session,
        spec.reason,
        spec.note,
        spec.refused ? 'REFUSED' : 'PENDING',
        spec.refused ? supervisor : null,
        spec.refused ? new Date() : null,
        spec.refused,
        String(20 - i * 6),
      ],
    );
    written += r.rowCount ?? 0;
  }
  log(`demandes d’annulation : ${written} écrites (0 = déjà présentes).`);
}

/** 2. OPE-14 : portefeuille bloqué par une contestation (déclencheurs suspendus : dérogation de démo). */
async function blockedWallet(db: Client): Promise<void> {
  const wallet = demoId('wallet:14M-BLOCKED');
  const exists = await db.query(`SELECT 1 FROM wallet WHERE id = $1`, [wallet]);
  if (exists.rowCount) return log('portefeuille bloqué déjà présent.');
  const ledger = await db.query<{ id: string; currency: string }>(
    `SELECT id, trim(currency) AS currency FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
    [EVENT_A],
  );
  const device = await db.query<{ id: string }>(
    `SELECT id FROM device WHERE event_id = $1 AND status = 'ACTIVE' ORDER BY serial LIMIT 1`,
    [EVENT_A],
  );
  const person = await userBySubject(db, OPERATOR_SUBJECT);
  if (!ledger.rows[0] || !device.rows[0] || !person)
    return log('portefeuille bloqué NON posé : grand livre, terminal ou personne de démo absents.');
  const topup = demoId('psp-topup:14M-BLOCKED');
  await db.query('BEGIN');
  try {
    await db.query('SET LOCAL session_replication_role = replica');
    await db.query(
      `INSERT INTO wallet (id, operator_id, ledger_id, status, other_block) VALUES ($1, $2, $3, 'BLOCKED', false)`,
      [wallet, OP, ledger.rows[0].id],
    );
    await db.query(
      `INSERT INTO psp_topup (psp_topup_id, operator_id, ledger_id, event_id, wallet_id, psp_configuration_id,
                              method, provider, amount, currency, fee_amount, status, provider_payment_ref,
                              expires_at, requested_by_kind, device_id, person_id, topup_tx_id, created_at,
                              succeeded_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'WAVE', 'FAKE', 15000, $7, 0, 'SUCCEEDED', 'demo-14m-pay-1',
               now() + interval '1 hour', 'DESK', $8, $9, $10, now() - interval '2 days', now() - interval '2 days')`,
      [
        topup,
        OP,
        ledger.rows[0].id,
        EVENT_A,
        wallet,
        demoId('psp-configuration:14M'),
        ledger.rows[0].currency,
        device.rows[0].id,
        person,
        demoId('tx:14M-BLOCKED-TOPUP'),
      ],
    );
    await db.query(
      `INSERT INTO psp_chargeback (operator_id, psp_configuration_id, provider_dispute_id, psp_topup_id, amount,
                                   wallet_blocked, blocked_at)
       VALUES ($1, $2, 'demo-14m-dispute-1', $3, 15000, true, now() - interval '1 day')`,
      [OP, demoId('psp-configuration:14M'), topup],
    );
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
  log('portefeuille bloqué par une contestation posé (15 000, déblocage à deux administrateurs).');
}

/** 3. COM-08 : événement LIVE dont la fin est dépassée, rappel et notifications par la fonction de la base. */
async function lateClosing(db: Client): Promise<void> {
  const exists = await db.query(`SELECT 1 FROM event WHERE id = $1`, [EVENT_LATE]);
  if (exists.rowCount === 0) {
    await db.query('BEGIN');
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [OP]);
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder,
                            starts_at, ends_at)
         SELECT $1, $2, $3, $4, 'XOF', 'Africa/Dakar', jurisdiction_id, 'ORGANIZER',
                now() - interval '2 days', now() - interval '3 hours' FROM event WHERE id = $5`,
        [EVENT_LATE, OP, ORG, EVENT_LATE_NAME, EVENT_A],
      );
      await db.query('SELECT open_event_ledger($1)', [EVENT_LATE]);
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
    await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
    try {
      await db.query(`UPDATE event SET status = 'LIVE' WHERE id = $1`, [EVENT_LATE]);
    } finally {
      await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
    }
    log(`événement « ${EVENT_LATE_NAME} » posé (LIVE, fin dépassée de trois heures).`);
  }
  const issued = await db.query<{ n: number }>('SELECT ops_issue_closing_reminders() AS n');
  log(
    `rappels de clôture émis : ${issued.rows[0]!.n} notification(s) nouvelle(s) (0 = déjà émis).`,
  );
}

/** 4. PLT-09 : compte SMS factice, inactif, sans secret (le secret se saisit à l'écran). */
async function smsAccount(db: Client, by: string | undefined): Promise<void> {
  const r = await db.query(
    `INSERT INTO operator_sms_account (operator_id, provider, sender_id, active, updated_by)
     VALUES ($1, 'FAKE_A', 'TERANGA', false, $2) ON CONFLICT DO NOTHING`,
    [OP, by ?? null],
  );
  log(`compte SMS factice (FAKE_A, TERANGA) : ${r.rowCount} écrit (0 = déjà présent).`);
}

/** 5. MCH-07 : trois versements du commerçant (en cours, confirmé, échoué). */
async function payouts(db: Client, initiator: string | undefined, approver: string | undefined) {
  const ledger = await db.query<{ id: string }>(
    `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
    [EVENT_A],
  );
  const tx = await db.query<{ id: string }>(
    `SELECT id FROM journal_transaction WHERE ledger_id = $1 AND type = 'PURCHASE' ORDER BY occurred_at LIMIT 1`,
    [ledger.rows[0]?.id],
  );
  if (!ledger.rows[0] || !tx.rows[0] || !initiator || !approver) {
    log('versements NON posés : grand livre, vente ou personnes de démo absents.');
    return;
  }
  const rows = [
    { key: 'initiated', amount: 120_000, status: 'INITIATED', ref: null, fail: null, days: 0 },
    {
      key: 'confirmed',
      amount: 85_000,
      status: 'CONFIRMED',
      ref: 'WAVE-DEMO-14M-1',
      fail: null,
      days: 3,
    },
    {
      key: 'failed',
      amount: 40_000,
      status: 'FAILED',
      ref: null,
      fail: 'Numéro non joignable',
      days: 5,
    },
  ];
  let written = 0;
  await db.query('BEGIN');
  try {
    await db.query('SET LOCAL session_replication_role = replica');
    for (const p of rows) {
      const settled = p.status !== 'INITIATED';
      const r = await db.query(
        `INSERT INTO payout (id, operator_id, ledger_id, beneficiary_id, amount, method, status, external_ref,
                             initiated_at, initiated_by, approved_by, settled_at, initiated_tx_id, settled_tx_id,
                             msisdn, failure_reason, confirmed_by, confirmed_at)
         VALUES ($1, $2, $3, $4, $5, 'WAVE', $6, $7, now() - ($8 || ' days')::interval, $9, $10,
                 $11, $12, $13, '+221770000011', $14, $15, $16)
         ON CONFLICT DO NOTHING`,
        [
          demoId(`payout:14M-${p.key}`),
          OP,
          ledger.rows[0].id,
          MERCHANT,
          p.amount,
          p.status,
          p.ref,
          String(p.days),
          initiator,
          approver,
          settled ? new Date() : null,
          tx.rows[0].id,
          settled ? tx.rows[0].id : null,
          p.fail,
          settled ? approver : null,
          settled ? new Date() : null,
        ],
      );
      written += r.rowCount ?? 0;
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  }
  log(`versements du commerçant : ${written} écrits (0 = déjà présents).`);
}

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
  const target = guardTarget(process.env.NODE_ENV, config.production, { ...urls, ...fromEnv });
  log(
    `base visée : ${target.database} (${target.endpoint}) ; URL vérifiées : ${target.urls.join(', ')}`,
  );

  await withOwner(async (db) => {
    const event = await db.query(`SELECT 1 FROM event WHERE id = $1`, [EVENT_A]);
    if (event.rowCount === 0)
      throw new Error(
        "Événement de démo A absent : lancer d'abord seed-demo.ts, seed-staff.ts puis seed-backoffice-demo.ts.",
      );
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [OP]);
    const supervisor = await userBySubject(db, SUPERVISOR_SUBJECT);
    const operator = await userBySubject(db, OPERATOR_SUBJECT);
    await reversalRequests(db, supervisor);
    await blockedWallet(db);
    await lateClosing(db);
    await smsAccount(db, operator);
    await payouts(db, operator, supervisor);
  });
}

if (require.main === module)
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
