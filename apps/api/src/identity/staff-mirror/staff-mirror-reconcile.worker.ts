// Travailleur `staff-mirror-reconcile` du processus `maintenance` (mission E, WP05 ; R-15, ADR-364) : la base fait foi,
// le royaume Keycloak `cashless-terminal` suit. Un tour : `staff_mirror_reconcile()` (rôle `cashless_maint`) rend les
// miroirs dont l'état voulu diffère de l'état confirmé ; pour chacun, `TerminalIdentity.setEnabled(sujet, voulu)`, puis
// `staff_mirror_mark_synced` confirme. Idempotent : une ligne confirmée n'est plus rendue ; un échec laisse la ligne pour
// le tour suivant. Le PIN n'est PAS retiré ici (compte désactivé = connexion impossible ; le retrait ne se fait qu'au
// renvoi d'accès, WP07). Ni PIN, ni sujet, ni identifiant dans les journaux : seulement des nombres.
// Mission AU (WP03, interfaces.md §2.2, NFR-006) : même tour, rattrapage de la réactivation non propagée au royaume
// `cashless` (`app_user_kc_sync_pending`, RISK-2) : `setEnabled(true)` puis `app_user_clear_kc_sync`. La personne est
// relue juste avant l'appel : désactivée entre-temps, elle n'est plus rendue par la base et n'est JAMAIS réactivée.
// Même tour encore (RISK-1, ADR-379) : personnel au code d'activation émis sans miroir en base (`staff_mirror_missing`) :
// création du compte du royaume (ou, sur `409`, recherche exacte du compte orphelin), puis `staff_mirror_register_missing`
// (`CL001` : personne plus éligible, jamais réessayée en boucle ; le compte tout juste créé est alors désactivé).
// L'audit `USER_KC_SYNC_RECOVERED` est écrit par `app_user_clear_kc_sync` : aucune écriture d'audit ici.
// À FAIRE RELIRE PAR UNE PERSONNE (rattrapage de comptes d'identité).
import { Inject, Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { TenantTx } from '../../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../../processes/worker';
import {
  createIdentityAccounts,
  IDENTITY_ACCOUNTS,
  IdentityAccountError,
  type IdentityAccounts,
} from '../staff-accounts/identity-accounts';
import { TerminalIdentityModule } from '../staff-accounts/terminal-identity.module';
import {
  TERMINAL_IDENTITY,
  TerminalIdentityError,
  type TerminalIdentity,
} from '../staff-accounts/terminal-identity';

interface MirrorToReconcile {
  user_id: string;
  desired_enabled: boolean;
  pin_set: boolean;
  kc_subject: string;
}

interface KcSyncPending {
  user_id: string;
  issuer: string;
  subject: string;
}

/** Lot de personnes traité par tour (la base borne à 1..500). */
export const KC_SYNC_BATCH = 100;

/** Type d'échec d'un rattrapage : jamais un compteur unique (rapport de E, ligne 173). */
export type FailureKind = 'refused' | 'unavailable' | 'database';

/**
 * `refused` : refus net du serveur d'identité (famille 4xx) ; `unavailable` : réseau ou 5xx (le client ne les
 * distingue pas) ; `database` : toute autre erreur (base).
 */
export function failureKind(error: unknown): FailureKind {
  if (error instanceof TerminalIdentityError || error instanceof IdentityAccountError)
    return error.kind === 'UNAVAILABLE' ? 'unavailable' : 'refused';
  return 'database';
}

const emptyCounts = (): Record<FailureKind, number> => ({
  refused: 0,
  unavailable: 0,
  database: 0,
});

@Injectable()
export class StaffMirrorReconcileWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'staff-mirror-reconcile';
  private readonly logger = new Logger('StaffMirrorReconcile');

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
    @Inject(TERMINAL_IDENTITY) private readonly terminal: TerminalIdentity,
    @Inject(IDENTITY_ACCOUNTS) private readonly accounts: IdentityAccounts,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'oidc'>,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un tour ; rend le nombre de comptes rattrapés (le registre repasse tant qu'il y en a). */
  async runOnce(): Promise<number> {
    const failed = emptyCounts();
    const synced =
      (await this.reconcileMirrors(failed)) +
      (await this.registerMissingMirrors(failed)) +
      (await this.recoverKcSync(failed));
    if (failed.refused + failed.unavailable + failed.database > 0)
      this.logger.warn(JSON.stringify({ alert: 'STAFF_MIRROR_RECONCILE_FAILED', failed, synced }));
    return synced;
  }

  /** État du compte miroir du royaume des terminaux : la base fait foi. */
  private async reconcileMirrors(failed: Record<FailureKind, number>): Promise<number> {
    let synced = 0;
    let rows: MirrorToReconcile[];
    try {
      rows = await this.tx.withoutTenant(async (client) => {
        const res = await client.query<MirrorToReconcile>(
          'SELECT user_id, desired_enabled, pin_set, kc_subject FROM staff_mirror_reconcile()',
        );
        return res.rows;
      });
    } catch (error) {
      failed[failureKind(error)] += 1;
      return 0;
    }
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
      } catch (error) {
        failed[failureKind(error)] += 1;
      }
    }
    return synced;
  }

  /** Miroirs manquants en base : création ou recherche exacte au royaume, puis enregistrement (RISK-1). */
  private async registerMissingMirrors(failed: Record<FailureKind, number>): Promise<number> {
    let registered = 0;
    let missing: { user_id: string }[];
    try {
      missing = await this.tx.withoutTenant(async (client) => {
        const res = await client.query<{ user_id: string }>(
          'SELECT user_id FROM staff_mirror_missing($1::int)',
          [KC_SYNC_BATCH],
        );
        return res.rows;
      });
    } catch (error) {
      failed[failureKind(error)] += 1;
      return 0;
    }
    for (const { user_id: userId } of missing) {
      let subject: string | null = null;
      let created = false;
      try {
        try {
          subject = (await this.terminal.createMirror(userId)).subject;
          created = true;
        } catch (error) {
          if (!(error instanceof TerminalIdentityError) || error.kind !== 'EXISTS') throw error;
          subject = await this.terminal.findMirrorSubject(userId);
        }
        if (subject === null) {
          failed.refused += 1; // orphelin introuvable : rien à enregistrer, la personne reste listée
          continue;
        }
        const sub = subject;
        await this.tx.withoutTenant((client) =>
          client.query('SELECT staff_mirror_register_missing($1::uuid, $2::text)', [userId, sub]),
        );
        registered += 1;
      } catch (error) {
        failed[failureKind(error)] += 1;
        // Personne plus éligible (CL001) : un compte tout juste créé ne reste pas activé sans ligne en base.
        if (created && subject !== null && failureKind(error) === 'database')
          await this.terminal.setEnabled(subject, false).catch(() => undefined);
      }
    }
    return registered;
  }

  /** Personnes réactivées en base dont le royaume `cashless` n'a pas suivi (RISK-2). */
  private async recoverKcSync(failed: Record<FailureKind, number>): Promise<number> {
    let recovered = 0;
    let pending: KcSyncPending[];
    try {
      pending = await this.pendingKcSync();
    } catch (error) {
      failed[failureKind(error)] += 1;
      return 0;
    }
    for (const person of pending) {
      try {
        // Relue juste avant l'appel : désactivée (ou marque effacée) depuis, elle n'est plus rendue.
        const stillPending = (await this.pendingKcSync()).some((p) => p.user_id === person.user_id);
        if (!stillPending) continue;
        // Seuls les comptes du serveur d'identité de l'API sont suivis (comme à la réactivation).
        if (person.issuer !== this.config.oidc.issuer) continue;
        // `platformAdmin: false` : la marque n'est posée que pour une personne de prestataire (user-lifecycle).
        await this.accounts.setEnabled(person.subject, true, { platformAdmin: false });
        await this.tx.withoutTenant((client) =>
          client.query('SELECT app_user_clear_kc_sync($1::uuid)', [person.user_id]),
        );
        recovered += 1;
      } catch (error) {
        failed[failureKind(error)] += 1;
      }
    }
    return recovered;
  }

  private pendingKcSync(): Promise<KcSyncPending[]> {
    return this.tx.withoutTenant(async (client) => {
      const res = await client.query<KcSyncPending>(
        'SELECT user_id, issuer, subject FROM app_user_kc_sync_pending($1::int)',
        [KC_SYNC_BATCH],
      );
      return res.rows;
    });
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : comptes miroirs du royaume des terminaux à rapprocher (staff_mirror_reconcile)`,
      `${this.name} : comptes miroirs manquants à créer ou retrouver (staff_mirror_missing)`,
      `${this.name} : réactivations non propagées au royaume cashless (app_user_kc_sync_pending)`,
    ]);
  }
}

@Module({
  imports: [TerminalIdentityModule],
  providers: [
    { provide: IDENTITY_ACCOUNTS, inject: [APP_CONFIG], useFactory: createIdentityAccounts },
    StaffMirrorReconcileWorker,
  ],
})
export class StaffMirrorReconcileModule {}
