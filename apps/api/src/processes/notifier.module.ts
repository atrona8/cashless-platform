// Processus « notifier » (mission 14m, WP07 ; COM-08, ADR-335) : envoi des e-mails et SMS des notifications du
// personnel. Aucune route : un travailleur, lancé une fois (`--once`) ou à intervalle. Pool du rôle `cashless_notifier`
// seul (db/notifier-db.module.ts) : ni TenantTx, ni PlatformTx, ni KmsModule, ni AuditModule.
import { Module } from '@nestjs/common';
import { NotifierDbModule } from '../db/notifier-db.module';
import { NotifierModule } from '../notifier/notifier.module';
import { ProcessBaseModule } from './process-base';

@Module({ imports: [NotifierDbModule, ProcessBaseModule, NotifierModule] })
export class NotifierProcessModule {}
