// Activation, changement de PIN et déblocage d'un vendeur (mission E, WP09 ; FR-011, FR-012, FR-014, NFR-001,
// NFR-002 ; interfaces.md §1.1). Ordre de l'activation : PIN trop simple (422, AVANT tout essai) ; essai compté en
// base et VALIDÉ avant la comparaison (`vendor_code_attempt`, verrou de ligne, `CL090` au 6e) ; empreinte
// recalculée avec `VENDOR_CODE_HMAC_KEY` et comparée à temps constant ; hachage et `vendor_activate` par le
// processus `vendor-pin` (seul à exécuter `vendor_activate`). Même corps `401 ACTIVATION_CODE_INVALID` pour tout
// refus (code faux, expiré, annulé, épuisé, inconnu, vendeur d'un autre point de vente, déjà activé) : le chemin
// d'un code absent calcule la même empreinte factice. Ni code, ni empreinte, ni PIN dans un journal, l'audit ou une
// erreur. Déblocage : `vendor_unlock` revérifie l'auteur en base et ne touche jamais à `pin_hash`.
// A RELIRE PAR UNE PERSONNE (empreintes, comparaison à temps constant, ordre des essais).
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import { assertStrongPin } from '../common/pin-rules';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import type { DeviceContext } from '../device-identity/device-identity.port';
import { ProblemException } from '../errors/problem';
import type { IdempotentTx } from '../idempotency/idempotent.decorator';
import { isUuid, notFound } from '../organization/platform/platform.dto';
import { pinInvalid } from './vendor-sessions.service';
import { sameCodeHash, VENDOR_CODE_KEY, vendorCodeHash } from './vendor-codes';
import { VendorPinClient } from './vendor-pin.client';
import { VENDOR_COLUMNS, vendorDto, type Vendor, type VendorRow } from './vendors.dto';

/** Identifiant et code factices du chemin « code absent » : la même empreinte est calculée et comparée. */
const DUMMY_VENDOR = '00000000-0000-4000-8000-000000000000';
const DUMMY_CODE = '00000000';

/** Refus unique de l'activation (NFR-001) : aucun détail propre au cas. */
export const activationInvalid = (): ProblemException =>
  new ProblemException('ACTIVATION_CODE_INVALID');

const sqlstate = (error: unknown): unknown => (error as { code?: unknown } | null)?.code;

@Injectable()
export class VendorActivationService {
  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
    private readonly pin: VendorPinClient,
    @Inject(VENDOR_CODE_KEY) private readonly key: Buffer,
  ) {}

  async activate(
    device: DeviceContext,
    vendorId: string,
    input: { code: string; pin: string },
    tx: IdempotentTx,
    audit: AuditContext,
  ): Promise<void> {
    // Le PIN trop simple est refusé AVANT de compter un essai de code.
    assertStrongPin(input.pin);
    const id = isUuid(vendorId) ? vendorId.toLowerCase() : DUMMY_VENDOR;
    const operatorId = device.operatorId;

    // 1. Essai compté et VALIDÉ (COMMIT) avant toute comparaison : un refus ne l'annule pas. Un
    // vendeur d'un autre commerçant, non habilité sur le point de vente du terminal (ADR-277), déjà
    // activé ou désactivé ne coûte aucun essai (le code d'autrui ne se brûle pas à distance).
    let attempt: { codeId: string | null; codeHmac: string | null };
    try {
      attempt = await this.tenant.run(operatorId, async (client) => {
        const found = await client.query<{
          merchant_id: string;
          status: string;
          pin_set: boolean;
          allowed: boolean;
        }>(
          `SELECT merchant_id, status, pin_set,
                  vendor_allowed_at_pos(id, $2::uuid, 'infinity') AS allowed
             FROM vendor_public WHERE id = $1::uuid`,
          [id, device.posId],
        );
        const v = found.rows[0];
        const eligible =
          id !== DUMMY_VENDOR &&
          v !== undefined &&
          v.status === 'ACTIVE' &&
          !v.pin_set &&
          device.merchantId != null &&
          v.merchant_id === device.merchantId &&
          v.allowed;
        // Même requête dans les deux cas ; NULL ne compte rien.
        const { rows } = await client.query<{ code_id: string | null; code_hmac: string | null }>(
          'SELECT code_id, code_hmac FROM vendor_code_attempt($1::uuid)',
          [eligible ? id : null],
        );
        return { codeId: rows[0]?.code_id ?? null, codeHmac: rows[0]?.code_hmac ?? null };
      });
    } catch (error) {
      if (sqlstate(error) === 'CL090') throw activationInvalid();
      throw error;
    }

    // 2. Empreinte recalculée et comparée à temps constant ; même calcul si le code est absent.
    const known = attempt.codeId !== null && attempt.codeHmac !== null;
    const computed = vendorCodeHash(
      known ? id : DUMMY_VENDOR,
      known ? input.code : DUMMY_CODE,
      this.key,
    );
    const expected = known ? attempt.codeHmac! : vendorCodeHash(DUMMY_VENDOR, DUMMY_CODE, this.key);
    const same = sameCodeHash(expected, computed);
    if (!(known && same)) throw activationInvalid();

    // 3. Hachage et `vendor_activate` par le processus `vendor-pin` (hors transaction de l'API).
    const outcome = await this.pin.activate({
      operatorId,
      deviceId: device.deviceId,
      vendorId: id,
      codeId: attempt.codeId!,
      pin: input.pin,
      requestId: audit.requestId ?? null,
    });
    if (outcome === 'refused') throw activationInvalid();
    // Transaction vide, ouverte APRÈS l'appel : enregistre, avec la clé, le refus de rejeu (`transient`).
    await tx.run(async () => undefined);
  }

  /**
   * Changement du PIN par le vendeur connecté sur CE terminal. Le processus compte l'essai AVANT de vérifier
   * l'ancien PIN ; refus unique `401 VENDOR_PIN_INVALID` (même corps que `openVendorSession`).
   */
  async changePin(
    device: DeviceContext,
    vendorId: string,
    input: { oldPin: string; newPin: string },
    tx: IdempotentTx,
    audit: AuditContext,
  ): Promise<void> {
    assertStrongPin(input.newPin);
    if (input.newPin === input.oldPin)
      throw new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail: 'new_pin : doit différer du PIN actuel.',
      });
    const id = isUuid(vendorId) ? vendorId.toLowerCase() : null;
    // Session ouverte de ce terminal, pour CE vendeur : sinon refus unique (aucun essai compté).
    const session = id
      ? await this.tenant.run(device.operatorId, (client) => this.openSession(client, device))
      : null;
    if (!id || !session || session.vendor_id !== id) throw pinInvalid();
    const outcome = await this.pin.change({
      operatorId: device.operatorId,
      deviceId: device.deviceId,
      vendorId: id,
      oldPin: input.oldPin,
      newPin: input.newPin,
      requestId: audit.requestId ?? null,
    });
    if (outcome === 'refused') throw pinInvalid();
    await tx.run(async () => undefined);
  }

  /** Session de vendeur ouverte (non fermée, non expirée) du terminal. */
  async openSession(
    client: TxClient,
    device: DeviceContext,
  ): Promise<{ id: string; vendor_id: string } | null> {
    const { rows } = await client.query<{ id: string; vendor_id: string }>(
      `SELECT id, vendor_id FROM vendor_session
        WHERE device_id = $1 AND operator_id = $2 AND closed_at IS NULL AND expires_at > now()`,
      [device.deviceId, device.operatorId],
    );
    return rows[0] ?? null;
  }

  /**
   * Déblocage : `vendor_unlock(p_vendor, p_actor)` revérifie l'auteur en base (administrateur du commerçant ou
   * `SUPERVISOR` d'un événement non clos de l'organisateur parent, ADR-363) ; inconnu et hors périmètre : même
   * `404`. `pin_hash` n'est jamais touché. `actorId` : la personne, ou le valideur du jeton d'approbation.
   */
  async unlock(
    client: TxClient,
    operatorId: string,
    vendorId: string,
    actorId: string,
    audit: AuditContext,
    approverId?: string,
    terminalMerchantId?: string | null,
  ): Promise<Vendor> {
    if (!isUuid(vendorId)) throw notFound();
    const id = vendorId.toLowerCase();
    if (terminalMerchantId !== undefined) {
      // Voie terminal : seuls les vendeurs du commerçant du point de vente du terminal.
      const own = await client.query(
        'SELECT 1 FROM vendor_public WHERE id = $1::uuid AND merchant_id = $2::uuid',
        [id, terminalMerchantId],
      );
      if (own.rowCount === 0) throw notFound();
    }
    await client.query('SELECT vendor_unlock($1::uuid, $2::uuid)', [id, actorId]);
    const { rows } = await client.query<VendorRow>(
      `SELECT ${VENDOR_COLUMNS} FROM vendor_public v WHERE v.id = $1::uuid`,
      [id],
    );
    const row = rows[0];
    if (!row) throw notFound();
    await this.audit.record(client, {
      ...audit,
      operatorId,
      action: 'VENDOR_UNLOCKED',
      objectType: 'vendor',
      objectId: id,
      ...(approverId ? { approverId } : {}),
      // Aucun PIN, aucune empreinte.
      after: { locked: row.locked },
    });
    return vendorDto(row);
  }
}
