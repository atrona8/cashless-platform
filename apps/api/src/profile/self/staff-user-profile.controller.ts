// Profil du personnel par lui-même : `/staff/me/profile` et `/staff/me/profile/photo` (contrat
// `getMyStaffUserProfile`, `putMyStaffUserProfile`, `getMyStaffProfilePhoto`,
// `putMyStaffProfilePhoto`, `deleteMyStaffProfilePhoto`). Jeton du personnel seulement : la garde
// d'authentification globale refuse tout autre appelant. La personne vient du jeton
// (`requestPrincipal`), personne de la plateforme comprise ; tout passe par les fonctions `staff_*`
// (E4, E5). Écritures idempotentes `writes: false` : l'accès du personnel est une transaction sans
// prestataire (`withoutTenant`), distincte de celle du registre ; remplacer le profil ou la photo,
// ou supprimer la photo, rejoué avec la même clé, donne le même état.
import { Body, Controller, Delete, Get, Header, HttpCode, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Idempotent } from '../../idempotency/idempotent.decorator';
import { requestPrincipal } from '../../identity/principal';
import { parsePhotoUpload, parseProfileUpdate } from './profile.dto';
import { ProfileSelfService } from './profile-self.service';

// Personne de la plateforme : clé sans prestataire (`'principal'`, décidé par la personne
// authentifiée).
const IDEMPOTENT = { scope: 'bo:', writes: false, platform: 'principal' } as const;

@Controller('staff/me/profile')
export class StaffUserProfileController {
  constructor(private readonly profile: ProfileSelfService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get(@Req() req: Request) {
    return this.profile.staffProfile(requestPrincipal(req));
  }

  // 204 sans corps (E11) : `api_idempotency` n a pas de purge, aucune donnée du profil n y reste.
  @Put()
  @HttpCode(204)
  @Idempotent(IDEMPOTENT)
  async put(@Req() req: Request, @Body() body: unknown): Promise<void> {
    const update = parseProfileUpdate(body);
    await this.profile.putStaffProfile(requestPrincipal(req), update);
  }

  @Get('photo')
  @Header('Cache-Control', 'no-store')
  photo(@Req() req: Request) {
    return this.profile.staffPhoto(requestPrincipal(req));
  }

  @Put('photo')
  @HttpCode(204)
  @Idempotent(IDEMPOTENT)
  async putPhoto(@Req() req: Request, @Body() body: unknown): Promise<void> {
    const upload = parsePhotoUpload(body);
    await this.profile.putStaffPhoto(requestPrincipal(req), upload);
  }

  @Delete('photo')
  @HttpCode(204)
  @Idempotent(IDEMPOTENT)
  async deletePhoto(@Req() req: Request): Promise<void> {
    await this.profile.deleteStaffPhoto(requestPrincipal(req));
  }
}
