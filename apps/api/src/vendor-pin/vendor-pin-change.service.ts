// Activation et changement de PIN d'un vendeur par le processus `vendor-pin` (mission E, WP09 ; FR-011, FR-012,
// NFR-002 ; interfaces.md §1.1, §3). Seul ce processus exécute `vendor_activate` et `vendor_change_pin` (rôle
// `cashless_pin`, colonne « P » de §3) : il détient le secret des empreintes.
//   activate : le PIN est haché hors transaction, puis `vendor_activate` consomme le code (déjà essayé et reconnu par
//     l'API : essai compté avant la comparaison, à temps constant) et pose l'empreinte, avec l'audit
//     `VENDOR_ACTIVATED`, dans UNE transaction.
//   change : comme l'ouverture de session, « compter d'abord » : `begin_vendor_pin_check` compte l'essai et le
//     valide AVANT l'argon2 de l'ancien PIN ; un ancien PIN faux reste un essai faux (5 = blocage, audit
//     `VENDOR_PIN_FAILED` et `VENDOR_LOCKED`). Si l'ancien PIN est bon : hachage du nouveau, `vendor_change_pin`
//     (autres sessions fermées, `PIN_CHANGED`) et audit `VENDOR_PIN_CHANGED`.
// Ni PIN ni empreinte ni code dans un journal, un audit ou une erreur.
// A RELIRE PAR UNE PERSONNE (ordre des essais, empreintes).
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditAction, type AuditContext } from '../audit/audit.service';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import { VendorPinDigester } from './vendor-pin.digester';

export interface VendorPinActivateInput {
  vendorId: string;
  deviceId: string;
  operatorId: string;
  codeId: string;
  pin: string;
  requestId: string | null;
}

export interface VendorPinChangeInput {
  vendorId: string;
  deviceId: string;
  operatorId: string;
  oldPin: string;
  newPin: string;
  requestId: string | null;
}

interface PinCheck {
  check_id: string;
  pin_hash: string;
  locked: boolean;
}

type ChangeAction = Extract<
  AuditAction,
  'VENDOR_ACTIVATED' | 'VENDOR_PIN_CHANGED' | 'VENDOR_PIN_FAILED' | 'VENDOR_LOCKED'
>;

const sqlstate = (error: unknown): unknown => (error as { code?: unknown } | null)?.code;

@Injectable()
export class VendorPinChangeService {
  constructor(
    private readonly tx: TenantTx,
    private readonly digester: VendorPinDigester,
    private readonly audit: AuditService,
  ) {}

  private context(input: { deviceId: string; requestId: string | null }): AuditContext {
    return {
      actorId: null,
      actorRole: null,
      origin: `device:${input.deviceId}`,
      requestId: input.requestId,
    };
  }

  /** `activated`, ou `refused` (CL090 : code épuisé, expiré, consommé, vendeur déjà activé). */
  async activate(input: VendorPinActivateInput): Promise<'activated' | 'refused'> {
    const pinHash = await this.digester.hash(input.pin);
    try {
      await this.tx.run(input.operatorId, async (client) => {
        await client.query('SELECT vendor_activate($1::uuid, $2::uuid, $3::text)', [
          input.vendorId,
          input.codeId,
          pinHash,
        ]);
        await this.record(client, input, this.context(input), 'VENDOR_ACTIVATED', {
          objectId: input.vendorId,
          after: { device_id: input.deviceId },
        });
      });
      return 'activated';
    } catch (error) {
      if (sqlstate(error) === 'CL090') return 'refused';
      throw error;
    }
  }

  /** `changed`, ou `refused` (même issue pour ancien PIN faux, vendeur bloqué, désactivé ou inconnu). */
  async change(input: VendorPinChangeInput): Promise<'changed' | 'refused'> {
    const ctx = this.context(input);
    // A : essai compté et validé avant toute vérification.
    const check = await this.tx.run(input.operatorId, async (client) => {
      const { rows } = await client.query<PinCheck>(
        'SELECT check_id, pin_hash, locked FROM begin_vendor_pin_check($1, $2)',
        [input.vendorId, input.deviceId],
      );
      return rows[0] ?? null;
    });
    // Hors transaction : toujours un calcul argon2 (empreinte factice si A n'a rien rendu).
    const matches = await this.digester.verify(check?.pin_hash ?? null, input.oldPin);
    if (matches && check && !check.locked) {
      const newHash = await this.digester.hash(input.newPin);
      try {
        await this.tx.run(input.operatorId, async (client) => {
          await client.query('SELECT vendor_change_pin($1::uuid, $2::text)', [
            input.vendorId,
            newHash,
          ]);
          await this.record(client, input, ctx, 'VENDOR_PIN_CHANGED', {
            objectId: input.vendorId,
            after: { device_id: input.deviceId, by: 'VENDOR' },
          });
        });
        return 'changed';
      } catch (error) {
        // Vendeur bloqué, désactivé ou sans PIN entre-temps : refus unique.
        if (sqlstate(error) !== 'P0002') throw error;
      }
    }
    // C : essai compté, rien changé : audit validé avant le refus.
    if (check) {
      await this.tx.run(input.operatorId, async (client) => {
        const target = { objectId: input.vendorId, after: { device_id: input.deviceId } };
        await this.record(client, input, ctx, 'VENDOR_PIN_FAILED', target);
        if (check.locked) await this.record(client, input, ctx, 'VENDOR_LOCKED', target);
      });
    }
    return 'refused';
  }

  private record(
    client: TxClient,
    input: { operatorId: string },
    ctx: AuditContext,
    action: ChangeAction,
    entry: { objectId: string; after: unknown },
  ): Promise<void> {
    return this.audit.record(client, {
      ...ctx,
      operatorId: input.operatorId,
      action,
      objectType: 'vendor',
      ...entry,
    });
  }
}
