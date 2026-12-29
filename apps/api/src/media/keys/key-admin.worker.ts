// Travailleur de la commande d'administration des clés (décision du porteur n° 6 ; contracts/key-services.md) :
// exécute les travaux `CREATE_KEY` et `DISABLE_KMS_KEY` inscrits par des actions approuvées à deux. C'est le seul
// code qui reçoit `KeyAdminPort` et `KeyDestructionPort` ; il tourne sous le rôle de base cashless_keyadmin, sans aucun accès aux bracelets.
// Avant tout appel au service de clés, la demande approuvée du travail est revérifiée
// (`TagKeyJobGate`, SEC-1) ; une désactivation n'est faite que pour une clé RETIRED.
// Reprise sans double effet : la référence de la clé créée est notée dans l'avancement du travail AVANT l'insertion
// de `tag_key` ; un travail repris après une panne réutilise cette référence au lieu de créer une seconde clé.
// Destruction (SPEC §7.7, ADR-439) : après `DisableKey`, `ScheduleKeyDeletion` à 30 jours, seulement
// si la base ne voit ni bracelet ni lot en service sur la clé (ce processus ne lit pas les
// bracelets : il n'en reçoit que le motif de report). Sinon le travail reste ouvert et repasse.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import {
  KEY_ADMIN_PORT,
  KEY_DESTRUCTION_PORT,
  KMS_DELETION_DAYS,
  type KeyAdminPort,
  type KeyDestructionPort,
} from '../../kms/kms.ports';
import { WorkerRegistry, type ProcessWorker } from '../../processes/worker';
import { TagKeyJobGate } from './job-gate';
import { claimJobQuery, KEY_ADMIN_KINDS, TAG_KEY_JOB_COLUMNS, type TagKeyJobRow } from './keys.dto';

const text = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;

/** Motif rendu par `tag_key_job_refusal` (migration 0159) : destruction à reporter, sans échec. */
export const KEY_DELETION_DEFERRED =
  'destruction de la clé reportée : un bracelet ou un lot en service en dépend';
/** Délai avant de reprendre une destruction reportée. */
export const KEY_DELETION_RETRY_SECONDS = 3600;
/** Refus de la base (migration 0161) : motif neutre, lisible dans le travail en échec. */
export const KEY_REF_REFUSED = 'référence de clé refusée par la base';
const KEY_REF_CONSTRAINTS = ['tag_key_ref_owner_fkey', 'tag_key_kms_key_ref_full_form'];

function failureReason(error: unknown): string {
  if (!(error instanceof Error)) return 'échec';
  const { constraint } = error as { constraint?: string };
  return constraint && KEY_REF_CONSTRAINTS.includes(constraint) ? KEY_REF_REFUSED : error.message;
}

@Injectable()
export class KeyAdminWorker implements ProcessWorker {
  readonly name = 'key-admin';

  constructor(
    registry: WorkerRegistry,
    private readonly tx: TenantTx,
    private readonly audit: AuditService,
    private readonly gate: TagKeyJobGate,
    @Inject(KEY_ADMIN_PORT) private readonly kms: KeyAdminPort,
    @Inject(KEY_DESTRUCTION_PORT) private readonly destruction: KeyDestructionPort,
  ) {
    registry.register(this);
  }

  alarm(): number {
    return this.gate.alarm();
  }

  async describe(): Promise<string[]> {
    const rows = await this.tx.unscoped(async (client) => {
      const result = await client.query<TagKeyJobRow>(
        `SELECT ${TAG_KEY_JOB_COLUMNS} FROM tag_key_job WHERE kind = ANY($1) AND status <> 'DONE' ORDER BY created_at, id`,
        [KEY_ADMIN_KINDS],
      );
      return result.rows;
    });
    return rows.map(
      (job) =>
        `${job.created_at.toISOString()}  ${job.kind}  prestataire ${job.operator_id}  index ${job.key_index}  ${job.status}${job.last_error ? `  (${job.last_error})` : ''}`,
    );
  }

  /** Un travail au plus ; `operators` limite le passage aux travaux de ces prestataires. */
  async runOnce(operators?: readonly string[]): Promise<number> {
    const job = await this.tx.unscoped(async (client) => {
      const { rows } = await client.query<TagKeyJobRow>(claimJobQuery(KEY_ADMIN_KINDS, operators));
      return rows[0] ?? null;
    });
    if (!job) return 0;
    if (!(await this.gate.admit(job, 'key-admin', KEY_DELETION_DEFERRED))) return 1;
    try {
      if (job.kind === 'CREATE_KEY') await this.createKey(job);
      else await this.disableKey(job);
    } catch (error) {
      const message = failureReason(error);
      await this.tx.unscoped((client) =>
        client.query("SELECT finish_tag_key_job($1, 'FAILED', $2)", [job.id, message]),
      );
    }
    return 1;
  }

  private async createKey(job: TagKeyJobRow): Promise<void> {
    let kmsKeyRef = text(job.progress.kms_key_ref);
    if (!kmsKeyRef) {
      kmsKeyRef = await this.kms.createKey('HMAC_256');
      // Noté avant toute écriture de `tag_key` : une reprise ne crée pas une seconde clé dans le service de clés.
      const progress = JSON.stringify({ ...job.progress, kms_key_ref: kmsKeyRef });
      await this.tx.unscoped((client) =>
        client.query("SELECT finish_tag_key_job($1, 'RUNNING', NULL, $2::jsonb)", [
          job.id,
          progress,
        ]),
      );
    }
    const scope = job.payload.scope === 'DEDICATED' ? 'DEDICATED' : 'SHARED';
    const ref = kmsKeyRef;
    await this.tx.run(job.operator_id, async (client) => {
      await client.query(
        `INSERT INTO tag_key (operator_id, key_index, kms_key_ref, scope, dedicated_event_id) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (operator_id, key_index) DO NOTHING`,
        [
          job.operator_id,
          job.key_index,
          ref,
          scope,
          scope === 'DEDICATED' ? text(job.payload.dedicated_event_id) : null,
        ],
      );
      if (scope === 'SHARED') {
        // Nouvelle série : les clés partagées précédentes ne servent plus qu'à lire les bracelets existants (§7.3).
        await client.query(
          `UPDATE tag_key SET status = 'DECRYPT_ONLY' WHERE operator_id = $1 AND scope = 'SHARED' AND status = 'ACTIVE' AND key_index <> $2`,
          [job.operator_id, job.key_index],
        );
      }
      await this.record(client, job, 'TAG_KEY_CREATED', {
        key_index: job.key_index,
        scope,
        dedicated_event_id: text(job.payload.dedicated_event_id),
      });
      await client.query("SELECT finish_tag_key_job($1, 'DONE')", [job.id]);
    });
  }

  private async disableKey(job: TagKeyJobRow): Promise<void> {
    const key = await this.tx.run(job.operator_id, async (client) => {
      const { rows } = await client.query<{
        kms_key_ref: string;
        status: string;
        kms_disabled_at: Date | null;
      }>(
        'SELECT kms_key_ref, status, kms_disabled_at FROM tag_key WHERE operator_id = $1 AND key_index = $2',
        [job.operator_id, job.key_index],
      );
      return rows[0] ?? null;
    });
    if (!key) throw new Error('Clé introuvable');
    // Seule une clé retirée en base se désactive dans le service de clés (§7.7) : jamais une clé en
    // service.
    if (key.status !== 'RETIRED') {
      await this.gate.refuse(job, 'key-admin', `la clé n’est pas retirée (${key.status})`);
      return;
    }
    // Déjà désactivée (reprise) : pas de second appel, qu'AWS refuse sur une clé en attente de
    // destruction.
    if (key.kms_disabled_at === null) {
      await this.kms.disableKey(key.kms_key_ref);
      await this.tx.run(job.operator_id, async (client) => {
        await client.query(
          'UPDATE tag_key SET kms_disabled_at = coalesce(kms_disabled_at, clock_timestamp()) WHERE operator_id = $1 AND key_index = $2',
          [job.operator_id, job.key_index],
        );
        await this.record(client, job, 'TAG_KEY_KMS_DISABLED', { key_index: job.key_index });
      });
    }
    await this.scheduleDeletion(job, key.kms_key_ref);
  }

  /** Revérifie la base juste avant l'appel, puis programme la destruction ou la reporte. */
  private async scheduleDeletion(job: TagKeyJobRow, kmsKeyRef: string): Promise<void> {
    const reason = await this.gate.refusal(job);
    if (reason === KEY_DELETION_DEFERRED) {
      await this.deferDeletion(job);
      return;
    }
    if (reason !== null) {
      await this.gate.refuse(job, 'key-admin', reason);
      return;
    }
    const { deletionDate } = await this.destruction.scheduleKeyDeletion(
      kmsKeyRef,
      KMS_DELETION_DAYS,
    );
    const date = deletionDate.toISOString();
    await this.tx.run(job.operator_id, async (client) => {
      await this.record(client, job, 'TAG_KEY_KMS_DELETION_SCHEDULED', {
        key_index: job.key_index,
        deletion_date: date,
      });
      // La date de programmation se garde en base, dans l'avancement du travail.
      await client.query("SELECT finish_tag_key_job($1, 'DONE', NULL, $2::jsonb)", [
        job.id,
        JSON.stringify({ ...job.progress, kms_deletion_date: date }),
      ]);
    });
  }

  /** Travail gardé ouvert : repris après le délai. Une seule ligne d'audit, au premier report. */
  private async deferDeletion(job: TagKeyJobRow): Promise<void> {
    await this.tx.run(job.operator_id, async (client) => {
      if (job.progress.kms_deletion_deferred !== true)
        await this.record(client, job, 'TAG_KEY_KMS_DELETION_DEFERRED', {
          key_index: job.key_index,
        });
      await client.query("SELECT finish_tag_key_job($1, 'RUNNING', NULL, $2::jsonb, $3)", [
        job.id,
        JSON.stringify({ ...job.progress, kms_deletion_deferred: true }),
        KEY_DELETION_RETRY_SECONDS,
      ]);
    });
  }

  /** L'auteur et le valideur sont ceux de la demande approuvée, portés par le travail. */
  private record(
    client: TxClient,
    job: TagKeyJobRow,
    action:
      | 'TAG_KEY_CREATED'
      | 'TAG_KEY_KMS_DISABLED'
      | 'TAG_KEY_KMS_DELETION_SCHEDULED'
      | 'TAG_KEY_KMS_DELETION_DEFERRED',
    after: Record<string, unknown>,
  ): Promise<void> {
    return this.audit.record(client, {
      operatorId: job.operator_id,
      actorId: text(job.payload.requested_by),
      actorRole: 'OPERATOR_ADMIN',
      origin: 'key-admin',
      requestId: null,
      action,
      objectType: 'tag_key',
      objectId: `${job.operator_id}:${job.key_index}`,
      after,
      approverId: text(job.payload.approved_by),
    });
  }
}
