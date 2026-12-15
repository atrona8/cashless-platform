// Travailleur `staff-mirror-reconcile` du processus `maintenance` (mission E, WP05 ; R-15, ADR-364) : la base fait foi,
// le royaume Keycloak `cashless-terminal` suit. Un tour : `staff_mirror_reconcile()` (rôle `cashless_maint`) rend les
// miroirs dont l'état voulu diffère de l'état confirmé ; pour chacun, `TerminalIdentity.setEnabled(sujet, voulu)`, puis
// `staff_mirror_mark_synced` confirme. Idempotent : une ligne confirmée n'est plus rendue ; un échec laisse la ligne pour
// le tour suivant. Le PIN n'est PAS retiré ici (compte désactivé = connexion impossible ; le retrait ne se fait qu'au
// renvoi d'accès, WP07). Ni PIN, ni sujet, ni identifiant dans les journaux : seulement des nombres.
import { Inject, Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../../processes/worker';
import { TerminalIdentityModule } from '../staff-accounts/terminal-identity.module';
import { TERMINAL_IDENTITY, type TerminalIdentity } from '../staff-accounts/terminal-identity';

interface MirrorToReconcile {
  user_id: string;
  desired_enabled: boolean;
  pin_set: boolean;
  kc_subject: string;
}

@Injectable()
export class StaffMirrorReconcileWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'staff-mirror-reconcile';
  private readonly logger = new Logger('StaffMirrorReconcile');

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
    @Inject(TERMINAL_IDENTITY) private readonly terminal: TerminalIdentity,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un tour ; rend le nombre de miroirs confirmés (le registre repasse tant qu'il y en a). */
  async runOnce(): Promise<number> {
    const rows = await this.tx.withoutTenant(async (client) => {
      const res = await client.query<MirrorToReconcile>(
        'SELECT user_id, desired_enabled, pin_set, kc_subject FROM staff_mirror_reconcile()',
      );
      return res.rows;
    });
    let synced = 0;
    let failed = 0;
    for (const row of rows) {
      try {
        await this.terminal.setEnabled(row.kc_subject, row.desired_enabled);
        await this.tx.withoutTenant((client) =>
          client.query('SELECT staff_mirror_mark_synced($1::uuid, $2::boolean)', [
            row.user_id,
            row.desired_enabled,
          ]),
        );
        synced += 1;
      } catch {
        failed += 1;
      }
    }
    if (failed > 0)
      this.logger.warn(JSON.stringify({ alert: 'STAFF_MIRROR_RECONCILE_FAILED', failed, synced }));
    return synced;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : comptes miroirs du royaume des terminaux à rapprocher (staff_mirror_reconcile)`,
    ]);
  }
}

@Module({ imports: [TerminalIdentityModule], providers: [StaffMirrorReconcileWorker] })
export class StaffMirrorReconcileModule {}
