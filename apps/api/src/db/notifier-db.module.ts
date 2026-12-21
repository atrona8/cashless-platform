// Accès base du processus `notifier` (mission 14m, WP07 ; COM-08, ADR-335) : UN seul pool, celui du rôle de base
// `cashless_notifier` (roles.sql, post-roles.sql § 22 : EXECUTE de `ops_claim_deliveries` et `ops_finish_delivery`,
// aucun droit de table). Ni `TenantTx`, ni `PlatformTx`, ni pool de l'API : le processus ne lit pas la chaîne du rôle
// applicatif ni celle de la plateforme (test/unit/notifier/notifier-architecture.spec.ts). En production, la chaîne est
// obligatoire et le rôle est contrôlé (ni superutilisateur, ni propriétaire de la base, ni BYPASSRLS, membre de
// `cashless_notifier`). A FAIRE RELIRE PAR UNE PERSONNE (droits de la base).
import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { types, type Pool } from 'pg';
import { APP_CONFIG, loadConfig, type AppConfig } from '../config/config';
import { createPool } from './create-pool';
import { assertNotifierRole } from './notifier-role-guard';

export const NOTIFIER_POOL = Symbol('NOTIFIER_POOL');

// int8 (OID 20) → bigint, comme dans les autres modules d'accès (jamais chargés ensemble).
types.setTypeParser(20, (value: string) => BigInt(value));

const LOCAL_NOTIFIER_URL =
  'postgres://cashless_notifier:cashless_notifier_local@127.0.0.1:5433/cashless_test';

/** `DATABASE_URL_NOTIFIER` ; absente : refus en production, poste local sinon. Jamais la chaîne d'un autre rôle. */
export function notifierDatabaseUrl(env: NodeJS.ProcessEnv, production: boolean): string {
  const url = env.DATABASE_URL_NOTIFIER;
  if (url) return url;
  if (production)
    throw new Error(
      'DATABASE_URL_NOTIFIER manquant : chaîne de connexion du rôle cashless_notifier obligatoire en production',
    );
  return LOCAL_NOTIFIER_URL;
}

class NotifierPoolCloser implements OnApplicationShutdown {
  constructor(@Inject(NOTIFIER_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}

@Global()
@Module({
  providers: [
    { provide: APP_CONFIG, useFactory: () => loadConfig() },
    {
      provide: NOTIFIER_POOL,
      inject: [APP_CONFIG],
      useFactory: async (config: AppConfig) => {
        const pool = createPool(config, {
          name: 'notifier',
          connectionString: notifierDatabaseUrl(process.env, config.production),
          max: 4,
        });
        try {
          await assertNotifierRole(pool, config.production);
        } catch (error) {
          await pool.end();
          throw error;
        }
        return pool;
      },
    },
    NotifierPoolCloser,
  ],
  exports: [NOTIFIER_POOL, APP_CONFIG],
})
export class NotifierDbModule {}
