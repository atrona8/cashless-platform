// Jeu construit des lectures du prestataire (mission 14f, WP03) : événements LIVE et DRAFT, achats du festivalier et
// du guichet, recharge espèces, terminaux vus ou non, anomalies, droits. Posé par le propriétaire, FK suspendues
// (`session_replication_role = replica`) : les contraintes de forme (CHECK) restent appliquées.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { ensurePlatformParty } from '../../support/conforming-ledger';

/** Instant local d'un fuseau : jour d'aujourd'hui (+ `day`) à `hhmm`, rendu en SQL (l'horloge est celle de la base). */
export const localAt = (tz: string, day: number, hhmm: string): string =>
  `(((now() AT TIME ZONE '${tz}')::date + ${day}) + time '${hhmm}') AT TIME ZONE '${tz}'`;

export interface WorldIds {
  organizer1: string;
  organizer2: string;
  live1: string;
  liveEnded: string;
  draft: string;
  liveEur: string;
  anomalyRefund1: string;
  anomalyRefund2: string;
  phoneRaw: string;
}

interface Opts {
  /** Libellé des noms propres à ce prestataire (détection de fuite). */
  label: string;
  amountBase?: number;
}

/** Deux organisateurs, quatre événements, leurs grands livres, achats, terminaux, anomalies, droits, versements. */
export async function seedConsoleWorld(db: Client, operatorId: string, o: Opts): Promise<WorldIds> {
  const k = o.amountBase ?? 1;
  const id = () => randomUUID();
  const ids: WorldIds = {
    organizer1: id(),
    organizer2: id(),
    live1: id(),
    liveEnded: id(),
    draft: id(),
    liveEur: id(),
    anomalyRefund1: id(),
    anomalyRefund2: id(),
    phoneRaw: '+221771234118',
  };
  await db.query('SET session_replication_role = replica');
  try {
    const party = (pid: string, kind: string, name: string) =>
      db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, $2, $3, $4, 'SN')`,
        [pid, kind, operatorId, name],
      );
    await party(ids.organizer1, 'ORGANIZER', `${o.label} Orga 1`);
    await party(ids.organizer2, 'ORGANIZER', `${o.label} Orga 2`);
    const profile = id();
    await db.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
       VALUES ($1, 'SN', (1000000 + floor(random() * 1000000000))::int, '2026-01-01', 'ORGANIZER')`,
      [profile],
    );
    const ledgers = new Map<string, string>();
    // Grands livres écrits à la main : la console compte exactement ces comptes et ces écritures.
    const platform = await ensurePlatformParty(db);
    const event = async (
      eid: string,
      org: string,
      name: string,
      status: string,
      tz: string,
      currency: string,
      ends: string,
    ) => {
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, status, starts_at, ends_at,
                            jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, $4, $5, $6, $7, now() - interval '3 days', ${ends}, $8, 'ORGANIZER')`,
        [eid, operatorId, org, `${o.label} ${name}`, currency, tz, status, profile],
      );
      const lid = id();
      ledgers.set(eid, lid);
      await db.query(
        `INSERT INTO ledger (id, operator_id, scope_type, scope_id, currency, issuer_id, funds_holder_id)
         VALUES ($1, $2, 'EVENT', $3, $4, $5, $5)`,
        [lid, operatorId, eid, currency, platform],
      );
    };
    await event(
      ids.live1,
      ids.organizer1,
      'Dakar Live',
      'LIVE',
      'Africa/Dakar',
      'XOF',
      `now() + interval '2 days'`,
    );
    await event(
      ids.liveEnded,
      ids.organizer1,
      'Tokyo Fini',
      'LIVE',
      'Asia/Tokyo',
      'XOF',
      `now() - interval '1 day'`,
    );
    await event(
      ids.draft,
      ids.organizer2,
      'Brouillon',
      'DRAFT',
      'Africa/Dakar',
      'XOF',
      `now() + interval '9 days'`,
    );
    await event(
      ids.liveEur,
      ids.organizer2,
      'Paris Live',
      'LIVE',
      'Europe/Paris',
      'EUR',
      `now() + interval '1 day'`,
    );

    const topup = async (p: {
      event: string;
      kind: 'CUSTOMER' | 'DESK';
      status: string;
      amount: number;
      method?: string;
      when?: string;
      tz?: string;
      anomaly?: string;
      reason?: string;
      customer?: string;
    }) => {
      const tid = id();
      const succeeded = p.status === 'SUCCEEDED';
      const currency = p.event === ids.liveEur ? 'EUR' : 'XOF';
      await db.query(
        `INSERT INTO psp_topup (psp_topup_id, operator_id, ledger_id, event_id, wallet_id, psp_configuration_id, method,
            provider, amount, currency, fee_amount, status, provider_payment_ref, expires_at, requested_by_kind,
            device_id, person_id, customer_id, topup_tx_id, failure_reason, anomaly_id, card_fingerprint, three_ds,
            succeeded_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, ${succeeded ? '0' : 'NULL'}, $10, $11,
                 now() + interval '1 day', $12, $13, $14, $15, $16, $17, $18, $19, $20, ${succeeded ? p.when : 'NULL'})`,
        [
          tid,
          operatorId,
          ledgers.get(p.event),
          p.event,
          id(),
          id(),
          p.method ?? 'WAVE',
          p.amount * k,
          currency,
          p.status,
          `ref-${tid}`,
          p.kind,
          p.kind === 'DESK' ? id() : null,
          p.kind === 'DESK' ? id() : null,
          p.kind === 'CUSTOMER' ? (p.customer ?? id()) : null,
          succeeded ? id() : null,
          p.reason ?? (succeeded || p.status === 'PENDING' ? null : 'PSP_FAILED'),
          p.anomaly ?? null,
          p.method === 'CARD' ? `fp-${tid}` : null,
          p.method === 'CARD' ? 'SUCCEEDED' : null,
        ],
      );
      return tid;
    };
    const dakar = (day: number, hhmm: string) => localAt('Africa/Dakar', day, hhmm);
    // Dakar : 23 h 30 locale d'aujourd'hui (compté), 00 h 30 demain et 23 h 30 hier (non), guichet, attente.
    await topup({
      event: ids.live1,
      kind: 'CUSTOMER',
      status: 'SUCCEEDED',
      amount: 1000,
      when: dakar(0, '23:30'),
    });
    await topup({
      event: ids.live1,
      kind: 'CUSTOMER',
      status: 'SUCCEEDED',
      amount: 500,
      when: dakar(1, '00:30'),
      method: 'ORANGE_MONEY',
    });
    await topup({
      event: ids.live1,
      kind: 'CUSTOMER',
      status: 'SUCCEEDED',
      amount: 700,
      when: dakar(-1, '23:30'),
    });
    await topup({
      event: ids.live1,
      kind: 'DESK',
      status: 'SUCCEEDED',
      amount: 2000,
      when: dakar(0, '12:00'),
    });
    await topup({ event: ids.live1, kind: 'CUSTOMER', status: 'PENDING', amount: 400 });
    // Tokyo : « aujourd'hui » est celui de Tokyo, pas celui de Dakar.
    await topup({
      event: ids.liveEnded,
      kind: 'CUSTOMER',
      status: 'SUCCEEDED',
      amount: 100,
      when: localAt('Asia/Tokyo', 0, '01:00'),
      method: 'CARD',
    });
    // Brouillon : jamais compté.
    await topup({
      event: ids.draft,
      kind: 'CUSTOMER',
      status: 'SUCCEEDED',
      amount: 9999,
      when: dakar(0, '10:00'),
    });
    await topup({
      event: ids.liveEur,
      kind: 'DESK',
      status: 'SUCCEEDED',
      amount: 50,
      when: localAt('Europe/Paris', 0, '10:00'),
    });

    // Recharge espèces du jour, quatre lignes comme l'API (caisse, conversion aller et retour,
    // portefeuille) : le montant crédité compte une fois.
    const cashTx = id();
    await db.query(
      `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                        occurred_at, source)
       VALUES ($1, $2, $3, $4, 'TOPUP_CASH', $5, 'h', ${dakar(0, '09:00')}, 'ONLINE')`,
      [cashTx, operatorId, ledgers.get(ids.live1), ids.live1, `cash:${cashTx}`],
    );
    const walletAccount = id();
    const conversion = id();
    await db.query(
      `INSERT INTO account (id, operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
       VALUES ($1::uuid, $2, $3, 'L-WAL-' || $1::text, 'CLAIM', 'WALLET_PAID', $4, 'C')`,
      [walletAccount, operatorId, ledgers.get(ids.live1), id()],
    );
    await db.query(
      `INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
       VALUES ($1, $2, $3, 1, $4, $8), ($1, $2, $3, 2, $5, -$8::bigint),
              ($1, $2, $3, 3, $6, $8), ($1, $2, $3, 4, $7, -$8::bigint)`,
      [
        operatorId,
        ledgers.get(ids.live1),
        cashTx,
        id(),
        conversion,
        conversion,
        walletAccount,
        3000 * k,
      ],
    );

    // Terminaux de l'événement Dakar : vu à l'instant (en ligne), vu il y a 10 min et jamais vu (hors ligne),
    // suspendu (exclu) ; un terminal de l'événement brouillon (exclu).
    const device = (eid: string, status: string, seen: string | null) =>
      db.query(
        `INSERT INTO device (operator_id, event_id, serial, status, last_seen_at)
         VALUES ($1, $2, $3, $4, ${seen ?? 'NULL'})`,
        [operatorId, eid, `SN-${id()}`, status],
      );
    await device(ids.live1, 'ACTIVE', 'now()');
    await device(ids.live1, 'ACTIVE', `now() - interval '10 minutes'`);
    await device(ids.live1, 'ACTIVE', null);
    await device(ids.live1, 'SUSPENDED', 'now()');
    await device(ids.draft, 'ACTIVE', 'now()');

    // Anomalies : Dakar a deux ouvertes (dont une à rembourser) ; une résolue ; une à rembourser côté Paris ; une
    // « à rembourser » d'un achat du guichet (exclue de l'app).
    const anomaly = (
      aid: string,
      eid: string,
      kind: string,
      status: string,
      amount: number,
      at: string,
    ) =>
      db.query(
        `INSERT INTO anomaly (id, operator_id, ledger_id, kind, amount, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, ${at})`,
        [aid, operatorId, ledgers.get(eid), kind, amount, status],
      );
    await anomaly(
      ids.anomalyRefund1,
      ids.live1,
      'PSP_TOPUP_NOT_CREDITED',
      'OPEN',
      1500 * k,
      `now() - interval '2 hours'`,
    );
    await anomaly(
      ids.anomalyRefund2,
      ids.liveEur,
      'PSP_TOPUP_NOT_CREDITED',
      'OPEN',
      20 * k,
      `now() - interval '1 hour'`,
    );
    await anomaly(id(), ids.live1, 'CLOCK_SKEW', 'OPEN', 0, 'now()');
    const resolved = id();
    await anomaly(resolved, ids.live1, 'PSP_TOPUP_NOT_CREDITED', 'RESOLVED', 300, 'now()');
    const deskAnomaly = id();
    await anomaly(deskAnomaly, ids.live1, 'PSP_TOPUP_NOT_CREDITED', 'OPEN', 800, 'now()');
    const customer1 = id();
    await party(customer1, 'CUSTOMER', `${o.label} Festivalier`);
    await db.query(
      `INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)`,
      [customer1, operatorId, ids.phoneRaw],
    );
    await topup({
      event: ids.live1,
      kind: 'CUSTOMER',
      status: 'FAILED',
      amount: 1500,
      anomaly: ids.anomalyRefund1,
      customer: customer1,
    });
    await topup({
      event: ids.liveEur,
      kind: 'CUSTOMER',
      status: 'FAILED',
      amount: 20,
      anomaly: ids.anomalyRefund2,
    });
    await topup({
      event: ids.live1,
      kind: 'CUSTOMER',
      status: 'FAILED',
      amount: 300,
      anomaly: resolved,
    });
    await topup({
      event: ids.live1,
      kind: 'DESK',
      status: 'FAILED',
      amount: 800,
      anomaly: deskAnomaly,
    });

    // Droits : deux parties payables avec un droit net > 0 (organisateur Dakar, organisateur Paris), une à zéro,
    // un festivalier (jamais payable). Un versement à payer, un confirmé.
    const claim = async (eid: string, owner: string, amount: number, code: string) => {
      const aid = id();
      await db.query(
        `INSERT INTO account (id, operator_id, ledger_id, code, family, purpose, owner_party_id, normal_side)
         VALUES ($1, $2, $3, $4, 'CLAIM', 'ORG_COM', $5, 'C')`,
        [aid, operatorId, ledgers.get(eid), code, owner],
      );
      if (amount !== 0)
        await db.query(
          `INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
           VALUES ($1, $2, $3, 1, $4, $5)`,
          [operatorId, ledgers.get(eid), id(), aid, -amount],
        );
    };
    await claim(ids.live1, ids.organizer1, 5000, 'C1');
    await claim(ids.liveEur, ids.organizer2, 200, 'C2');
    await claim(ids.liveEnded, ids.organizer1, 0, 'C3');
    await claim(ids.live1, customer1, 9000, 'C4');
    for (const status of ['INITIATED', 'CONFIRMED'])
      await db.query(
        `INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, status, method, initiated_by, approved_by,
                             initiated_tx_id, settled_tx_id, confirmed_by, confirmed_at, external_ref)
         VALUES ($1, $2, $3, 100, $4, 'CASH', $5, $6, $7, CASE WHEN $4 = 'INITIATED' THEN NULL ELSE $8::uuid END,
                 CASE WHEN $4 = 'INITIATED' THEN NULL ELSE $9::uuid END,
                 CASE WHEN $4 = 'INITIATED' THEN NULL ELSE now() END,
                 CASE WHEN $4 = 'INITIATED' THEN NULL ELSE 'ref' END)`,
        [operatorId, ledgers.get(ids.live1), ids.organizer1, status, id(), id(), id(), id(), id()],
      );
  } finally {
    await db.query('RESET session_replication_role');
  }
  return ids;
}
