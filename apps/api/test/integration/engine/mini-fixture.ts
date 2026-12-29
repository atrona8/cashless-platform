// Fixture minimale du moteur, posée par le rôle propriétaire : un prestataire, un organisateur, un commerçant externe
// (commission 12 %), un événement LIVE et son grand livre, les comptes nécessaires, deux portefeuilles, un lot avec
// caution SEPARATE et un support ; plus un événement DRAFT avec son propre grand livre. Identifiants aléatoires : les
// suites d'intégration tournent en parallèle sur la même base.
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { ConfigResolver } from '../../../src/ledger/ports/config-resolver';
import type { ResolvedConfig } from '../../../src/ledger/types';
import { withOwner } from '../../support/db';
import { seedOpenCashSession } from '../../support/seed-cash-session';
import { addPspAccount, openConformingLedger } from '../../support/conforming-ledger';

export interface MiniFixture {
  /** Session de caisse ouverte sur `A-CAISSE-C1` (cautions SEPARATE). */
  cashSessionId: string;
  operatorId: string;
  organizerId: string;
  merchantId: string;
  eventId: string;
  ledgerId: string;
  participationId: string;
  wallet1: string;
  wallet2: string;
  mediaId: string;
  commissionRuleId: string;
  draftEventId: string;
  draftLedgerId: string;
  config: ResolvedConfig;
}

/** Comptes du grand livre : code → (famille, fonction, sens, titulaire, portefeuille, participation). */
type AccountSpec = [
  code: string,
  family: string,
  purpose: string,
  side: 'D' | 'C',
  owner: 'org' | 'merchant' | null,
  extra?: { wallet?: string; participation?: boolean },
];

export async function createMiniFixture(): Promise<MiniFixture> {
  const f = {
    operatorId: randomUUID(),
    organizerId: randomUUID(),
    merchantId: randomUUID(),
    eventId: randomUUID(),
    ledgerId: '',
    participationId: randomUUID(),
    wallet1: randomUUID(),
    wallet2: randomUUID(),
    mediaId: randomUUID(),
    commissionRuleId: randomUUID(),
    draftEventId: randomUUID(),
    draftLedgerId: '',
  };
  const jurisdictionId = randomUUID();
  const batchId = randomUUID();

  let cashSessionId = '';
  await withOwner(async (db) => {
    const q = (text: string, values: unknown[] = []) => db.query(text, values);
    await q(
      `INSERT INTO party (id, kind, legal_name, country_code) VALUES ($1, 'OPERATOR', 'Prestataire (moteur)', 'SN')`,
      [f.operatorId],
    );
    await q(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
         ($1, 'ORGANIZER', $3, 'Organisateur (moteur)', 'SN', NULL),
         ($2, 'MERCHANT', $3, 'Food truck (moteur)', 'SN', $1)`,
      [f.organizerId, f.merchantId, f.operatorId],
    );
    await q(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
       VALUES ($1, 'SN', $2, '2026-01-01', 'ORGANIZER')`,
      [jurisdictionId, randomInt(1_000_000, 2_000_000_000)],
    );
    for (const [eventId, status] of [
      [f.eventId, 'LIVE'],
      [f.draftEventId, 'DRAFT'],
    ] as const) {
      await q(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
         VALUES ($1, $2, $3, 'Festival (moteur)', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER', $5)`,
        [eventId, f.operatorId, f.organizerId, jurisdictionId, status],
      );
    }
    // `open_event_ledger`, comme le produit : banque, C-CONVERSION et droits de l'organisateur.
    await q(`SELECT set_config('app.operator_id', $1, false)`, [f.operatorId]);
    f.ledgerId = (await openConformingLedger(db, f.eventId)).ledgerId;
    f.draftLedgerId = (await openConformingLedger(db, f.draftEventId)).ledgerId;
    await q(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
       VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
      [f.participationId, f.operatorId, f.eventId, f.merchantId],
    );
    // La règle de la commission : toute ligne de frais la nomme (migration 0152).
    await q(
      `INSERT INTO fee_rule (id, operator_id, scope_type, scope_id, payer_purpose,
                             beneficiary_purpose, basis, rate_bps, trigger, valid_from)
       VALUES ($1, $2, 'PARTICIPATION', $3, 'MERCHANT', 'ORG_COM', 'SALE_AMOUNT', 1200,
               'REALTIME', '2026-01-01')`,
      [f.commissionRuleId, f.operatorId, f.participationId],
    );
    await q(`INSERT INTO wallet (id, operator_id, ledger_id) VALUES ($1, $3, $4), ($2, $3, $4)`, [
      f.wallet1,
      f.wallet2,
      f.operatorId,
      f.ledgerId,
    ]);

    const accounts: AccountSpec[] = [
      ['A-CAISSE-C1', 'ASSET', 'CASH_DESK', 'D', 'org'],
      ['L-WAL-W1-P', 'CLAIM', 'WALLET_PAID', 'C', null, { wallet: f.wallet1 }],
      ['L-WAL-W1-X', 'CLAIM', 'WALLET_PROMO', 'C', null, { wallet: f.wallet1 }],
      ['L-WAL-W2-P', 'CLAIM', 'WALLET_PAID', 'C', null, { wallet: f.wallet2 }],
      ['L-WAL-W2-X', 'CLAIM', 'WALLET_PROMO', 'C', null, { wallet: f.wallet2 }],
      ['L-MCH-FOOD', 'CLAIM', 'MERCHANT', 'C', 'merchant', { participation: true }],
    ];
    for (const [code, family, purpose, side, owner, extra] of accounts) {
      await q(
        `INSERT INTO account (operator_id, ledger_id, code, family, purpose, owner_party_id, wallet_id, participation_id,
                              normal_side, allow_negative)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          f.operatorId,
          f.ledgerId,
          code,
          family,
          purpose,
          owner === 'org' ? f.organizerId : owner === 'merchant' ? f.merchantId : null,
          extra?.wallet ?? null,
          extra?.participation ? f.participationId : null,
          side,
          side === 'D' && family !== 'ASSET',
        ],
      );
    }
    await addPspAccount(db, f.ledgerId, 'WAVE');

    await q(`INSERT INTO tag_key (operator_id, key_index, kms_key_ref) VALUES ($1, 1, $2)`, [
      f.operatorId,
      `arn:test:moteur:${f.operatorId}`,
    ]);
    await q(
      `INSERT INTO media_batch (id, operator_id, organizer_id, event_id, kind, quantity, key_index, status, deposit_amount, deposit_mode)
       VALUES ($1, $2, $3, $4, 'PUBLIC', 10, 1, 'ACTIVE', 500, 'SEPARATE')`,
      [batchId, f.operatorId, f.organizerId, f.eventId],
    );
    await q(
      `INSERT INTO media (id, operator_id, kind, token_hash, batch_id, wallet_id, status)
       VALUES ($1, $2, 'NFC_TAG', $3, $4, $5, 'ACTIVE')`,
      [f.mediaId, f.operatorId, randomBytes(32), batchId, f.wallet1],
    );
    cashSessionId = await seedOpenCashSession(db, {
      operatorId: f.operatorId,
      ledgerId: f.ledgerId,
      eventId: f.eventId,
      accountCode: 'A-CAISSE-C1',
    });
  });

  const config: ResolvedConfig = {
    parties: { platformId: randomUUID(), operatorId: f.operatorId, organizerId: f.organizerId },
    taxBps: 1800n,
    commissions: { [f.participationId]: { id: f.commissionRuleId, rateBps: 1200n } },
    pspFees: {},
    pspFeeBearer: 'ORGANIZER',
    activationFee: {},
    operatorFees: [],
    platformFee: {},
    breakageOrganizerBps: 10000n,
    pitchFees: {},
    spendOrder: 'PROMO_FIRST',
    chargebackBearer: 'ORGANIZER',
    cashDiffBearer: 'ORGANIZER',
    offlineLossBearer: 'ORGANIZER',
    breakageDestination: 'ORGANIZER',
  };
  return { ...f, cashSessionId, config };
}

/** ConfigResolver de test, en mémoire : la même configuration quelle que soit la date. */
export function inMemoryConfigResolver(config: () => ResolvedConfig): ConfigResolver {
  return { resolve: () => Promise.resolve(config()) };
}
