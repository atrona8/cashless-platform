// Monde de test réduit au grand livre verrouillé (mission B, WP04). S'appuie sur le monde des recharges PSP
// (importé, jamais copié) : événement A, prestataire A, personnes. Déplacé depuis
// `integration/late-claims/late-claim-fixtures.ts`, sans les réclamations tardives (retirées, ADR-302).
import 'reflect-metadata';
import { LedgerEngineService } from '../../src/ledger/ledger-engine.service';
import { PspWorld } from '../integration/topups/psp-fixtures';
import { withOwner } from './db';
import type { TestPerson } from './fake-idp';

export class LateWorld {
  pw!: PspWorld;
  engine!: LedgerEngineService;
  static async create(): Promise<LateWorld> {
    const lw = new LateWorld();
    lw.pw = await PspWorld.create();
    lw.engine = lw.pw.sw.api.app.get(LedgerEngineService, { strict: false });
    // Comptes d'argent des canaux (la fixture des recharges n'ouvre pas ceux de WAVE et d'Orange
    // Money).
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [lw.operatorId]);
      await db.query('SELECT open_psp_accounts($1)', [lw.ledgerId]);
    });
    return lw;
  }

  close(): Promise<void> {
    return this.pw.close();
  }
  get cw() {
    return this.pw.sw;
  }
  get w() {
    return this.pw.w;
  }
  get ledgerId() {
    return this.pw.ev.ledgerId;
  }
  get eventId() {
    return this.pw.ev.eventId;
  }
  get organizerId() {
    return this.w.ids.organizerA;
  }
  get operatorId() {
    return this.w.ops.a;
  }
  author(): TestPerson {
    return this.w.operatorAdminA;
  }
  validator(): TestPerson {
    return this.w.organizerAdminA;
  }

  /** Événement `CLOSED`, grand livre `LOCKED` (toute écriture y est refusée par la base, `CL003`). */
  async lock(): Promise<void> {
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.event_status_change', 'on', false)`);
      await db.query(`UPDATE event SET status = 'CLOSED' WHERE id = $1`, [this.eventId]);
      await db.query(`SELECT set_config('app.event_status_change', 'off', false)`);
      await db.query(
        `UPDATE ledger SET status = 'LOCKED', locked_until = clock_timestamp() - interval '1 hour'
          WHERE id = $1`,
        [this.ledgerId],
      );
    });
  }

  /** Remet l'événement en service et le grand livre ouvert (entre deux essais). */
  async reset(): Promise<void> {
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.event_status_change', 'on', false)`);
      await db.query(`UPDATE event SET status = 'LIVE' WHERE id = $1`, [this.eventId]);
      await db.query(`SELECT set_config('app.event_status_change', 'off', false)`);
      await db.query(
        `UPDATE ledger SET status = 'OPEN', locked_until = NULL, late_claims_until = NULL,
                debit_authority = 'CENTRAL', edge_gateway_id = NULL WHERE id = $1`,
        [this.ledgerId],
      );
    });
  }

  /** Approuve une demande d'approbation (par défaut, la personne de validation). */
  approve(id: unknown, who: TestPerson = this.validator()) {
    return this.cw.bo('POST', `/approval-requests/${String(id)}/approve`, who, {});
  }
}
