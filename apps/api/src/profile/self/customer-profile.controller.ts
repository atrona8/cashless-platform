// Profil du festivalier par lui-même : `/me/profile` et `/me/profile/photo` (contrat
// `getMyProfile`, `putMyProfile`, `getMyProfilePhoto`, `putMyProfilePhoto`,
// `deleteMyProfilePhoto`). Jeton festivalier seulement (`@CustomerAuth()`) ; le compte vient du
// jeton. Écritures idempotentes, transaction du registre (`IdempotentTransaction`).
import { Body, Controller, Delete, Get, Header, HttpCode, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CustomerAuth } from '../../customer-identity/customer.guard';
import { requestCustomer } from '../../customer-identity/customer-identity.port';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { parsePhotoUpload, parseProfileUpdate } from './profile.dto';
import { ProfileSelfService } from './profile-self.service';

const scope = (req: Request): string => `app:${requestCustomer(req).customerId}:`;

@Controller('me/profile')
export class CustomerProfileController {
  constructor(private readonly profile: ProfileSelfService) {}

  @Get()
  @CustomerAuth()
  @Header('Cache-Control', 'no-store')
  get(@Req() req: Request) {
    return this.profile.customerProfile(requestCustomer(req));
  }

  // 204 sans corps (E11) : `api_idempotency` n a pas de purge, aucune donnée du profil n y reste.
  @Put()
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  async put(
    @Req() req: Request,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const customer = requestCustomer(req);
    const update = parseProfileUpdate(body);
    await tx.run((client) => this.profile.putCustomerProfile(client, customer, update));
  }

  @Get('photo')
  @CustomerAuth()
  @Header('Cache-Control', 'no-store')
  photo(@Req() req: Request) {
    return this.profile.customerPhoto(requestCustomer(req));
  }

  @Put('photo')
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  async putPhoto(
    @Req() req: Request,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const customer = requestCustomer(req);
    const upload = parsePhotoUpload(body);
    await tx.run((client) => this.profile.putCustomerPhoto(client, customer, upload));
  }

  @Delete('photo')
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  async deletePhoto(@Req() req: Request, @IdempotentTransaction() tx: IdempotentTx): Promise<void> {
    const customer = requestCustomer(req);
    await tx.run((client) => this.profile.deleteCustomerPhoto(client, customer));
  }
}
