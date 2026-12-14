// Routes de terminal et de déblocage des vendeurs (mission E, WP09 ; interfaces.md §1.1) :
//   `activateVendor`   POST /vendors/{vendor_id}/activate    terminal de caisse ou TPE, code + PIN en un appel ;
//   `changeVendorPin`  POST /vendors/{vendor_id}/pin-change  terminal + session du vendeur, ancien et nouveau PIN ;
//   `unlockVendor`     POST /vendors/{vendor_id}/unlock      personne (réauth récente) OU terminal + `X-Approval-Token`.
// Réponses des deux premières : `204`, jamais conservées (`transient`) ; un renvoi de la même clé reçoit `409`.
// Le déblocage depuis un terminal exige le jeton d'un `SUPERVISOR` (OP-N336), lié en base à l'action (ADR-362) ;
// sans jeton `403 APPROVAL_REQUIRED`. `APPROVAL_OPERATIONS` n'est pas élargi par ce lot.
import {
  Body,
  Controller,
  HttpCode,
  Injectable,
  Param,
  Post,
  Req,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  consumeDeviceOnsiteApproval,
  deviceOnsiteState,
  RequiresDeviceOnsiteApproval,
} from '../approval/onsite/device-onsite-approval';
import { AuditService } from '../audit/audit.service';
import { DeviceOrCallerAuth } from '../device-identity/device-or-caller.guard';
import { DeviceAuth } from '../device-identity/device.guard';
import {
  assertDeviceMode,
  requestDevice,
  type DeviceRequest,
} from '../device-identity/device-identity.port';
import { ProblemException } from '../errors/problem';
import { deviceScope } from '../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { RequestLock } from '../idempotency/request-lock';
import { isRecentAuthTime } from '../identity/recent-auth.guard';
import { requestPrincipal, type PrincipalRequest } from '../identity/principal';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { PIN_ATTEMPT_REQUEST_LOCK } from './pin-attempt-lock';
import { VendorActivationService } from './vendor-activation.service';
import { SESSION_MODES } from './vendor-sessions.controller';
import { deviceAudit } from './vendor-sessions.service';
import { parseVendorActivation, parseVendorPinSelfChange } from './vendors.dto';

/** Authentification récente exigée de la PERSONNE seulement ; un terminal n'a pas de `auth_time` (FR-017). */
@Injectable()
export class PersonRecentAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<DeviceRequest & PrincipalRequest>();
    if (req.device) return true;
    if (!isRecentAuthTime(requestPrincipal(req).authTime, Date.now()))
      throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
    return true;
  }
}

@Controller('vendors')
export class VendorActivationController {
  constructor(
    private readonly activation: VendorActivationService,
    private readonly access: TenantAccess,
    private readonly audit: AuditService,
  ) {}

  @Post(':vendor_id/activate')
  @HttpCode(204)
  @DeviceAuth()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true, pinFields: ['pin'] })
  async activate(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const device = requestDevice(req);
    assertDeviceMode(device, SESSION_MODES);
    const input = parseVendorActivation(body);
    await this.activation.activate(device, vendorId, input, tx, deviceAudit(req, device));
  }

  @Post(':vendor_id/pin-change')
  @HttpCode(204)
  @DeviceAuth()
  // Un essai de PIN à la fois par terminal, comme l'ouverture de session (pris avant l'idempotence).
  @RequestLock(PIN_ATTEMPT_REQUEST_LOCK)
  @Idempotent({
    scope: deviceScope,
    transient: true,
    keyUuid: true,
    pinFields: ['old_pin', 'new_pin'],
    nonFinal: ['RATE_LIMITED'],
  })
  async changePin(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const device = requestDevice(req);
    assertDeviceMode(device, SESSION_MODES);
    const input = parseVendorPinSelfChange(body);
    await this.activation.changePin(device, vendorId, input, tx, deviceAudit(req, device));
  }

  @Post(':vendor_id/unlock')
  @HttpCode(200)
  // Décorateurs appliqués de bas en haut : garde « terminal ou personne », réauth de la personne, jeton sur place.
  @RequiresDeviceOnsiteApproval({
    operationId: 'unlockVendor',
    role: 'SUPERVISOR',
    // Le valideur est un SUPERVISOR de l'événement du terminal ; la base revérifie l'organisateur du commerçant.
    scope: (req) => {
      const { eventId } = requestDevice(req);
      if (!eventId) throw new ProblemException('NOT_FOUND');
      return Promise.resolve({ type: 'EVENT', id: eventId } as const);
    },
  })
  @UseGuards(PersonRecentAuthGuard)
  @DeviceOrCallerAuth({ other: 'person' })
  @Idempotent({
    scope: (req) => ((req as DeviceRequest).device ? deviceScope(req) : 'bo:'),
    deviceSeq: 'when-device',
    keyUuid: 'without-device',
  })
  unlock(
    @Req() req: Request,
    @Param('vendor_id') vendorId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    if (!(req as DeviceRequest).device) {
      // Personne : administrateur du commerçant ou SUPERVISOR ; la base décide (`404` hors périmètre).
      const actor = this.access.actor(req, ['ORGANIZER_ADMIN', 'MERCHANT_ADMIN', 'SUPERVISOR']);
      return tx.run((client) =>
        this.activation.unlock(
          client,
          actor.operatorId,
          vendorId,
          actor.principal.userId,
          actor.audit,
        ),
      );
    }
    const device = requestDevice(req);
    return tx.run(async (client) => {
      // Sans jeton : refus nommé, enregistré avec la clé ; jeton refusé : son erreur ; sinon consommé ici.
      if (deviceOnsiteState(req).kind === 'none')
        throw new ProblemException('APPROVAL_REQUIRED', { status: 403 });
      const session = await this.activation.openSession(client, device);
      if (!session) throw new ProblemException('VENDOR_SESSION_INVALID');
      const approverId = await consumeDeviceOnsiteApproval(client, req, this.audit, {
        vendorSessionId: session.id,
        targetId: vendorId,
      });
      return this.activation.unlock(
        client,
        device.operatorId,
        vendorId,
        approverId,
        deviceAudit(req, device),
        approverId,
        device.merchantId ?? null,
      );
    });
  }
}
