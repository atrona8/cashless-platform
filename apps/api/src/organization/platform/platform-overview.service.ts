// Vue d'ensemble de la plateforme (mission 14m, WP08 ; `getPlatformOverview`, PLT-01, ADR-338).
// Aucun droit de base nouveau, aucune RLS contournée : la liste des prestataires (au plus 200) vient de la transaction
// de plateforme (fiches seulement) ; approbations en attente, anomalies ouvertes et événements en clôture sont lus
// dans la transaction cloisonnée de CHAQUE prestataire (droits existants de `cashless_app`) et agrégés ici ; les
// approbations de la plateforme elle-même et la redevance (`GROUP BY status, currency`) viennent de la transaction de
// plateforme (droits existants de `cashless_platform`). Aucune donnée nominative n'est lue ni rendue.
//
// A RELIRE PAR UNE PERSONNE : avec `platform-ledger.service.ts`, seul service qui lit tous les prestataires.
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { OperatorsService } from './operators.service';
import { PlatformAccess } from './platform-access';

/** Plafond de prestataires lus ; au-delà, `truncated: true`. */
export const OVERVIEW_OPERATOR_CAP = 200;

const safe = (value: string | number): number => {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new ProblemException('INTERNAL_ERROR');
  return n;
};

/** Ajoute `count` à la ligne de `key` de la table, ou la crée. */
function bump(table: Map<string, number>, key: string, count: number): void {
  table.set(key, (table.get(key) ?? 0) + count);
}

const sorted = (table: Map<string, number>) =>
  [...table.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

@Injectable()
export class PlatformOverviewService {
  /** Plafond appliqué (200) ; champ modifiable par les tests d'intégration seulement, sur une base partagée. */
  cap = OVERVIEW_OPERATOR_CAP;

  constructor(
    private readonly access: PlatformAccess,
    private readonly operators: OperatorsService,
    private readonly tenantTx: TenantTx,
  ) {}

  private async pendingApprovals(client: TxClient): Promise<{ action: string; count: string }[]> {
    const { rows } = await client.query<{ action: string; count: string }>(
      `SELECT action, count(*)::text AS count FROM approval_request
        WHERE status = 'PENDING' AND expires_at > clock_timestamp() GROUP BY action`,
    );
    return rows;
  }

  async overview(req: Request) {
    const read = this.access.platform(req);
    const { ids, total, platformApprovals, royalty } = await read(async (client) => {
      const list = await this.operators.list(client, 0, this.cap + 1);
      const { rows: totalRows } = await client.query<{ total: string }>(
        `SELECT count(*)::text AS total FROM party WHERE kind = 'OPERATOR'`,
      );
      const { rows: royaltyRows } = await client.query<{
        status: string;
        currency: string;
        count: string;
        amount_ttc: string;
      }>(
        `SELECT status, currency::text AS currency, count(*)::text AS count,
                coalesce(sum(amount_ttc), 0)::text AS amount_ttc
           FROM royalty_line GROUP BY status, currency ORDER BY status, currency`,
      );
      return {
        ids: list.slice(0, this.cap).map((party) => party.id),
        total: safe(totalRows[0]?.total ?? '0'),
        platformApprovals: await this.pendingApprovals(client),
        royalty: royaltyRows,
      };
    });

    const approvals = new Map<string, number>();
    const anomalies = new Map<string, number>();
    let closing = 0;
    for (const row of platformApprovals) bump(approvals, row.action, safe(row.count));
    for (const operatorId of ids) {
      await this.tenantTx.run(operatorId, async (client) => {
        for (const row of await this.pendingApprovals(client))
          bump(approvals, row.action, safe(row.count));
        const { rows: kinds } = await client.query<{ kind: string; count: string }>(
          `SELECT kind, count(*)::text AS count FROM anomaly_overview
            WHERE status = 'OPEN' GROUP BY kind`,
        );
        for (const row of kinds) bump(anomalies, row.kind, safe(row.count));
        const { rows: events } = await client.query<{ count: string }>(
          `SELECT count(*)::text AS count FROM event WHERE status = 'CLOSING'`,
        );
        closing += safe(events[0]?.count ?? '0');
      });
    }
    const sum = (table: Map<string, number>) => [...table.values()].reduce((a, b) => a + b, 0);
    return {
      pending_approvals: {
        count: sum(approvals),
        by_action: sorted(approvals).map(([action, count]) => ({ action, count })),
      },
      open_anomalies: {
        count: sum(anomalies),
        by_kind: sorted(anomalies).map(([kind, count]) => ({ kind, count })),
      },
      closing_events: { count: closing },
      royalty: royalty.map((row) => ({
        status: row.status,
        currency: row.currency,
        count: safe(row.count),
        amount_ttc: safe(row.amount_ttc),
      })),
      operators_total: total,
      truncated: total > this.cap,
      computed_at: new Date().toISOString(),
    };
  }
}
