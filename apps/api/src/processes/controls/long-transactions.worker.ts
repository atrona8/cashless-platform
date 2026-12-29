// Transactions longues (mission 9b, WP12 ; FR-023, C-011, R-13 ; coupure : mission AL, WP15,
// ADR-436) : toutes les 10 secondes, `ops_terminate_long_transactions()` coupe les sessions
// applicatives de plus de 60 s (liste fixe de rôles et durée posées en base, rien n'est réglable
// d'ici), puis `ops_long_transactions` signale les autres, qui ne sont jamais coupées. Journal et
// alerte (code 11) avec `pid`, `usename`, `application_name` et la durée, JAMAIS le texte de la
// requête (les fonctions ne le rendent pas ; ce fichier ne lit pas non plus la colonne). Si le
// propriétaire des fonctions n'a pas le réglage de déploiement (`pg_read_all_stats` pour signaler,
// appartenance aux rôles de la liste pour couper), la fonction le dit par une ligne de
// configuration, transformée ici en alerte plutôt qu'en silence. Enregistré EN PREMIER dans le
// processus (cadence de 10 s dans une boucle de 5 s).
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../../db/tenant-tx';
import { ALARM_LONG_TRANSACTION, errorCode, type AlertItem } from '../ops-alerts';
import { WorkerRegistry } from '../worker';
import { CheckWorker } from './check-worker';

export const LONG_TRANSACTION_THRESHOLD = '60 seconds';
export const LONG_TRANSACTION_INTERVAL_MS = 10_000;

interface SessionRow {
  pid: number | null;
  usename: string;
  application_name: string;
  xact_seconds: string;
}

@Injectable()
export class LongTransactionsWorker extends CheckWorker {
  readonly name = 'long-transactions';
  protected readonly code = ALARM_LONG_TRANSACTION;
  protected readonly intervalMs = LONG_TRANSACTION_INTERVAL_MS;
  private threshold = LONG_TRANSACTION_THRESHOLD;

  constructor(registry: WorkerRegistry, tx: TenantTx, moduleRef: ModuleRef) {
    super(registry, tx, moduleRef);
  }

  /** Seuil de détection (tests seulement : la valeur de production est `LONG_TRANSACTION_THRESHOLD`). */
  useThreshold(interval: string): void {
    this.threshold = interval;
  }

  protected async collect(): Promise<AlertItem[]> {
    const { items, terminated } = await this.terminate();
    return [...items, ...(await this.detect(terminated))];
  }

  /** Coupe, puis rend les alertes de ce qui a été coupé et les numéros des sessions coupées. */
  private async terminate(): Promise<{ items: AlertItem[]; terminated: Set<number> }> {
    const terminated = new Set<number>();
    let rows: Array<SessionRow & { outcome: string }>;
    try {
      rows = await this.tx.withoutTenant(async (client) => {
        const { rows: found } = await client.query<(typeof rows)[number]>(
          'SELECT pid, usename, application_name, xact_seconds, outcome ' +
            'FROM ops_terminate_long_transactions()',
        );
        return found;
      });
    } catch (error) {
      const detail = { worker: this.name, check: 'cut', error: errorCode(error) };
      return { items: [{ key: 'cut-run', detail }], terminated };
    }
    const items = rows.map((row) => {
      if (row.pid === null) return this.configItem('config-cut', row.application_name);
      if (row.outcome === 'TERMINATED') terminated.add(row.pid);
      return { key: `cut:${row.pid}`, detail: { ...this.session(row), action: row.outcome } };
    });
    return { items, terminated };
  }

  /** Signale les transactions encore ouvertes au-delà du seuil (sans celles qui viennent d'être coupées). */
  private async detect(terminated: Set<number>): Promise<AlertItem[]> {
    let rows: SessionRow[];
    try {
      rows = await this.tx.withoutTenant(async (client) => {
        const { rows: found } = await client.query<SessionRow>(
          'SELECT pid, usename, application_name, xact_seconds FROM ops_long_transactions($1::interval)',
          [this.threshold],
        );
        return found;
      });
    } catch (error) {
      return [{ key: 'run', detail: { worker: this.name, check: 'run', error: errorCode(error) } }];
    }
    return rows
      .filter((row) => row.pid === null || !terminated.has(row.pid))
      .map((row) =>
        row.pid === null
          ? this.configItem('config', row.application_name)
          : { key: String(row.pid), detail: this.session(row) },
      );
  }

  private configItem(key: string, missing: string): AlertItem {
    return { key, detail: { worker: this.name, check: 'config', missing } };
  }

  private session(row: SessionRow): Record<string, unknown> {
    return {
      worker: this.name,
      pid: row.pid,
      usename: row.usename,
      application_name: row.application_name,
      xact_seconds: Number(row.xact_seconds),
    };
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : transactions ouvertes depuis plus de ${this.threshold} (pid, rôle, application, ` +
        `durée ; jamais la requête), coupure des sessions applicatives de plus de 60 s, toutes les ` +
        `${LONG_TRANSACTION_INTERVAL_MS / 1000} s`,
    ]);
  }
}
