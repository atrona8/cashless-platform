// Droit de destruction d'une clé (ADR-440) : importé par le seul processus `key-admin` (test de
// limite `test/unit/kms/key-destruction-boundary.spec.ts`). Le choix faux ou réel suit le
// fournisseur de clés du processus, déjà passé par les gardes de production de `createKms`.
import { Global, Module } from '@nestjs/common';
import { APP_CONFIG, requireAws, type AppConfig } from '../config/config';
import { createAwsKmsClient } from './aws/aws-kms-client';
import { AwsKeyDestruction } from './aws/aws-key-destruction';
import { KEY_DESTRUCTION_PORT, type KeyDestructionPort } from './kms.ports';
import { KMS_PROVIDER, type MaybeFake } from './production-guard';

@Global()
@Module({
  providers: [
    {
      provide: KEY_DESTRUCTION_PORT,
      inject: [APP_CONFIG, KMS_PROVIDER],
      useFactory: (config: AppConfig, kms: MaybeFake): KeyDestructionPort => {
        // Le faux est le même objet que celui des autres ports : une seule mémoire des clés.
        if (kms.isFake === true) return kms as unknown as KeyDestructionPort;
        const aws = requireAws(config.aws);
        return new AwsKeyDestruction(createAwsKmsClient({ aws }));
      },
    },
  ],
  exports: [KEY_DESTRUCTION_PORT],
})
export class KeyDestructionModule {}
