// Back-office des vendeurs (mission 5b, lot WP09, T039 ; FR-001, FR-002, FR-026, NFR-002, NFR-007 ;
// contracts/vendors.md, « Back-office »).
//
// Portée : un `OPERATOR_ADMIN` du prestataire (attribution de portée OPERATOR sur CE prestataire)
// voit tous ses commerçants ; un `MERCHANT_ADMIN` les seuls commerçants qu'il administre ; un
// `ORGANIZER_ADMIN` les commerçants internes de son organisateur (lecture, ADR-377, et écriture :
// même règle). Hors portée, commerçant inconnu ou d'un autre prestataire : `404` neutre (même corps
// qu'un objet inexistant). La base revérifie l'auteur (`vendor_admin_allowed` dans `create_vendor`,
// `set_vendor_pin`, `set_vendor_status` : P0002 → 404).
//
// Lecture : la vue `vendor_public` SEULEMENT (A20) ; jamais la table `vendor`, jamais
// l'empreinte. Écritures : les fonctions de la base seulement. Audit dans la transaction de
// l'action, sans PIN ni empreinte.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditAction } from '../audit/audit.service';
import { CascadeService } from '../configuration/cascade.service';
import type { TxClient } from '../db/tenant-tx';
import { notFound, type PageRequest } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import { generateVendorCode, VENDOR_CODE_KEY, vendorCodeHash } from './vendor-codes';
import { refuseAboveVendorCap } from './vendor-cap';
import {
  VENDOR_COLUMNS,
  posAccessDto,
  vendorDto,
  type Vendor,
  type VendorPosAccess,
  type VendorRow,
  type VendorStatus,
} from './vendors.dto';

/** Actions d'audit du back-office des vendeurs. */
export type VendorAdminAction = Extract<
  AuditAction,
  | 'VENDOR_CREATED'
  | 'VENDOR_PIN_CHANGED'
  | 'VENDOR_DISABLED'
  | 'VENDOR_REACTIVATED'
  | 'VENDOR_POS_ACCESS_CHANGED'
>;

/** Rôle de lecture du prestataire entier (`listVendors`, `getVendor`) : lecture seule, jamais
 * d'écriture. */
const isOperatorReader = (actor: Pick<TenantActor, 'principal' | 'operatorId'>): boolean =>
  actor.principal.assignments.some(
    (a) =>
      a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === actor.operatorId,
  );

/**
 * Le commerçant est dans la portée de la personne : `MERCHANT_ADMIN` du commerçant, lecture par
 * l'`OPERATOR_ADMIN` du prestataire, ou `ORGANIZER_ADMIN` de son organisateur parent
 * (`party.parent_id`) pour un commerçant INTERNE seulement (aucune participation `EXTERNAL`, comme
 * `vendor_admin_allowed`). Cette règle est la même pour la lecture (ADR-377) et l'écriture ;
 * l'écriture est en plus revérifiée par la base ; hors portée : `404`.
 */
export function merchantInScope(
  actor: Pick<TenantActor, 'principal' | 'operatorId'>,
  merchantId: string,
  parentId: string | null,
  hasExternalLink: boolean,
): boolean {
  if (isOperatorReader(actor)) return true;
  if (scopesHeld(actor.principal, 'MERCHANT_ADMIN', 'MERCHANT').includes(merchantId)) return true;
  return (
    parentId !== null &&
    !hasExternalLink &&
    scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER').includes(parentId)
  );
}

export type VendorPinMode = 'GENERATED' | 'SELF_CHOSEN';

@Injectable()
export class VendorsService {
  constructor(
    private readonly audit: AuditService,
    private readonly cascade: CascadeService,
    @Inject(VENDOR_CODE_KEY) private readonly codeKey: Buffer,
  ) {}

  /** Commerçant de la portée et du prestataire ; `404` sinon (inconnu, autre prestataire, hors
   * portée). */
  async assertMerchant(client: TxClient, actor: TenantActor, merchantId: string): Promise<void> {
    const { rows } = await client.query<{ parent_id: string | null; has_external: boolean }>(
      `SELECT p.parent_id,
              EXISTS (SELECT 1 FROM merchant_participation mp
                       WHERE mp.merchant_id = p.id AND mp.link_type = 'EXTERNAL') AS has_external
         FROM party p WHERE p.id = $1 AND p.operator_id = $2 AND p.kind = 'MERCHANT'`,
      [merchantId, actor.operatorId],
    );
    const row = rows[0];
    if (!row || !merchantInScope(actor, merchantId, row.parent_id, row.has_external))
      throw notFound();
  }

  /**
   * Mode du PIN des vendeurs du commerçant (`vendor_pin_mode`, E13) : `SELF_CHOSEN` seulement si
   * TOUTES ses participations (événements non clos) le demandent ; sinon `GENERATED` (défaut du
   * catalogue, le plus sûr : le PIN n'est jamais choisi par défaut). Aucune participation :
   * `GENERATED`.
   */
  async pinMode(client: TxClient, merchantId: string): Promise<VendorPinMode> {
    const { rows } = await client.query<{ id: string; event_id: string }>(
      `SELECT mp.id, mp.event_id FROM merchant_participation mp
         JOIN event e ON e.id = mp.event_id
        WHERE mp.merchant_id = $1 AND e.status <> 'CLOSED'`,
      [merchantId],
    );
    if (rows.length === 0) return 'GENERATED';
    for (const row of rows) {
      const view = await this.cascade.resolveForEvent(client, row.event_id, undefined, row.id);
      if (view.vendor_pin_mode?.value !== 'SELF_CHOSEN') return 'GENERATED';
    }
    return 'SELF_CHOSEN';
  }

  /** Émet un code d'activation (72 h) : l'empreinte seule va en base ; rend le code (une fois)
   * et l'échéance. */
  async issueCode(
    client: TxClient,
    actor: TenantActor,
    vendorId: string,
  ): Promise<{ activation_code: string; activation_expires_at: string }> {
    const code = generateVendorCode();
    const { rows } = await client.query<{ expires_at: Date }>(
      'SELECT vendor_code_issue($1::uuid, $2::text, $3::uuid) AS expires_at',
      [vendorId, vendorCodeHash(vendorId, code, this.codeKey), actor.principal.userId],
    );
    return { activation_code: code, activation_expires_at: rows[0]!.expires_at.toISOString() };
  }

  /** Vendeurs d'un commerçant (`limit + 1` lignes à partir de `offset`). */
  async list(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    status: VendorStatus | undefined,
    page: PageRequest,
  ): Promise<VendorRow[]> {
    await this.assertMerchant(client, actor, merchantId);
    const { rows } = await client.query<VendorRow>(
      `SELECT ${VENDOR_COLUMNS}
         FROM vendor_public v
        WHERE v.operator_id = $1 AND v.merchant_id = $2
          AND ($3::text IS NULL OR v.status = $3)
        ORDER BY v.display_name, v.id
        OFFSET $4 LIMIT $5`,
      [actor.operatorId, merchantId, status ?? null, page.offset, page.limit + 1],
    );
    return rows;
  }

  /** Vendeur de la portée ; `404` sinon (inconnu, autre prestataire, autre commerçant). */
  async find(client: TxClient, actor: TenantActor, vendorId: string): Promise<VendorRow> {
    const { rows } = await client.query<VendorRow>(
      `SELECT ${VENDOR_COLUMNS} FROM vendor_public v WHERE v.operator_id = $1 AND v.id = $2`,
      [actor.operatorId, vendorId],
    );
    const row = rows[0];
    if (!row) throw notFound();
    await this.assertMerchant(client, actor, row.merchant_id);
    return row;
  }

  /**
   * `create_vendor` puis audit `VENDOR_CREATED` ; `pinHash` calculé hors transaction (`GENERATED`),
   * `null` en `SELF_CHOSEN` (le vendeur choisira son PIN à l'activation).
   */
  async create(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    displayName: string,
    pinHash: string | null,
  ): Promise<Vendor> {
    await this.assertMerchant(client, actor, merchantId);
    const { rows } = await refuseAboveVendorCap(
      client.query<{ id: string }>('SELECT create_vendor($1, $2, $3, $4) AS id', [
        merchantId,
        displayName,
        pinHash,
        actor.principal.userId,
      ]),
    );
    const created = await this.find(client, actor, rows[0]!.id);
    await this.record(client, actor, 'VENDOR_CREATED', created.id, undefined, {
      merchant_id: created.merchant_id,
      display_name: created.display_name,
      status: created.status,
    });
    return vendorDto(created);
  }

  /**
   * Réinitialisation (R-28) : `set_vendor_pin` (compteur à 0, blocage levé, sessions fermées) puis
   * audit. `pinHash` : PIN tiré (`GENERATED`) ; `null` : `SELF_CHOSEN`, l'empreinte est retirée et
   * un code est émis.
   */
  async setPin(
    client: TxClient,
    actor: TenantActor,
    vendorId: string,
    pinHash: string | null,
  ): Promise<Vendor> {
    const before = await this.find(client, actor, vendorId);
    await client.query('SELECT set_vendor_pin($1, $2, $3)', [
      vendorId,
      pinHash,
      actor.principal.userId,
    ]);
    const after = await this.find(client, actor, vendorId);
    await this.record(
      client,
      actor,
      'VENDOR_PIN_CHANGED',
      vendorId,
      { locked: before.locked },
      { locked: after.locked, unlocked: before.locked && !after.locked },
    );
    return vendorDto(after);
  }

  /** `set_vendor_status` (désactivation : sessions fermées par la base) puis audit. */
  async setStatus(
    client: TxClient,
    actor: TenantActor,
    vendorId: string,
    status: VendorStatus,
  ): Promise<Vendor> {
    const before = await this.find(client, actor, vendorId);
    await refuseAboveVendorCap(
      client.query('SELECT set_vendor_status($1, $2, $3)', [
        vendorId,
        status,
        actor.principal.userId,
      ]),
    );
    const after = await this.find(client, actor, vendorId);
    await this.record(
      client,
      actor,
      status === 'DISABLED' ? 'VENDOR_DISABLED' : 'VENDOR_REACTIVATED',
      vendorId,
      { status: before.status },
      { status: after.status, locked: after.locked },
    );
    return vendorDto(after);
  }

  /**
   * `set_vendor_pos_access` (la liste entière est remplacée ; la base revérifie l'auteur et le
   * commerçant de chaque point de vente, sinon `422`) puis audit.
   */
  async setPosAccess(
    client: TxClient,
    actor: TenantActor,
    vendorId: string,
    access: VendorPosAccess,
  ): Promise<Vendor> {
    const before = await this.find(client, actor, vendorId);
    await refuseAboveVendorCap(
      client.query('SELECT set_vendor_pos_access($1, $2, $3::uuid[], $4)', [
        vendorId,
        access.access,
        access.pos_ids ?? null,
        actor.principal.userId,
      ]),
    );
    const after = await this.find(client, actor, vendorId);
    await this.record(
      client,
      actor,
      'VENDOR_POS_ACCESS_CHANGED',
      vendorId,
      { pos_access: posAccessDto(before) },
      { pos_access: posAccessDto(after) },
    );
    return vendorDto(after);
  }

  private record(
    client: TxClient,
    actor: TenantActor,
    action: VendorAdminAction,
    vendorId: string,
    before: unknown,
    after: unknown,
  ): Promise<void> {
    return this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action,
      objectType: 'vendor',
      objectId: vendorId,
      before,
      after,
    });
  }
}
