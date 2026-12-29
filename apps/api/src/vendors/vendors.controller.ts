// Routes du back-office des vendeurs (mission 5b, lot WP09, T039 ; mission E, WP09, T049) :
// `listVendors`, `createVendor`, `getVendor`, `setVendorPin`, `setVendorStatus` ; mission AL, WP10
// : `setVendorPosAccess`. Personne authentifiée (garde globale) ; prestataire de la transaction :
// celui de la personne. Lecture : `OPERATOR_ADMIN` (tout le prestataire), `MERCHANT_ADMIN` (ses
// commerçants) et `ORGANIZER_ADMIN` (commerçants internes de son organisateur seulement, même borne
// que l'écriture ; ADR-377 : tout autre commerçant rend le même `404` que l'inexistant). Écriture :
// `ORGANIZER_ADMIN` (commerçant interne de son organisateur) et `MERCHANT_ADMIN` seulement ;
// l'`OPERATOR_ADMIN` n'écrit plus (ADR-307 et SPEC 2.0 §3.2) ; hors portée : 404. Le PIN d'un
// vendeur n'est JAMAIS tapé par l'administrateur (ADR-307) : en `GENERATED` le serveur tire le PIN
// (`drawPin`, rendu une fois), en `SELF_CHOSEN` il émet un code d'activation (le vendeur choisit
// son PIN sur le terminal). Écritures idempotentes (`bo:`), réponses TRANSITOIRES (E3 : jamais
// conservées ni rejouées) ; authentification récente exigée avant l'idempotence (FR-017).
// L'empreinte du PIN est calculée AVANT la transaction par le processus `vendor-pin` (aucune
// transaction ouverte pendant argon2).
import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import type { Role } from '../identity/principal';
import { pageOf, pageRequest, requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { drawPin } from '../common/pin-rules';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import {
  parseVendorCreate,
  parseVendorPinReset,
  parseVendorPosAccess,
  parseVendorStatusChange,
  parseVendorStatusFilter,
  vendorDto,
  type VendorCreated,
} from './vendors.dto';
import { VendorPinClient } from './vendor-pin.client';
import { VendorsService } from './vendors.service';

/** Lecture (contrat : `listVendors`, `getVendor`). */
const VENDOR_READERS: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'MERCHANT_ADMIN'];
/** Écriture (contrat : `createVendor`, `setVendorPin`, `setVendorStatus`) : jamais
 * l'`OPERATOR_ADMIN`. */
const VENDOR_ADMINS: readonly Role[] = ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN'];

@Controller()
export class VendorsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly vendors: VendorsService,
    private readonly pinClient: VendorPinClient,
  ) {}

  @Get('merchants/:merchant_id/vendors')
  list(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, VENDOR_READERS);
    const merchant = requireUuid(merchantId);
    const filter = parseVendorStatusFilter(status);
    const page = pageRequest(cursor, limit);
    return this.access.read(actor, async (client) =>
      pageOf(await this.vendors.list(client, actor, merchant, filter, page), page, vendorDto),
    );
  }

  @Post('merchants/:merchant_id/vendors')
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:', transient: true })
  async create(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('merchant_id') merchantId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<VendorCreated> {
    const actor = this.access.actor(req, VENDOR_ADMINS);
    const merchant = requireUuid(merchantId);
    const input = parseVendorCreate(body);
    // Hors portée : 404 avant tout calcul d'empreinte ; le mode du PIN se lit avant la transaction
    // (argon2).
    const mode = await this.access.read(actor, async (client) => {
      await this.vendors.assertMerchant(client, actor, merchant);
      return this.vendors.pinMode(client, merchant);
    });
    const pin = mode === 'GENERATED' ? drawPin() : null;
    const pinHash = pin === null ? null : await this.pinClient.hash(pin);
    return tx.run(async (client) => {
      const created = await this.vendors.create(
        client,
        actor,
        merchant,
        input.displayName,
        pinHash,
      );
      res.setHeader('Location', `/v1/vendors/${created.vendor_id}`);
      if (pin !== null) return { ...created, pin };
      return { ...created, ...(await this.vendors.issueCode(client, actor, created.vendor_id)) };
    });
  }

  @Get('vendors/:vendor_id')
  async get(@Req() req: Request, @Param('vendor_id') vendorId: string) {
    const actor = this.access.actor(req, VENDOR_READERS);
    const id = requireUuid(vendorId);
    return vendorDto(
      await this.access.read(actor, (client) => this.vendors.find(client, actor, id)),
    );
  }

  /** Réinitialisation (R-28) : aucun PIN dans le corps ; rend le PIN tiré ou le code
   * d'activation, une fois. */
  @Post('vendors/:vendor_id/pin')
  @HttpCode(200)
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:', transient: true })
  async setPin(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<VendorCreated> {
    const actor = this.access.actor(req, VENDOR_ADMINS);
    const id = requireUuid(vendorId);
    parseVendorPinReset(body);
    const mode = await this.access.read(actor, async (client) => {
      const vendor = await this.vendors.find(client, actor, id);
      return this.vendors.pinMode(client, vendor.merchant_id);
    });
    const pin = mode === 'GENERATED' ? drawPin() : null;
    const pinHash = pin === null ? null : await this.pinClient.hash(pin);
    return tx.run(async (client) => {
      const vendor = await this.vendors.setPin(client, actor, id, pinHash);
      if (pin !== null) return { ...vendor, pin };
      return { ...vendor, ...(await this.vendors.issueCode(client, actor, id)) };
    });
  }

  @Post('vendors/:vendor_id/status')
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  setStatus(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, VENDOR_ADMINS);
    const id = requireUuid(vendorId);
    const status = parseVendorStatusChange(body);
    return tx.run((client) => this.vendors.setStatus(client, actor, id, status));
  }

  /** Habilitation par point de vente (ADR-277) : la liste entière est remplacée. */
  @Put('vendors/:vendor_id/pos-access')
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  setPosAccess(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, VENDOR_ADMINS);
    const id = requireUuid(vendorId);
    const access = parseVendorPosAccess(body);
    return tx.run((client) => this.vendors.setPosAccess(client, actor, id, access));
  }
}
