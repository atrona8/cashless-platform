import { Client } from 'pg';
import { assertGatewaySwitchOpen } from '../edge/gateway-v2-startup';

/**
 * Passerelle reportée en V2 (ADR-308) : lit l'interrupteur sur une connexion `cashless_edge` brève, fermée ; une
 * panne refuse. Ici parce que seul `src/db/` touche `pg` (cloisonnement R-03, `architecture.spec.ts`).
 */
export async function assertEdgeSwitchOpen(url: string): Promise<void> {
  const client = new Client({ connectionString: url });
  client.on('error', () => undefined);
  try {
    await assertGatewaySwitchOpen(async (sql) => {
      await client.connect();
      return client.query<{ open: boolean }>(sql);
    });
  } finally {
    await client.end().catch(() => undefined);
  }
}
