// Lectures de la plateforme sur les grands livres du modèle PLATFORM (mission J, WP08 ; ADR-313,
// FR-008, FR-010) :
// position d'argent par devise et couverture de l'émission d'UV.
//
// Aucun droit nouveau, aucune RLS contournée : le rôle de la plateforme n'a aucun droit sur le
// grand livre. La
// liste des prestataires vient de la transaction de plateforme (fiches seulement) ; chaque vue est
// ensuite lue
// dans la transaction cloisonnée de CE prestataire (droits existants de `cashless_app`, RLS de
// `ledger`), et
// l'agrégation se fait ici, côté serveur.
//
// A RELIRE PAR UNE PERSONNE : ce service est le seul qui lit les grands livres de tous les
// prestataires.
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { TenantTx } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { OperatorsService } from './operators.service';
import { PlatformAccess } from './platform-access';

export interface PlatformCashAccount {
  account_code: string;
  balance: number;
}
export interface PlatformCashEvent {
  event_id: string;
  ledger_id: string;
  operator_id: string;
  accounts: PlatformCashAccount[];
}
export interface PlatformCashPosition {
  currency: string;
  total: number;
  events: PlatformCashEvent[];
}
export interface IssuanceCoverageItem {
  ledger_id: string;
  event_id: string;
  currency: string;
  converted: number;
  issued: number;
  wallets_paid: number;
  gap: number;
}

interface CashRow {
  currency: string;
  ledger_id: string;
  event_id: string | null;
  operator_id: string;
  account_code: string;
  balance: string;
}
interface CoverageRow {
  ledger_id: string;
  event_id: string | null;
  currency: string;
  converted: string;
  issued: string;
  wallets_paid: string;
  gap: string;
}

const PAGE = 200;

/**
 * Montant entier du contrat : nombre si sûr, sinon refus (jamais d'arrondi silencieux d'un solde).
 */
function amount(value: string): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n))
    throw new ProblemException('INTERNAL_ERROR', {
      detail: 'Montant hors de la plage entière sûre.',
    });
  return n;
}

@Injectable()
export class PlatformLedgerService {
  constructor(
    private readonly access: PlatformAccess,
    private readonly operators: OperatorsService,
    private readonly tenantTx: TenantTx,
  ) {}

  /** Identifiants de tous les prestataires (transaction de plateforme : fiches seulement). */
  private async operatorIds(req: Request): Promise<string[]> {
    const read = this.access.platform(req);
    const ids: string[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const page = await read((client) => this.operators.list(client, offset, PAGE));
      ids.push(...page.map((party) => party.id));
      if (page.length < PAGE) return ids;
    }
  }

  /** Lit `fn` dans la transaction cloisonnée de chaque prestataire, dans l'ordre, et concatène. */
  private async eachOperator<T>(
    req: Request,
    fn: (client: Parameters<Parameters<TenantTx['run']>[1]>[0]) => Promise<T[]>,
  ): Promise<T[]> {
    const out: T[] = [];
    for (const operatorId of await this.operatorIds(req))
      out.push(...(await this.tenantTx.run(operatorId, fn)));
    return out;
  }

  async cashPosition(req: Request): Promise<PlatformCashPosition> {
    const rows = await this.eachOperator(req, async (client) => {
      const { rows } = await client.query<CashRow>(
        `SELECT currency::text AS currency, ledger_id, event_id, operator_id, account_code,
                balance::text AS balance
           FROM platform_cash_position ORDER BY event_id, ledger_id, account_code`,
      );
      return rows;
    });
    const currencies = [...new Set(rows.map((row) => row.currency))];
    // Le contrat décrit une position à une seule devise : plusieurs devises ne sont pas
    // représentables.
    if (currencies.length > 1)
      throw new ProblemException('CONFLICT_STATE', {
        detail: `Plusieurs devises (${currencies.join(', ')}) : le contrat décrit une position.`,
      });
    const events = new Map<string, PlatformCashEvent>();
    let total = 0;
    for (const row of rows) {
      const balance = amount(row.balance);
      total += balance;
      let event = events.get(row.ledger_id);
      if (!event) {
        event = {
          event_id: row.event_id ?? row.ledger_id,
          ledger_id: row.ledger_id,
          operator_id: row.operator_id,
          accounts: [],
        };
        events.set(row.ledger_id, event);
      }
      event.accounts.push({ account_code: row.account_code, balance });
    }
    return { currency: currencies[0] ?? 'XOF', total, events: [...events.values()] };
  }

  async issuanceCoverage(req: Request): Promise<{ items: IssuanceCoverageItem[] }> {
    const rows = await this.eachOperator(req, async (client) => {
      const { rows } = await client.query<CoverageRow>(
        `SELECT c.ledger_id, CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS event_id,
                c.currency::text AS currency, c.converted::text AS converted,
                c.issued::text AS issued, c.wallets_paid::text AS wallets_paid, c.gap::text AS gap
           FROM issuance_coverage c JOIN ledger l ON l.id = c.ledger_id
          ORDER BY c.ledger_id`,
      );
      return rows;
    });
    return {
      items: rows.map((row) => ({
        ledger_id: row.ledger_id,
        event_id: row.event_id ?? row.ledger_id,
        currency: row.currency,
        converted: amount(row.converted),
        issued: amount(row.issued),
        wallets_paid: amount(row.wallets_paid),
        gap: amount(row.gap),
      })),
    };
  }
}
