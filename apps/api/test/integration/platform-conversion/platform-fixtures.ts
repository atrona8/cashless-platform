// Jeu d'essai de la mission J (conversion en UV, ADR-313), partagé par WP05 à WP08 : s'appuie sur le monde des
// recharges PSP (événement A, modèle LEGACY) et ajoute un événement P du même prestataire, de modèle `PLATFORM`
// (`funds_model` posé avant l'ouverture du grand livre par `open_event_ledger`), en service, avec : une
// configuration PSP dont le titulaire est la plateforme (choisie pour P par `event_psp_selection`), un terminal
// `TOPUP_DESK` et sa caisse ouverte. Écritures directes en base : amorçage et lectures seulement.
import { randomUUID } from 'node:crypto';
import type { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { withOwner } from '../../support/db';
import { createTestDevice } from '../../support/fake-device';
import { goLive, openCashSession, ownerRows } from '../../support/media-fixtures';
import { PspWorld } from '../topups/psp-fixtures';

export interface PlatformEvent {
  eventId: string;
  ledgerId: string;
  platformPartyId: string;
  /** Caisse ouverte du terminal de l'événement (`A-CAISSE-<série>`). */
  cashCode: string;
  cashSerial: string;
  /** Configuration PSP WAVE au titulaire plateforme. */
  waveConfigurationId: string;
}

/** Étapes de clôture exigées avant la préparation du versement unique (SPEC §12.1). */
const CLOSING_STEPS = [
  'BREAKAGE',
  'DEPOSIT_FORFEIT',
  'PROMO_EXPIRY',
  'PITCH_FEES',
  'OPERATOR_FEE',
  'PLATFORM_FEE',
];

/** Événement terminé depuis 30 jours, clos (six étapes) et en règlement : amorçage seulement. */
export async function settleEvent(
  operatorId: string,
  eventId: string,
  actorId: string,
): Promise<void> {
  await withOwner(async (db) => {
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
    await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
    try {
      await db.query(
        `UPDATE event SET status = 'SETTLING', ends_at = now() - interval '30 days'
          WHERE id = $1`,
        [eventId],
      );
    } finally {
      await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
    }
    await db.query(
      `INSERT INTO closing_step (operator_id, event_id, step, status, done_by)
       SELECT $1, $2, s, 'NOT_APPLICABLE', $3 FROM unnest($4::text[]) s`,
      [operatorId, eventId, actorId, CLOSING_STEPS],
    );
    await db.query(
      `INSERT INTO event_status_history (operator_id, event_id, from_status, to_status, actor_id,
                                         changed_at)
       VALUES ($1, $2, 'RECONCILING', 'SETTLING', $3, now() - interval '29 days')`,
      [operatorId, eventId, actorId],
    );
  });
}

export class PlatformWorld {
  pw!: PspWorld;
  p!: PlatformEvent;

  static async create(): Promise<PlatformWorld> {
    const world = new PlatformWorld();
    world.pw = await PspWorld.create();
    world.p = await world.seedPlatformEvent();
    return world;
  }

  get w() {
    return this.pw.w;
  }
  get engine(): LedgerEngineService {
    return this.pw.sw.engine;
  }
  close(): Promise<void> {
    return this.pw.close();
  }

  private seedPlatformEvent(): Promise<PlatformEvent> {
    const { w } = this;
    return withOwner(async (db) => {
      const eventId = randomUUID();
      // Copie de l'événement A (même organisateur, juridiction et contrat), modèle PLATFORM.
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                            funds_holder, contract_id, funds_model)
         SELECT $2::uuid, operator_id, organizer_id, 'Événement plateforme', currency, timezone,
                jurisdiction_id, funds_holder, contract_id, 'PLATFORM' FROM event WHERE id = $1`,
        [w.ids.eventA, eventId],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      const ledgerId = (
        await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [eventId])
      ).rows[0]!.ledger;
      const { rows: ledger } = await db.query<{ funds_holder_id: string; funds_model: string }>(
        'SELECT funds_holder_id, funds_model FROM ledger WHERE id = $1',
        [ledgerId],
      );
      const platformPartyId = ledger[0]!.funds_holder_id;
      // Configuration PSP au titulaire plateforme, choisie pour P (la configuration par défaut de l'organisateur
      // reste celle de l'événement A) ; règle de frais de 150 points de base.
      const ref = `psp/${platformPartyId}/test-wave-${randomUUID().slice(0, 8)}`;
      const config = await db.query<{ id: string }>(
        `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider, holder_party_id,
                secret_ref, compliance_ref, status, is_default, valid_from, created_by, approved_by,
                activated_at)
         VALUES ($1, $2, 'WAVE', 'WAVE', $3, $4, 'KYB-TEST', 'ACTIVE', false, '2026-01-01', $5, $6, now())
         RETURNING psp_configuration_id AS id`,
        [
          w.ops.a,
          w.ids.organizerA,
          platformPartyId,
          ref,
          w.operatorAdminA.userId,
          w.organizerAdminA.userId,
        ],
      );
      const waveConfigurationId = config.rows[0]!.id;
      this.pw.store.put(ref, {
        current: `test-secret-${randomUUID()}`,
        adapter: 'test-adapter-key',
      });
      await db.query(
        `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose, beneficiary_purpose,
                               basis, rate_bps, trigger, valid_from)
         VALUES ($1, 'PSP_CONFIGURATION', $2, 'ORG_FPSP', 'PSP_FRAIS', 'TOPUP_AMOUNT', 150,
                 'REALTIME', '2026-01-01')`,
        [w.ops.a, waveConfigurationId],
      );
      await db.query(
        `INSERT INTO event_psp_selection (event_id, method, psp_configuration_id, selected_by, operator_id)
         VALUES ($1, 'WAVE', $2, $3, $4)`,
        [eventId, waveConfigurationId, w.operatorAdminA.userId, w.ops.a],
      );
      await goLive(db, w.ops.a, eventId, w.operatorAdminA.userId);
      const device = await createTestDevice(db, {
        operatorId: w.ops.a,
        eventId,
        kind: 'TOPUP',
      });
      // Personne habilitée sur P (le caissier du monde de base l'est sur l'événement A seulement).
      const cashier = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
      });
      const session = await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        userId: cashier.userId,
      });
      return {
        eventId,
        ledgerId,
        platformPartyId,
        cashCode: session.code,
        cashSerial: device.serial,
        waveConfigurationId,
      };
    });
  }

  /** Portefeuille d'un festivalier neuf sur le grand livre PLATFORM (`legacy: true` : sur celui de l'événement A). */
  wallet(options: { legacy?: boolean } = {}) {
    return this.pw.wallet({
      ledgerId: options.legacy ? this.pw.ev.ledgerId : this.p.ledgerId,
    });
  }

  /** Lignes d'une transaction : code du compte, fonction, titulaire, montant (débit positif). */
  lines(transactionId: string) {
    return ownerRows<{ code: string; purpose: string; owner: string | null; amount: string }>(
      `SELECT a.code, a.purpose, a.owner_party_id AS owner, p.amount::text
         FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 ORDER BY p.amount DESC, a.code`,
      [transactionId],
    );
  }

  /** Solde net d'un compte (débit positif). */
  async balance(ledgerId: string, code: string): Promise<bigint> {
    const rows = await ownerRows<{ b: string }>(
      `SELECT coalesce(sum(p.amount), 0)::text AS b FROM posting p JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND a.code = $2`,
      [ledgerId, code],
    );
    return BigInt(rows[0]!.b);
  }
}
