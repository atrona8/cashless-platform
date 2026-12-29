// Audit écrit en dernier. La chaîne d'audit verrouille le prestataire jusqu'au COMMIT (`audit_log_chain`) : une
// opération qui écrit ensuite au grand livre tiendrait la chaîne en attendant des soldes, qu'une autre tient en
// attendant la chaîne (40P01). L'ordre commun est : soldes, puis chaîne d'audit. Les lignes sont retenues ici, puis
// écrites par `flush` après les écritures comptables, dans la MÊME transaction et dans le même ordre.
import type { AuditEntry, AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';

export type AuditSink = Pick<AuditService, 'record'>;

export class DeferredAudit implements AuditSink {
  private readonly entries: AuditEntry[] = [];

  record(_client: TxClient, entry: AuditEntry): Promise<void> {
    this.entries.push(entry);
    return Promise.resolve();
  }

  async flush(client: TxClient, audit: AuditSink): Promise<void> {
    for (const entry of this.entries.splice(0)) await audit.record(client, entry);
  }
}
