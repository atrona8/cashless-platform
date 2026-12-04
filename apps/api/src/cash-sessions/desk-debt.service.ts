// Dette du détenteur du guichet envers la plateforme (mission J, WP06 ; ADR-313, FR-005, FR-006). Lecture de la vue
// `desk_debt` (soldes de `A-CAISSE-*` et `A-TRANSIT`) et de la date d'ouverture du passage en créance
// (`desk_debt_writeoff_open_at`), dans la transaction cloisonnée du prestataire : aucun droit nouveau.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { Principal, Role } from '../identity/principal';
import { exercisedRole, resolveChain } from '../identity/scope-resolver';
import { isUuid, notFound } from '../organization/platform/platform.dto';

/** Rôles de lecture (contrat `getDeskDebt`) : la plateforme, le prestataire, l'organisateur de l'événement. */
export const DESK_DEBT_READERS = [
  'PLATFORM_ADMIN',
  'OPERATOR_ADMIN',
  'ORGANIZER_ADMIN',
] as const satisfies readonly Role[];

export interface DeskDebtLedger {
  id: string;
  eventId: string;
  currency: string;
  fundsModel: 'LEGACY' | 'PLATFORM';
}

export interface DeskDebtState {
  ledger_id: string;
  event_id: string;
  desk_holder_id: string | null;
  in_cash_desks: number;
  in_transit: number;
  deposited: number;
  written_off: number;
  outstanding: number;
  currency: string;
  writeoff_opens_at: string | null;
}

@Injectable()
export class DeskDebtService {
  /** Grand livre d'événement (404 s'il est inconnu, d'un autre prestataire ou d'une autre portée). */
  async ledger(client: TxClient, ledgerId: string): Promise<DeskDebtLedger> {
    if (!isUuid(ledgerId)) throw notFound();
    const { rows } = await client.query<{
      id: string;
      scope_id: string;
      currency: string;
      funds_model: 'LEGACY' | 'PLATFORM';
    }>(
      `SELECT id, scope_id, trim(currency) AS currency, funds_model
         FROM ledger WHERE id = $1 AND scope_type = 'EVENT'`,
      [ledgerId],
    );
    const row = rows[0];
    if (!row) throw notFound();
    return {
      id: row.id,
      eventId: row.scope_id,
      currency: row.currency,
      fundsModel: row.funds_model,
    };
  }

  /** 403 si la personne ne tient aucun des rôles de lecture sur l'événement du grand livre (ou ses englobants). */
  async assertReader(
    client: TxClient,
    actor: { principal: Principal },
    ledger: DeskDebtLedger,
  ): Promise<void> {
    const chain = await resolveChain(client, { type: 'EVENT', id: ledger.eventId });
    if (!exercisedRole(actor.principal, DESK_DEBT_READERS, chain))
      throw new ProblemException('FORBIDDEN');
  }

  /** Lecture du grand livre ; `LEGACY` : aucune dette au sens de J, compteurs à 0 et date `null` (contrat). */
  async state(client: TxClient, ledger: DeskDebtLedger): Promise<DeskDebtState> {
    if (ledger.fundsModel !== 'PLATFORM')
      return {
        ledger_id: ledger.id,
        event_id: ledger.eventId,
        desk_holder_id: null,
        in_cash_desks: 0,
        in_transit: 0,
        deposited: 0,
        written_off: 0,
        outstanding: 0,
        currency: ledger.currency,
        writeoff_opens_at: null,
      };
    const { rows } = await client.query<{
      desk_holder_id: string | null;
      in_cash_desks: string;
      in_transit: string;
      deposited: string;
      written_off: string;
      outstanding: string;
      opens_at: Date | null;
    }>(
      `SELECT d.desk_holder_id, d.in_cash_desks::text, d.in_transit::text, d.deposited::text,
              d.written_off::text, d.outstanding::text,
              nullif(desk_debt_writeoff_open_at(d.ledger_id), 'infinity') AS opens_at
         FROM desk_debt d WHERE d.ledger_id = $1`,
      [ledger.id],
    );
    const row = rows[0];
    if (!row) throw notFound();
    return {
      ledger_id: ledger.id,
      event_id: ledger.eventId,
      desk_holder_id: row.desk_holder_id,
      in_cash_desks: Number(row.in_cash_desks),
      in_transit: Number(row.in_transit),
      deposited: Number(row.deposited),
      written_off: Number(row.written_off),
      outstanding: Number(row.outstanding),
      currency: ledger.currency,
      writeoff_opens_at: row.opens_at ? row.opens_at.toISOString() : null,
    };
  }
}
