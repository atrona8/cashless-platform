// Route de guichet (terminal ET personne ; contrat `staffBearer`, décision du porteur du 20/10/2026,
// mission 5a, lot WP12) : le jeton d'appareil occupe `Authorization`, celui de la personne passe dans
// `X-Staff-Authorization: Bearer <JWT OIDC>`, vérifié exactement comme sur les routes des personnes.
// L'en-tête n'est lu que sur une route marquée ; présent sur toute autre route, la requête est
// refusée (401) : un jeton de personne n'est jamais lu à un endroit où la route ne l'attend pas.
// Mission E (WP08, E10, ADR-361) : le jeton de l'en-tête est un jeton de SESSION du royaume `cashless-terminal`,
// accepté seulement s'il est lié en base au terminal appelant (`staff_session_check`). Le terminal n'étant connu
// qu'après `DeviceGuard`, la garde des personnes ne pose `req.principal` qu'APRÈS ce contrôle : elle le fait tout de
// suite si le terminal est déjà prouvé, sinon `DeviceGuard` appelle `req.staffSessionBinding` (route sans terminal
// prouvé : aucune personne, 401).
import { SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { DeviceContext } from '../device-identity/device-identity.port';

export const STAFF_TOKEN_ROUTE = 'identity:staff-token';
export const STAFF_AUTHORIZATION_HEADER = 'x-staff-authorization';

export const StaffToken = (): MethodDecorator & ClassDecorator =>
  SetMetadata(STAFF_TOKEN_ROUTE, true);

/** Liaison en attente : posée par la garde des personnes, appelée par `DeviceGuard` une fois le terminal prouvé. */
export type StaffBindingRequest = Request & {
  staffSessionBinding?: (device: DeviceContext) => Promise<void>;
};
