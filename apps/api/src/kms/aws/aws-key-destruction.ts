// Destruction programmée d'une clé AWS KMS (SPEC §7.7, ADR-439 et ADR-440). À part d'`AwsKms` : ses
// droits IAM (`kms:ScheduleKeyDeletion`, `kms:DescribeKey`) sont au seul processus `key-admin`, et
// aucun autre appelant de l'adaptateur des clés ne peut les exercer.
import {
  DescribeKeyCommand,
  ScheduleKeyDeletionCommand,
  type KMSClient,
} from '@aws-sdk/client-kms';
import { KMS_DELETION_DAYS, KmsKeyError, type KeyDestructionPort } from '../kms.ports';
import { callKms, unexpected } from './aws-kms';

export class AwsKeyDestruction implements KeyDestructionPort {
  constructor(private readonly client: KMSClient) {}

  async scheduleKeyDeletion(kmsKeyRef: string, days: number): Promise<{ deletionDate: Date }> {
    if (days !== KMS_DELETION_DAYS)
      throw new KmsKeyError(`scheduleKeyDeletion : ${KMS_DELETION_DAYS} jours exigés`);
    try {
      const out = await callKms('scheduleKeyDeletion', () =>
        this.client.send(
          new ScheduleKeyDeletionCommand({ KeyId: kmsKeyRef, PendingWindowInDays: days }),
        ),
      );
      if (!(out.DeletionDate instanceof Date)) throw unexpected('scheduleKeyDeletion');
      return { deletionDate: out.DeletionDate };
    } catch (error) {
      if (!(error instanceof KmsKeyError)) throw error;
      // Reprise après une panne : AWS refuse de reprogrammer. Succès seulement si KMS confirme que
      // la clé attend bien sa destruction ; sinon le premier refus reste.
      const { KeyMetadata: meta } = await callKms('describeKey', () =>
        this.client.send(new DescribeKeyCommand({ KeyId: kmsKeyRef })),
      );
      if (meta?.KeyState === 'PendingDeletion' && meta.DeletionDate instanceof Date)
        return { deletionDate: meta.DeletionDate };
      throw error;
    }
  }
}
