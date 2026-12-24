// Droits des parties d'un grand livre (mission 9b, lot WP08, T035 ; FR-009 ; décision 8 du porteur).
// `party_position` est DÉJÀ diminué des versements en cours (`PAYOUT_INITIATED` débite le compte de droits ;
// `PAYOUT_FAILED` le recrédite) : `available = party_position` (plafond d'un nouveau versement), `in_progress` =
// versements `INITIATED` non réglés, `net_claim = party_position + in_progress` (droit avant versements en cours).
// Ainsi `available = net_claim - in_progress` sans double déduction. Une seule requête par page.
//
// Mission J (ADR-313, WP07) : dans un grand livre `PLATFORM`, les droits des commerçants, de l'organisateur et du
// prestataire forment UN droit du prestataire (somme SIGNEE des droits nets de ces parties : une créance restante
// s'y retient), payable en un seul versement ; la plateforme garde le sien, à part. Aucun droit `MERCHANT` ni
// `ORGANIZER` n'est payable : le détail par partie est celui du justificatif (`operator_payout_justification`).
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';

/** Natures de partie qui peuvent recevoir un versement. */
export const PAYEE_KINDS = ['MERCHANT', 'ORGANIZER', 'OPERATOR', 'PLATFORM'] as const;
export type PayeeKind = (typeof PAYEE_KINDS)[number];

export interface PartyEntitlement {
  partyId: string;
  partyKind: PayeeKind;
  legalName: string;
  currency: string;
  /** Droit avant versements en cours : `party_position` + `inProgress` (décision 8 du porteur). */
  netClaim: bigint;
  /** Versements `INITIATED` non réglés : information, jamais déduite. */
  inProgress: bigint;
  /** Plafond d'un nouveau versement : le droit net courant, jamais négatif. */
  available: bigint;
}

interface Row {
  party_id: string;
  party_kind: PayeeKind;
  legal_name: string;
  currency: string;
  net_claim: string;
  in_progress: string;
}

function toEntitlement(row: Row): PartyEntitlement {
  // `party_position` est déjà diminué des versements en cours : le droit avant versements les y rajoute.
  const position = BigInt(row.net_claim);
  const inProgress = BigInt(row.in_progress);
  return {
    partyId: row.party_id,
    partyKind: row.party_kind,
    legalName: row.legal_name,
    currency: row.currency,
    netClaim: position + inProgress,
    inProgress,
    available: position > 0n ? position : 0n,
  };
}

const SELECT = `
  SELECT pp.owner_party_id AS party_id, p.kind::text AS party_kind, p.legal_name,
         trim(l.currency) AS currency, pp.net_claim::text AS net_claim,
         coalesce(pend.total, 0)::text AS in_progress
    FROM party_position pp
    JOIN party p ON p.id = pp.owner_party_id
    JOIN ledger l ON l.id = pp.ledger_id
    LEFT JOIN (SELECT beneficiary_id, sum(amount) AS total FROM payout
                WHERE ledger_id = $1 AND status = 'INITIATED'
                  -- Le compte légal (ADR-420) n'est le droit d'aucune partie.
                  AND origin_account_id NOT IN (SELECT id FROM account
                        WHERE ledger_id = $1 AND code = 'L-LEGAL-CASSE')
                GROUP BY beneficiary_id) pend
           ON pend.beneficiary_id = pp.owner_party_id
   WHERE pp.ledger_id = $1 AND p.kind::text = ANY($2::text[])`;

interface LedgerInfo {
  funds_model: 'LEGACY' | 'PLATFORM';
  operator_id: string;
  operator_name: string;
}

@Injectable()
export class EntitlementService {
  /** Une page de droits, par identifiant de partie croissant (`after` : dernier identifiant lu). */
  async forLedger(
    client: TxClient,
    ledgerId: string,
    page: { after: string | null; limit: number },
  ): Promise<PartyEntitlement[]> {
    const info = await this.ledgerInfo(client, ledgerId);
    if (info?.funds_model === 'PLATFORM') {
      const all = [...(await this.platformRights(client, ledgerId, info)).values()].sort((a, b) =>
        a.partyId < b.partyId ? -1 : a.partyId > b.partyId ? 1 : 0,
      );
      return all.filter((r) => page.after === null || r.partyId > page.after).slice(0, page.limit);
    }
    const { rows } = await client.query<Row>(
      `${SELECT} AND ($3::uuid IS NULL OR pp.owner_party_id > $3::uuid)
        ORDER BY pp.owner_party_id LIMIT $4`,
      [ledgerId, [...PAYEE_KINDS], page.after, page.limit],
    );
    return rows.map(toEntitlement);
  }

  /** Droits des parties demandées (précontrôle d'un lot), en une requête. */
  async forParties(
    client: TxClient,
    ledgerId: string,
    partyIds: readonly string[],
  ): Promise<Map<string, PartyEntitlement>> {
    const info = await this.ledgerInfo(client, ledgerId);
    if (info?.funds_model === 'PLATFORM') {
      const rights = await this.platformRights(client, ledgerId, info);
      return new Map(partyIds.flatMap((id) => (rights.has(id) ? [[id, rights.get(id)!]] : [])));
    }
    const { rows } = await client.query<Row>(`${SELECT} AND pp.owner_party_id = ANY($3::uuid[])`, [
      ledgerId,
      [...PAYEE_KINDS],
      [...partyIds],
    ]);
    return new Map(rows.map((row) => [row.party_id, toEntitlement(row)]));
  }

  /** Solde du compte légal du grand livre (ADR-420) ; 0 sans compte. */
  async legalBalance(client: TxClient, ledgerId: string): Promise<bigint> {
    const { rows } = await client.query<{ balance: string }>(
      `SELECT coalesce(-sum(p.amount), 0)::text AS balance
         FROM account a JOIN posting p ON p.account_id = a.id
        WHERE a.ledger_id = $1 AND a.code = 'L-LEGAL-CASSE'`,
      [ledgerId],
    );
    return BigInt(rows[0]!.balance);
  }

  private async ledgerInfo(client: TxClient, ledgerId: string): Promise<LedgerInfo | undefined> {
    const { rows } = await client.query<LedgerInfo>(
      `SELECT l.funds_model, l.operator_id, o.legal_name AS operator_name
         FROM ledger l JOIN party o ON o.id = l.operator_id WHERE l.id = $1`,
      [ledgerId],
    );
    return rows[0];
  }

  /** Droits d'un grand livre `PLATFORM` : le prestataire (droit unique) et la plateforme, par identifiant. */
  private async platformRights(
    client: TxClient,
    ledgerId: string,
    info: LedgerInfo,
  ): Promise<Map<string, PartyEntitlement>> {
    const { rows } = await client.query<Row>(SELECT, [ledgerId, [...PAYEE_KINDS]]);
    const rights = new Map<string, PartyEntitlement>();
    let position = 0n;
    let pending = 0n;
    let currency = '';
    for (const row of rows) {
      currency = row.currency;
      if (row.party_kind === 'PLATFORM') {
        rights.set(row.party_id, toEntitlement(row));
      } else {
        position += BigInt(row.net_claim);
        pending += BigInt(row.in_progress);
      }
    }
    if (currency === '') {
      const ledger = await client.query<{ currency: string }>(
        'SELECT trim(currency) AS currency FROM ledger WHERE id = $1',
        [ledgerId],
      );
      currency = ledger.rows[0]?.currency ?? '';
    }
    rights.set(info.operator_id, {
      partyId: info.operator_id,
      partyKind: 'OPERATOR',
      legalName: info.operator_name,
      currency,
      netClaim: position + pending,
      inProgress: pending,
      available: position > 0n ? position : 0n,
    });
    return rights;
  }
}
