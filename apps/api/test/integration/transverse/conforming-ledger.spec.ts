// Aide commune du modèle d'argent unique (mission MU, WP04 ; interfaces.md §5) : titulaires,
// conversion soldée, somme nulle. ADR-407, ADR-313.
import { randomUUID } from 'node:crypto';
import {
  addPspAccount,
  ensurePlatformParty,
  fundWallet,
  openConformingLedger,
} from '../../support/conforming-ledger';
import { connect, OWNER_URL, withOwner } from '../../support/db';
import { createOperators } from './fixtures';

async function seedEvent() {
  const { a: operatorId } = await createOperators();
  const organizerId = randomUUID();
  const eventId = randomUUID();
  const jurisdictionId = randomUUID();
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name) VALUES ($1, 'ORGANIZER', $2, 'Org')`,
      [organizerId, operatorId],
    );
    await db.query(
      `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from,
                                         breakage_destination)
       VALUES ($1, 'SN', (1000000 + floor(random() * 1000000000))::int, '2026-01-01', 'ORGANIZER')`,
      [jurisdictionId],
    );
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                          funds_holder)
       VALUES ($1, $2, $3, 'Événement', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
      [eventId, operatorId, organizerId, jurisdictionId],
    );
  });
  return { operatorId, organizerId, eventId };
}

describe('grand livre conforme (aide commune des tests)', () => {
  it('ensurePlatformParty : appels simultanés, une seule partie, de kind PLATFORM', async () => {
    const clients = await Promise.all([1, 2, 3].map(() => connect(OWNER_URL)));
    try {
      const ids = await Promise.all(clients.map((c) => ensurePlatformParty(c)));
      expect(new Set(ids).size).toBe(1);
      const { rows } = await clients[0]!.query('SELECT kind FROM party WHERE id = $1', [ids[0]]);
      expect(rows[0]).toEqual({ kind: 'PLATFORM' });
    } finally {
      await Promise.all(clients.map((c) => c.end()));
    }
  });

  it('titulaires, conversion soldée et somme nulle après un achat d’UV', async () => {
    const { operatorId, organizerId, eventId } = await seedEvent();
    await withOwner(async (db) => {
      const platform = await ensurePlatformParty(db);
      const ledger = await openConformingLedger(db, eventId);
      expect(ledger.platformId).toBe(platform);
      expect(ledger.deskHolderId).toBe(organizerId);
      const psp = await addPspAccount(db, ledger.ledgerId, 'WAVE');
      expect(await addPspAccount(db, ledger.ledgerId, 'WAVE')).toBe(psp);
      const walletId = randomUUID();
      await db.query('INSERT INTO wallet (id, operator_id, ledger_id) VALUES ($1, $2, $3)', [
        walletId,
        operatorId,
        ledger.ledgerId,
      ]);
      const { rows: paid } = await db.query<{ id: string }>(
        `INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
         VALUES ($1, $2, 'L-WAL-AIDE-P', 'CLAIM', 'WALLET_PAID', $3, 'C') RETURNING id`,
        [operatorId, ledger.ledgerId, walletId],
      );
      const tx = await fundWallet(db, ledger.ledgerId, paid[0]!.id, 1000);
      await fundWallet(db, ledger.ledgerId, paid[0]!.id, 500n, { moneyAccountCode: 'A-PSP-WAVE' });

      const { rows: balances } = await db.query(
        `SELECT a.code, a.owner_party_id AS owner, sum(p.amount)::int AS balance
           FROM posting p JOIN account a ON a.id = p.account_id
          WHERE a.ledger_id = $1 GROUP BY a.code, a.owner_party_id
          ORDER BY a.code COLLATE "C"`,
        [ledger.ledgerId],
      );
      expect(balances).toEqual([
        { code: 'A-BANQUE', owner: platform, balance: 1000 },
        { code: 'A-PSP-WAVE', owner: platform, balance: 500 },
        { code: 'C-CONVERSION', owner: null, balance: 0 },
        { code: 'L-WAL-AIDE-P', owner: null, balance: -1500 },
      ]);
      const { rows: lines } = await db.query(
        `SELECT count(*)::int AS n, sum(amount)::int AS total FROM posting
          WHERE transaction_id = $1`,
        [tx],
      );
      expect(lines[0]).toEqual({ n: 4, total: 0 });
    });
  });
});
