// Administrateurs du commerçant (MCH-08, mission AU, WP16, ADR-380, OP-N351) : `listMerchantAdmins` (mission 14m, WP08,
// enrichie), `inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin`. Réservé au `MERCHANT_ADMIN`
// du commerçant du chemin ; hors portée : 404 neutre avant toute lecture. Écritures : réauthentification récente, clé
// d'idempotence, audit ; la réponse ne porte aucun secret (elle est donc conservée et rejouée).
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import type { Role } from '../identity/principal';
import {
  IDENTITY_ACCOUNTS,
  type IdentityAccounts,
} from '../identity/staff-accounts/identity-accounts';
import { parseStaffAccountCreate } from '../identity/users/users.dto';
import {
  pageOf,
  pageRequest,
  requireUuid,
  unprocessable,
  type PageRequest,
} from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { ProblemException } from '../errors/problem';
import { MerchantAdminsService } from './merchant-admins.service';
import { MerchantsService } from './merchants.service';

const MERCHANT_ADMINS: readonly Role[] = ['MERCHANT_ADMIN'];

function page(cursor: string | undefined, limit: string | undefined): PageRequest {
  const base = pageRequest(undefined, limit);
  if (cursor === undefined || cursor === '') return base;
  try {
    return { ...base, offset: pageRequest(cursor, undefined).offset };
  } catch {
    throw unprocessable('cursor : curseur invalide.');
  }
}

/** Corps de l'invitation : nom et e-mail seulement ; rôle, portée et téléphone du corps sont ignorés. */
function parseInvite(body: unknown) {
  const raw = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (typeof raw.email !== 'string' || raw.email.trim() === '')
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: 'email : une invitation par lien demande une adresse e-mail.',
    });
  return parseStaffAccountCreate({ display_name: raw.display_name, email: raw.email });
}

@Controller()
export class MerchantAdminsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly merchants: MerchantsService,
    private readonly admins: MerchantAdminsService,
    @Inject(IDENTITY_ACCOUNTS) private readonly accounts: IdentityAccounts,
  ) {}

  @Get('merchants/:merchant_id/admins')
  list(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    const request = page(cursor, limit);
    return this.access.read(actor, async (client) =>
      pageOf(await this.admins.list(client, actor, merchant, request), request, (row) => row),
    );
  }

  @Post('merchants/:merchant_id/admins')
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  async invite(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('merchant_id') merchantId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    // Portée et type du commerçant avant le corps : un commerçant interne rend le même 404, même sans e-mail.
    await this.access.read(actor, (client) => this.admins.scope(client, actor, merchant));
    const input = parseInvite(body);
    let created: string | null = null;
    try {
      return await tx.run(async (client) => {
        const row = await this.admins.invite(client, actor, merchant, input, this.accounts, (s) => {
          created = s;
        });
        res.setHeader('Location', `/v1/merchants/${merchant}/admins`);
        return row;
      });
    } catch (error) {
      if (created !== null) await this.accounts.removeCreated(created);
      throw error;
    }
  }

  @Post('merchants/:merchant_id/admins/:assignment_id/invitation')
  @RequireRecentAuth()
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  resend(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Param('assignment_id') assignmentId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    this.merchants.assertInScope(actor, merchant);
    return tx.run((client) =>
      this.admins.resend(client, actor, merchant, assignmentId, this.accounts),
    );
  }

  @Post('merchants/:merchant_id/admins/:assignment_id/remove')
  @RequireRecentAuth()
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  remove(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Param('assignment_id') assignmentId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    this.merchants.assertInScope(actor, merchant);
    return tx.run((client) => this.admins.remove(client, actor, merchant, assignmentId));
  }
}
